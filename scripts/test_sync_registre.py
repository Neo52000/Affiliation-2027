import importlib.util,io,pathlib,unittest,zipfile
spec=importlib.util.spec_from_file_location("sync_registre",pathlib.Path(__file__).with_name("sync-registre.py"))
sync=importlib.util.module_from_spec(spec);spec.loader.exec_module(sync)
def workbook(url="https://editeur.example/",date="46030",header="Nom commercial"):
    xml=f'''<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>{header}</t></is></c><c r="E1" t="inlineStr"><is><t>Site internet</t></is></c><c r="G1" t="inlineStr"><is><t>Date d'immatriculation</t></is></c></row><row r="2"/><row r="3"><c r="A3" t="inlineStr"><is><t>Éditeur</t></is></c><c r="D3" t="inlineStr"><is><t>Paris</t></is></c><c r="E3" t="inlineStr"><is><t>{url}</t></is></c><c r="F3" t="inlineStr"><is><t>private@example.org</t></is></c><c r="G3" t="n"><v>{date}</v></c></row></sheetData></worksheet>'''
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,"w") as z:z.writestr("xl/worksheets/sheet1.xml",xml)
    return buf.getvalue()
class TestRegistre(unittest.TestCase):
    def test_definitive(self):
        r=sync.parse_sheet(workbook(),True)[0]
        self.assertEqual(r["date_immatriculation"],"2026-01-08");self.assertNotIn("private@example.org",str(r))
    def test_pending(self):
        self.assertIsNone(sync.parse_sheet(workbook(),False)[0]["date_immatriculation"])
    def test_invalid(self):
        for raw in [workbook(url="javascript:alert(1)"),workbook(header="Inattendu"),workbook(date="invalid")]:
            with self.assertRaises(ValueError):sync.parse_sheet(raw,True)

    def test_publication(self):
        one = "Liste des opérateurs satisfaisant à l'ensemble des conditions" + f'<a href="{sync.BASE}{sync.FILES[0]}">'
        both = one + f'<a href="{sync.BASE}{sync.FILES[1]}">'
        self.assertEqual(sync.published_files(both,"2026-12-10"),sync.FILES)
        self.assertEqual(sync.published_files(one,"2026-12-18"),sync.FILES[:1])
        for page in [one+" en attente",one+'<a href="autre.xlsx">',one.replace(sync.BASE,"https://example.org/"),""]:
            with self.assertRaises(ValueError):sync.published_files(page,"2026-12-18")

    def test_maintenance(self):
        ferme = "<html><head><title>Impôts.gouv.fr – site en maintenance</title></head></html>"
        self.assertTrue(sync.en_maintenance(ferme))
        for page in ["","<title>Liste des plateformes agréées</title>","<title>Plateformes</title> site en maintenance",ferme+f'<a href="{sync.BASE}{sync.FILES[0]}">']:
            self.assertFalse(sync.en_maintenance(page))
        prov = {"date_registre":"2026-12-18","date_releve":"2026-12-19"}
        constat = sync.constat_maintenance(prov,"2027-01-18")
        self.assertTrue(constat["maintenance"]);self.assertFalse(constat["publication_possible"])
        with self.assertRaises(ValueError):sync.constat_maintenance(prov,"2027-01-19")
