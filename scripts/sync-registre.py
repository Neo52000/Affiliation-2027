#!/usr/bin/env python3
"""Import contrôlé du registre DGFiP. Sans dépendance ; lecture seule par défaut."""
import argparse, datetime as dt, io, json, pathlib, re, urllib.parse, urllib.request, xml.etree.ElementTree as ET, zipfile
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = "https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees"
BASE = "https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/listes_plateformes_agreees/"
FILES = ("liste_pa_attente_rapport_audit.xlsx", "liste_pa_attente_test_interop.xlsx")
N = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
LIMIT = 12 * 1024 * 1024
MAINTENANCE_MAX_JOURS = 30

def fetch(url):
    class SameHost(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            u = urllib.parse.urlsplit(newurl)
            if u.scheme != "https" or u.hostname != "www.impots.gouv.fr":
                raise ValueError("Redirection DGFiP hors domaine")
            return super().redirect_request(req, fp, code, msg, headers, newurl)
    with urllib.request.build_opener(SameHost).open(urllib.request.Request(url, headers={"User-Agent":"Efactureguide-registre/1.0"}), timeout=15) as r:
        data = r.read(LIMIT + 1)
    if len(data) > LIMIT: raise ValueError("Source trop volumineuse")
    return data

def clean(v): return " ".join(str(v or "").split())

def parse_sheet(raw, definitive):
    with zipfile.ZipFile(io.BytesIO(raw)) as book:
        if sum(x.file_size for x in book.infolist()) > 4*LIMIT: raise ValueError("Archive disproportionnée")
        table = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
        strings = []
        if "xl/sharedStrings.xml" in book.namelist():
            shared = ET.fromstring(book.read("xl/sharedStrings.xml"))
            strings = ["".join(t.text or "" for t in si.findall(".//m:t",N)) for si in shared.findall("m:si",N)]
        rows = {}
        for row in table.findall(".//m:row",N):
            vals = {}
            for c in row.findall("m:c",N):
                col = re.sub(r"\d+$","",c.get("r",""))
                if len(col)!=1 or col not in "ABCDEFG": continue
                v = c.findtext("m:v", default="", namespaces=N)
                if c.get("t")=="s" and v: v = strings[int(v)]
                elif c.get("t")=="inlineStr": v = "".join(t.text or "" for t in c.findall(".//m:t",N))
                vals[col] = clean(v)
            rows[int(row.get("r","0"))]=vals
        if rows.get(1,{}).get("A")!="Nom commercial" or rows[1].get("E")!="Site internet": raise ValueError("Entête inattendue")
        if definitive and "immatriculation" not in rows[1].get("G",""): raise ValueError("Date absente")
        out=[]
        for i,r in rows.items():
            if i<=2 or not r.get("A"): continue
            site=r.get("E","")
            u=urllib.parse.urlsplit(site)
            if u.scheme not in ("http","https") or not u.hostname or u.username or u.password or re.search(r"[\s<>\\]",site): raise ValueError("Site invalide")
            date=None
            if definitive:
                v=r.get("G","")
                date=(dt.date(1899,12,30)+dt.timedelta(days=int(float(v)))).isoformat() if re.fullmatch(r"\d+(\.0+)?",v) else dt.date.fromisoformat(v[:10]).isoformat()
                if not "2024-01-01"<=date<=dt.date.today().isoformat(): raise ValueError("Date inhabituelle")
            out.append({"nom":r["A"],"statut":"immatriculation_definitive" if definitive else "dossier_en_attente","date_immatriculation":date,"localisation":clean(r.get("D")),"site":site})
        return out

def read(p): return json.loads(p.read_text(encoding="utf-8"))
def write(p,o):
    temp=p.with_suffix(p.suffix+".tmp")
    temp.write_text(json.dumps(o,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    temp.replace(p)

def published_files(page, date):
    links = re.findall(r"""href=["']([^"']+)["']""", page, re.I)
    sheets = {urllib.parse.urljoin(PAGE, link) for link in links if ".xlsx" in link.lower()}
    if sheets == {BASE+n for n in FILES}:
        return FILES
    if (sheets == {BASE+FILES[0]} and date >= "2026-12-18"
            and "Liste des opérateurs satisfaisant à l'ensemble des conditions" in page
            and "en attente" not in page.lower()):
        return FILES[:1]
    raise ValueError("Liens DGFiP inattendus")

def en_maintenance(page):
    """Page de fermeture du portail, servie en HTTP 200 à la place de toutes les autres."""
    titre = re.search(r"<title>([^<]*)</title>", page, re.I)
    return bool(titre and "site en maintenance" in titre[1].lower() and ".xlsx" not in page.lower())

def constat_maintenance(provenance, today):
    """Rien n'est lu ni écrit. Au-delà du délai, l'échec redevient visible."""
    age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(provenance["date_releve"])).days
    if age > MAINTENANCE_MAX_JOURS: raise ValueError(f"Portail DGFiP en maintenance et dernier relevé vieux de {age} jours")
    return {"date_releve":today,"date_registre":provenance["date_registre"],"maintenance":True,"publication_possible":False,"source":PAGE}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--write",action="store_true")
    p.add_argument("--report",type=pathlib.Path)
    p.add_argument("--local",type=pathlib.Path)
    p.add_argument("--date-registre")
    a=p.parse_args()
    today=dt.datetime.now(ZoneInfo("Europe/Paris")).date().isoformat()
    if a.local:
        date=dt.date.fromisoformat(a.date_registre or "").isoformat()
        raw=[(a.local/f"{n}.xlsx").read_bytes() for n in ("definitives","attente")]
    else:
        if a.date_registre: raise ValueError("Date réservée à --local")
        page=fetch(PAGE).decode("utf-8")
        if en_maintenance(page):
            report=constat_maintenance(read(ROOT/"src/data/plateformes-agreees.json")["provenance"],today)
            if a.report: a.report.parent.mkdir(parents=True,exist_ok=True);write(a.report,report)
            print("::warning::Portail DGFiP en maintenance : registre non contrôlé, aucune écriture")
            print(json.dumps(report,ensure_ascii=False))
            return
        m=re.search(r"modifié le\s+(\d{2}/\d{2}/\d{4})",page,re.I)
        if not m: raise ValueError("Sources ou date modifiées")
        date=dt.datetime.strptime(m[1],"%d/%m/%Y").date().isoformat()
        raw=[fetch(BASE+n) for n in published_files(page, date)]
    if date>today: raise ValueError("Date future")
    defis,attente=parse_sheet(raw[0],True),parse_sheet(raw[1],False) if len(raw)==2 else []
    rows=defis+attente
    actual={r["nom"].casefold():r for r in rows}
    if not (100<=len(defis)<=500 and len(attente)<=200 and len(actual)==len(rows)): raise ValueError("Taille/doublons inattendus")
    path=ROOT/"src/data/plateformes-agreees.json"
    old=read(path)
    if date<old["provenance"]["date_registre"] or abs(len(rows)-len(old["plateformes"]))>max(20,len(old["plateformes"])//5): raise ValueError("Registre plus ancien ou écart de taille important")
    if len(raw)==1 and any(r["statut"]=="dossier_en_attente" for r in old["plateformes"]) and date!="2026-12-18":
        raise ValueError("Disparition de la liste d’attente à examiner")
    prev={r["nom"].casefold():r for r in old["plateformes"]}
    alerts=[];updates=[]
    for slug,nom in read(ROOT/"src/data/registre-outils.json").items():
        f=ROOT/"src/content/outils"/(slug+".json")
        if not f.exists(): continue
        x=read(f);pa=actual.get(nom.casefold())
        if not pa or pa["statut"]!="immatriculation_definitive":
            alerts.append({"slug":slug,"motif":"Immatriculation non retrouvée : validation humaine"});continue
        status={"valeur":True,"date_immatriculation":pa["date_immatriculation"],"source":PAGE}
        if x["est_plateforme_agreee"]!=status:
            x["est_plateforme_agreee"]=status;x["date_maj"]=today
            x["sources"].append({"objet":"Date d’immatriculation au registre DGFiP ("+nom+")","url":PAGE,"date_releve":today})
            updates.append((f,x))
    report={"date_releve":today,"date_registre":date,"definitives":len(defis),"attente":len(attente) if len(raw)==2 else None,"nouvelles_ou_modifiees":[r["nom"] for k,r in actual.items() if prev.get(k)!=r],"entrees_disparues":[r["nom"] for k,r in prev.items() if k not in actual],"alertes":alerts,"fiches_a_actualiser":[f.stem for f,_ in updates],"publication_possible":not alerts,"source":PAGE}
    if a.report: a.report.parent.mkdir(parents=True,exist_ok=True);write(a.report,report)
    print(json.dumps(report,ensure_ascii=False))
    if a.write:
        if alerts: raise ValueError("Immatriculation à contrôler ; aucune écriture")
        if rows!=old["plateformes"] or old["provenance"]["date_registre"]!=date:
            write(path,{"provenance":{"source_officielle":PAGE,"copie_consultee":BASE+FILES[0],"date_registre":date,"date_releve":today,"avertissement":"Deux listes officielles DGFiP. Les dossiers en attente ne sont pas définitivement immatriculés." if len(raw)==2 else "Seules les immatriculations définitives sont publiées sur la page source."},"plateformes":rows})
        for f,x in updates: write(f,x)

if __name__=="__main__": main()
