"""Génère la facture Factur-X (profil EN 16931) du kit de test.

Elle sert à l'étape « Importer une facture Factur-X reçue » du protocole : la
même facture est importée dans chaque logiciel, pour comparer la lecture
automatique des montants, de la TVA et des parties.

Le fournisseur est fictif, son SIREN (000000000) n'existe pas. L'acheteur
est l'entreprise du testeur, pour que le logiciel accepte la facture comme une
facture reçue.

Dépendances, hors du projet :
    python3 -m venv .venv-facturx
    .venv-facturx/bin/pip install factur-x reportlab

Usage :
    .venv-facturx/bin/python scripts/kit-test/generer-facturx.py \\
        --acheteur-nom "Ma Société SAS" --acheteur-siren 123456789 \\
        --acheteur-tva FR00123456789 --acheteur-adresse "1 rue X" \\
        --acheteur-cp 75001 --acheteur-ville Paris --sortie facture-test.pdf
"""

from __future__ import annotations

import argparse
import io
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from xml.sax.saxutils import escape

from facturx import generate_from_binary
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

VENDEUR = {
    "nom": "Fournisseur Fictif SAS (facture de test)",
    "siren": "000000000",
    "tva": "FR00000000000",
    "adresse": "1 rue de l'Exemple",
    "cp": "75001",
    "ville": "Paris",
}

LIGNES = [
    ("Ramette papier A4 80 g (carton de 5)", Decimal("4"), Decimal("22.50")),
    ("Prestation de mise en page", Decimal("1"), Decimal("150.00")),
]
TAUX_TVA = Decimal("20.00")


def arrondi(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def totaux() -> tuple[Decimal, Decimal, Decimal]:
    ht = arrondi(sum((q * pu for _, q, pu in LIGNES), Decimal("0")))
    tva = arrondi(ht * TAUX_TVA / 100)
    return ht, tva, ht + tva


def partie(balise: str, p: dict[str, str]) -> str:
    return f"""
      <ram:{balise}>
        <ram:Name>{escape(p['nom'])}</ram:Name>
        <ram:SpecifiedLegalOrganization>
          <ram:ID schemeID="0002">{p['siren']}</ram:ID>
        </ram:SpecifiedLegalOrganization>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>{escape(p['cp'])}</ram:PostcodeCode>
          <ram:LineOne>{escape(p['adresse'])}</ram:LineOne>
          <ram:CityName>{escape(p['ville'])}</ram:CityName>
          <ram:CountryID>FR</ram:CountryID>
        </ram:PostalTradeAddress>
        <ram:URIUniversalCommunication>
          <ram:URIID schemeID="0225">{p['siren']}</ram:URIID>
        </ram:URIUniversalCommunication>
        <ram:SpecifiedTaxRegistration>
          <ram:ID schemeID="VA">{p['tva']}</ram:ID>
        </ram:SpecifiedTaxRegistration>
      </ram:{balise}>"""


def xml_cii(numero: str, emission: date, acheteur: dict[str, str]) -> bytes:
    ht, tva, ttc = totaux()
    d = emission.strftime("%Y%m%d")
    lignes = ""
    for i, (libelle, qte, pu) in enumerate(LIGNES, start=1):
        lignes += f"""
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>{i}</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>{escape(libelle)}</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement>
        <ram:NetPriceProductTradePrice><ram:ChargeAmount>{pu}</ram:ChargeAmount></ram:NetPriceProductTradePrice>
      </ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery>
        <ram:BilledQuantity unitCode="C62">{qte}</ram:BilledQuantity>
      </ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax>
          <ram:TypeCode>VAT</ram:TypeCode>
          <ram:CategoryCode>S</ram:CategoryCode>
          <ram:RateApplicablePercent>{TAUX_TVA}</ram:RateApplicablePercent>
        </ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>{arrondi(qte * pu)}</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>"""

    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>{escape(numero)}</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">{d}</udt:DateTimeString></ram:IssueDateTime>
    <ram:IncludedNote><ram:Content>FACTURE DE TEST SANS VALEUR - kit de test efactureguide.fr</ram:Content></ram:IncludedNote>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>{lignes}
    <ram:ApplicableHeaderTradeAgreement>{partie('SellerTradeParty', VENDEUR)}{partie('BuyerTradeParty', acheteur)}
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery>
      <ram:ActualDeliverySupplyChainEvent>
        <ram:OccurrenceDateTime><udt:DateTimeString format="102">{d}</udt:DateTimeString></ram:OccurrenceDateTime>
      </ram:ActualDeliverySupplyChainEvent>
    </ram:ApplicableHeaderTradeDelivery>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>{tva}</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>{ht}</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>{TAUX_TVA}</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradePaymentTerms>
        <ram:Description>Paiement à 30 jours. Pénalités de retard : 3 fois le taux d'intérêt légal. Indemnité forfaitaire pour frais de recouvrement : 40 euros.</ram:Description>
      </ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>{ht}</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>{ht}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">{tva}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>{ttc}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>{ttc}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
"""
    return xml.encode("utf-8")


def pdf_visuel(numero: str, emission: date, acheteur: dict[str, str]) -> bytes:
    ht, tva, ttc = totaux()
    tampon = io.BytesIO()
    c = canvas.Canvas(tampon, pagesize=A4)
    c.setTitle(f"Facture {numero}")
    c.setAuthor(VENDEUR["nom"])
    y = 800
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, y, f"FACTURE {numero}")
    c.setFont("Helvetica-Bold", 10)
    c.drawString(50, y - 18, "FACTURE DE TEST SANS VALEUR - kit de test efactureguide.fr")
    c.setFont("Helvetica", 9)
    c.drawString(50, y - 34, f"Date d'émission et de livraison : {emission.strftime('%d/%m/%Y')}")
    y -= 70
    for titre, p, x in (("Vendeur", VENDEUR, 50), ("Acheteur", acheteur, 310)):
        c.setFont("Helvetica-Bold", 10)
        c.drawString(x, y, titre)
        c.setFont("Helvetica", 9)
        for i, t in enumerate(
            (p["nom"], p["adresse"], f"{p['cp']} {p['ville']}", f"SIREN {p['siren']}", f"TVA {p['tva']}"),
            start=1,
        ):
            c.drawString(x, y - 13 * i, t[:48])
    y -= 110
    c.setFont("Helvetica-Bold", 9)
    for x, t in ((50, "Désignation"), (330, "Qté"), (380, "PU HT"), (460, "Total HT")):
        c.drawString(x, y, t)
    c.setFont("Helvetica", 9)
    for libelle, q, pu in LIGNES:
        y -= 15
        c.drawString(50, y, libelle)
        c.drawRightString(350, y, str(q))
        c.drawRightString(430, y, f"{pu} €")
        c.drawRightString(520, y, f"{arrondi(q * pu)} €")
    y -= 35
    for libelle, v in (("Total HT", ht), (f"TVA {TAUX_TVA} %", tva), ("Total TTC", ttc)):
        c.drawString(380, y, libelle)
        c.drawRightString(520, y, f"{v} €")
        y -= 14
    y -= 20
    c.drawString(50, y, "Paiement à 30 jours. Pénalités de retard : 3 fois le taux d'intérêt légal.")
    c.drawString(50, y - 12, "Indemnité forfaitaire pour frais de recouvrement : 40 €.")
    c.showPage()
    c.save()
    return tampon.getvalue()


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("--acheteur-nom", default="Entreprise du testeur")
    a.add_argument("--acheteur-siren", default="000000000")
    a.add_argument("--acheteur-tva", default="FR00000000000")
    a.add_argument("--acheteur-adresse", default="Adresse du testeur")
    a.add_argument("--acheteur-cp", default="00000")
    a.add_argument("--acheteur-ville", default="Ville")
    a.add_argument("--numero", default="TEST-2026-0001")
    a.add_argument("--date", default=date.today().isoformat())
    a.add_argument("--sortie", required=True)
    args = a.parse_args()
    acheteur = {
        "nom": args.acheteur_nom,
        "siren": args.acheteur_siren,
        "tva": args.acheteur_tva,
        "adresse": args.acheteur_adresse,
        "cp": args.acheteur_cp,
        "ville": args.acheteur_ville,
    }
    emission = date.fromisoformat(args.date)
    pdf = generate_from_binary(
        pdf_visuel(args.numero, emission, acheteur),
        xml_cii(args.numero, emission, acheteur),
        flavor="factur-x",
        level="en16931",
        check_xsd=True,
        lang="fr-FR",
    )
    with open(args.sortie, "wb") as f:
        f.write(pdf)
    print(f"Factur-X EN 16931 écrit : {args.sortie}")


if __name__ == "__main__":
    main()
