import "server-only"

import { PDFDocument, StandardFonts, type PDFPage, type PDFFont } from "pdf-lib"
import {
  ENCRE, GRIS, TRAIT, LARGEUR, HAUTEUR, G, D, MARINE, OR, VOILE, BLANC,
  argentDe, pourcentDe, ecrire, couper, droite, centre, sur, envelopper,
  enTeteOfficiel, panneauPartie, piedOfficiel, filigrane, PALE,
  type LanguePdf, type CabinetPdf,
} from "@/lib/pdf/primitives"

export type { LanguePdf, CabinetPdf }

/**
 * Un intitulé de colonne qui tient dans SA colonne.
 *
 * Les intitulés étaient écrits sur une ligne, quelle que soit leur longueur :
 * « SOLDE DE CLÔTURE » débordait sur « RETRAITS », « DERNIÈRE TRANSACTION »
 * sur « OUVERTURE ». Trop large, l'intitulé passe sur deux lignes, coupé au
 * dernier espace qui tient.
 */
function intitule(
  page: PDFPage,
  texte: string,
  x: number,
  yHaut: number,
  police: PDFFont,
  taille: number,
  largeurMax: number,
  aligne: "gauche" | "droite"
) {
  // Nettoyé AVANT d'être mesuré : la police standard ne sait pas encoder
  // « − », et la mesure lèverait là où l'écriture, elle, le remplace.
  texte = sur(texte)
  const mots = texte.split(" ")
  let lignes = [texte]
  if (police.widthOfTextAtSize(texte, taille) > largeurMax && mots.length > 1) {
    let coupure = mots.length - 1
    while (coupure > 1 && police.widthOfTextAtSize(mots.slice(0, coupure).join(" "), taille) > largeurMax) coupure--
    lignes = [mots.slice(0, coupure).join(" "), mots.slice(coupure).join(" ")]
  }
  const interligne = taille + 2
  // Le bloc d'une ou deux lignes est centré dans le bandeau de 26 points ;
  // y est la ligne de base de la première, à 80 % de la taille sous son haut.
  const hauteurBloc = lignes.length * taille + (lignes.length - 1) * 2
  let y = yHaut - (26 - hauteurBloc) / 2 - taille * 0.8
  for (const l of lignes) {
    if (aligne === "droite") droite(page, l, x, y, police, taille, BLANC)
    else ecrire(page, l, { x, y, size: taille, font: police, color: BLANC })
    y -= interligne
  }
}

/**
 * Système d'harmonisation documentaire officiel (Factures, Reçus, Registres, Rapprochements).
 * Calqué rigoureusement sur le modèle maître des Ententes professionnelles.
 */

const MOTS = {
  fr: {
    facture: "FACTURE",
    factureSousTitre: "ÉMISSION OFFICIELLE",
    recu: "REÇU DE PAIEMENT",
    recuSousTitre: "CONFIRMATION DE RÈGLEMENT",
    consultantCric: "Consultant réglementé CRIC",
    permisAbrege: "Permis CRIC",
    factureA: "FACTURÉ À",
    recuDe: "REÇU DE",
    dateEmise: "DATE D'ÉMISSION",
    dateRecu: "DATE DU PAIEMENT",
    numeroFacture: "N° DE FACTURE",
    numeroRecu: "N° DE REÇU",
    echeance: "ÉCHÉANCE",
    montantDu: "MONTANT DÛ",
    montantRecu: "MONTANT REÇU",
    dossier: "DOSSIER",
    description: "DESCRIPTION DU SERVICE",
    taux: "PRIX UNIT.",
    quantite: "QTÉ",
    montant: "MONTANT (CAD)",
    plusTaxes: "+ taxes",
    nonTaxable: "non taxable",
    sousTotal: "Sous-total honoraires",
    tps: "TPS",
    tvq: "TVQ",
    exonere: "Exonérée de taxes",
    total: "Total facturé",
    dejaRegle: "Déjà réglé",
    soldeDu: "SOLDE RESTANT DÛ",
    notes: "NOTES DU CABINET",
    conditions: "MODALITÉS ET CONDITIONS DE PAIEMENT",
    brouillon: "BROUILLON",
    page: (n: number, sur: number) => `Page ${n} sur ${sur}`,
    factureLiee: "FACTURE LIÉE",
    totalFacture: "Total de la facture",
    regleAJour: "Total réglé à ce jour",
    soldeRestant: "SOLDE RESTANT",
    servicesFactures: "SERVICES FACTURÉS",
    pieceMouvement: "PIÈCE DE MOUVEMENT",
    numeroPiece: "N° DE PIÈCE",
    dateMouvement: "DATE DU MOUVEMENT",
    clientRepere: "CLIENT",
    detailMouvement: "DÉTAIL DU MOUVEMENT",
    typeMouvement: "Type de mouvement",
    montantMouvement: "Montant",
    noteMouvement: "Note",
    factureMouvement: "Facture liée",
    journalMouvements: "JOURNAL DES MOUVEMENTS",
    etatAu: "ÉTAT AU",
    nombreMouvements: "MOUVEMENTS",
    colDate: "DATE",
    colMouvement: "MOUVEMENT",
    colObjet: "OBJET",
    colMontantJ: "MONTANT",
    colSoldeCompte: "SOLDE DU COMPTE",
    totalEntrees: "Total des entrées",
    totalSorties: "Total des sorties",
    soldeFinal: "SOLDE DU COMPTE",
    aucunMouvement: "Aucun mouvement n'a été enregistré.",
    typesCourts: { deposit: "Dépôt du client", withdrawal: "Débours payé", transfer_to_business: "Virement d'honoraires", refund_to_client: "Remboursement" } as Record<string, string>,
    saisiPar: "Saisi par",
    saisiLe: "Saisi le",
    soldeAvant: "Solde du client avant le mouvement",
    soldeApres: "SOLDE DU CLIENT APRÈS",
    typesMouvement: { deposit: "Dépôt", withdrawal: "Débours payé", transfer_to_business: "Virement d'honoraires au compte du cabinet", refund_to_client: "Remboursement au client" } as Record<string, string>,
    taxesFacture: "Taxes (TPS et TVQ)",
    fiducie1: "Ces fonds sont détenus en fidéicommis (art. 13) et ne seront virés au compte",
    fiducie2: "général du cabinet qu'au fur et à mesure des services rendus.",
    merci: "Merci de votre confiance.",
    rapprochement: "ÉTAT DE RAPPROCHEMENT",
    rapprochementSousTitre: "COMPTE EN FIDÉICOMMIS",
    registreMensuel: "REGISTRE DU COMPTE CLIENT",
    registreSousTitre: "COMPTE EN FIDÉICOMMIS",
    periodeRegistre: "PÉRIODE DU REGISTRE",
    colClient: "CLIENT",
    colDerniere: "DERNIÈRE TRANSACTION",
    colOuverture: "OUVERTURE",
    colDepots: "DÉPÔTS (+)",
    colRetraits: "RETRAITS (−)",
    colSolde: "SOLDE DE CLÔTURE",
    totauxRegistre: "TOTAUX CONSOLIDÉS",
    fondsDetenus: "TOTAL DES FONDS DÉTENUS POUR LES CLIENTS",
    aucunFonds: "Aucun client n'avait de fonds détenus au cours de cette période.",
    responsabiliteRegistre: "Outil de tenue de registre conforme au règlement du Collège (CICC). Le consultant",
    responsabiliteRegistre2: "demeure responsable de ses obligations professionnelles et de ses rapprochements.",
    compteFiducie: "COMPTE EN FIDÉICOMMIS",
    periodeArretee: "PÉRIODE ARRÊTÉE AU",
    soldeReleve: "Solde du relevé bancaire",
    soldeRegistre: "Solde selon le registre clients",
    elementsRapprochement: "ÉLÉMENTS DE RAPPROCHEMENT (AJUSTEMENTS)",
    aucunEcart: "Aucun élément de rapprochement : le relevé bancaire et le registre concordent exactement.",
    soldeRapproche: "SOLDE RAPPROCHÉ",
    ecartResiduel: "ÉCART RÉSIDUEL",
    ventilationClients: "VENTILATION PAR DOSSIER CLIENT",
    client: "Client / Dossier",
    solde: "Solde détenu",
    totalVentilation: "Total de la ventilation clients",
    attestation: "J'atteste que le présent état a été dressé à partir du registre du compte en",
    attestation2: "fidéicommis du cabinet et du relevé bancaire de la période indiquée conformément aux règles du CICC.",
    arreteLe: "Arrêté le",
    par: "Par le consultant :",
    signatureConsultant: "Signature du CRIC titulaire :",
    brouillonRappro: "NON ARRÊTÉ",
    modeCol: "MODE DE PAIEMENT",
    dateCol: "DATE",
    paiement: "Paiement reçu",
    destinationCol: "DESTINATION",
    enFiducie: "Compte fidéicommis (fiducie)",
    compteGeneral: "Compte d'exploitation",
    modes: {
      card: "Carte bancaire",
      interac: "Virement Interac",
      bank_transfer: "Virement bancaire",
      cheque: "Chèque",
      cash: "Comptant",
      other: "Autre mode",
    } as Record<string, string>,
  },
  en: {
    facture: "INVOICE",
    factureSousTitre: "OFFICIAL ISSUANCE",
    recu: "PAYMENT RECEIPT",
    recuSousTitre: "SETTLEMENT CONFIRMATION",
    consultantCric: "Regulated Canadian Immigration Consultant",
    permisAbrege: "RCIC Licence",
    factureA: "BILLED TO",
    recuDe: "RECEIVED FROM",
    dateEmise: "DATE ISSUED",
    dateRecu: "PAYMENT DATE",
    numeroFacture: "INVOICE NUMBER",
    numeroRecu: "RECEIPT NUMBER",
    echeance: "DUE DATE",
    montantDu: "AMOUNT DUE",
    montantRecu: "AMOUNT RECEIVED",
    dossier: "MATTER",
    description: "SERVICE DESCRIPTION",
    taux: "UNIT PRICE",
    quantite: "QTY",
    montant: "AMOUNT (CAD)",
    plusTaxes: "+ tax",
    nonTaxable: "non-taxable",
    sousTotal: "Professional fees subtotal",
    tps: "GST",
    tvq: "QST",
    exonere: "Tax exempt",
    total: "Total invoiced",
    dejaRegle: "Already paid",
    soldeDu: "REMAINING BALANCE DUE",
    notes: "FIRM NOTES",
    conditions: "PAYMENT TERMS & CONDITIONS",
    brouillon: "DRAFT",
    page: (n: number, sur: number) => `Page ${n} of ${sur}`,
    factureLiee: "LINKED INVOICE",
    totalFacture: "Invoice total",
    regleAJour: "Paid to date",
    soldeRestant: "REMAINING BALANCE",
    servicesFactures: "SERVICES BILLED",
    pieceMouvement: "MOVEMENT VOUCHER",
    numeroPiece: "VOUCHER NO.",
    dateMouvement: "MOVEMENT DATE",
    clientRepere: "CLIENT",
    detailMouvement: "MOVEMENT DETAILS",
    typeMouvement: "Movement type",
    montantMouvement: "Amount",
    noteMouvement: "Note",
    factureMouvement: "Related invoice",
    journalMouvements: "TRANSACTION LEDGER",
    etatAu: "AS OF",
    nombreMouvements: "MOVEMENTS",
    colDate: "DATE",
    colMouvement: "MOVEMENT",
    colObjet: "PURPOSE",
    colMontantJ: "AMOUNT",
    colSoldeCompte: "ACCOUNT BALANCE",
    totalEntrees: "Total deposits",
    totalSorties: "Total withdrawals",
    soldeFinal: "ACCOUNT BALANCE",
    aucunMouvement: "No movement has been recorded.",
    typesCourts: { deposit: "Client deposit", withdrawal: "Paid disbursement", transfer_to_business: "Fee transfer", refund_to_client: "Refund" } as Record<string, string>,
    saisiPar: "Recorded by",
    saisiLe: "Recorded on",
    soldeAvant: "Client balance before the movement",
    soldeApres: "CLIENT BALANCE AFTER",
    typesMouvement: { deposit: "Deposit", withdrawal: "Paid disbursement", transfer_to_business: "Fee transfer to the firm's account", refund_to_client: "Refund to the client" } as Record<string, string>,
    taxesFacture: "Taxes (GST and QST)",
    fiducie1: "These funds are held in trust (s. 13) and will only be transferred to the",
    fiducie2: "firm's general account as services are rendered.",
    merci: "Thank you for your trust.",
    rapprochement: "RECONCILIATION STATEMENT",
    rapprochementSousTitre: "TRUST ACCOUNT",
    registreMensuel: "CLIENT ACCOUNT REGISTER",
    registreSousTitre: "TRUST ACCOUNT",
    periodeRegistre: "REGISTER PERIOD",
    colClient: "CLIENT",
    colDerniere: "LAST TRANSACTION",
    colOuverture: "OPENING",
    colDepots: "DEPOSITS (+)",
    colRetraits: "WITHDRAWALS (−)",
    colSolde: "CLOSING BALANCE",
    totauxRegistre: "CONSOLIDATED TOTALS",
    fondsDetenus: "TOTAL FUNDS HELD FOR CLIENTS",
    aucunFonds: "No client held funds during this period.",
    responsabiliteRegistre: "Record-keeping tool complying with College (CICC) regulations. The consultant",
    responsabiliteRegistre2: "remains responsible for their professional obligations and reconciliations.",
    compteFiducie: "TRUST ACCOUNT",
    periodeArretee: "PERIOD ENDING",
    soldeReleve: "Bank statement balance",
    soldeRegistre: "Balance as per client ledger",
    elementsRapprochement: "RECONCILING ITEMS (ADJUSTMENTS)",
    aucunEcart: "No reconciling items: the bank statement and the ledger agree exactly.",
    soldeRapproche: "RECONCILED BALANCE",
    ecartResiduel: "UNEXPLAINED DIFFERENCE",
    ventilationClients: "BREAKDOWN BY CLIENT MATTER",
    client: "Client / Matter",
    solde: "Funds held",
    totalVentilation: "Total client breakdown",
    attestation: "I certify that this statement was prepared from the firm's trust account",
    attestation2: "ledger and the bank statement for the period indicated in compliance with CICC rules.",
    arreteLe: "Closed on",
    par: "By consultant:",
    signatureConsultant: "RCIC signature:",
    brouillonRappro: "NOT CLOSED",
    modeCol: "PAYMENT METHOD",
    dateCol: "DATE",
    paiement: "Payment received",
    destinationCol: "DESTINATION",
    enFiducie: "Trust account",
    compteGeneral: "General operating account",
    modes: {
      card: "Credit card",
      interac: "Interac e-Transfer",
      bank_transfer: "Bank wire transfer",
      cheque: "Cheque",
      cash: "Cash",
      other: "Other method",
    } as Record<string, string>,
  },
} as const

export interface LignePdf {
  description: string
  quantite: number
  prixUnitaire: number
  taxable: boolean
}

export interface FacturePdf {
  numero: string
  date: string
  echeance: string | null
  statut: string
  clientNom: string
  clientCourriel: string
  clientAdresse: string
  dossierReference: string
  consultant: string
  lignes: LignePdf[]
  sousTotal: number
  tps: number
  tvq: number
  total: number
  regle: number
  notes: string
  tauxTps?: number
  tauxTvq?: number
  exonere?: boolean
  langue?: LanguePdf
}

/**
 * Génération de la FACTURE PROFESSIONNELLE conforme au design des ententes.
 */
export async function facturePdf(f: FacturePdf, c: CabinetPdf): Promise<Uint8Array> {
  const langue: LanguePdf = f.langue ?? "fr"
  const m = MOTS[langue]
  const argent = argentDe(langue)
  const pourcent = pourcentDe(langue)

  const doc = await PDFDocument.create()
  const page = doc.addPage([LARGEUR, HAUTEUR])
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const gras = await doc.embedFont(StandardFonts.HelveticaBold)

  const solde = f.total - f.regle

  // 1. En-tête officiel bi-colonne
  const reperes = [
    { label: m.numeroFacture, valeur: f.numero },
    { label: m.dateEmise, valeur: f.date },
    { label: m.echeance, valeur: f.echeance || "—" },
    { label: m.dossier, valeur: f.dossierReference ? `${f.dossierReference}${f.consultant ? ` (${f.consultant})` : ""}` : "—" },
  ]

  let y = await enTeteOfficiel(
    doc,
    page,
    c,
    normal,
    gras,
    { surTitre: m.facture, sousTitre: m.factureSousTitre },
    m.permisAbrege,
    reperes
  )

  // 2. Panneau Client « FACTURÉ À » + Encadré montant dû en haut
  const largeurPanneau = 240
  const lignesClient = [
    { texte: f.clientNom, taille: 10, gras: true, couleur: ENCRE },
    { texte: f.clientAdresse, taille: 8.5, gras: false, couleur: GRIS },
    { texte: f.clientCourriel, taille: 8.5, gras: false, couleur: GRIS },
  ]
  const hPanneau = panneauPartie(page, G, y, largeurPanneau, m.factureA, lignesClient, normal, gras)

  // Encadré récapitulatif Montant Dû / Solde en haut à droite
  const xEncadre = 320
  const largEncadre = D - xEncadre
  page.drawRectangle({
    x: xEncadre, y: y - hPanneau, width: largEncadre, height: hPanneau, color: VOILE,
    borderColor: TRAIT, borderWidth: 0.5,
  })
  page.drawRectangle({
    x: xEncadre, y: y - hPanneau, width: 3, height: hPanneau, color: OR,
  })
  ecrire(page, m.montantDu, { x: xEncadre + 12, y: y - 16, size: 8, font: gras, color: GRIS })
  ecrire(page, argent(solde), { x: xEncadre + 12, y: y - 36, size: 15, font: gras, color: MARINE })
  if (f.regle > 0) {
    ecrire(page, `${m.totalFacture} : ${argent(f.total)}`, { x: xEncadre + 12, y: y - 52, size: 8, font: normal, color: GRIS })
    ecrire(page, `${m.dejaRegle} : ${argent(f.regle)}`, { x: xEncadre + 12, y: y - 63, size: 8, font: normal, color: GRIS })
  }

  y -= hPanneau + 18

  // 3. Tableau des prestations & débours
  const largeurTableau = D - G
  const HAUTEUR_ENTETE = 22
  const xTaux = 370
  const xQte = 435
  const xMontant = D - 10

  // Bandeau d'en-tête de tableau en MARINE pleine
  page.drawRectangle({ x: G, y: y - HAUTEUR_ENTETE, width: largeurTableau, height: HAUTEUR_ENTETE, color: MARINE })
  ecrire(page, m.description, { x: G + 10, y: y - 14.5, size: 8, font: gras, color: BLANC })
  droite(page, m.taux, xTaux, y - 14.5, gras, 8, BLANC)
  droite(page, m.quantite, xQte, y - 14.5, gras, 8, BLANC)
  droite(page, m.montant, xMontant, y - 14.5, gras, 8, BLANC)
  y -= HAUTEUR_ENTETE

  // Lignes de services
  for (const l of f.lignes) {
    const hLigne = 26
    page.drawRectangle({
      x: G, y: y - hLigne, width: largeurTableau, height: hLigne,
      borderColor: TRAIT, borderWidth: 0.5,
    })
    ecrire(page, couper(l.description, normal, 9.5, 270), { x: G + 10, y: y - 13, size: 9.5, font: normal, color: ENCRE })
    if (l.taxable) {
      ecrire(page, `(${m.plusTaxes})`, { x: G + 10, y: y - 22, size: 7.5, font: normal, color: GRIS })
    } else {
      ecrire(page, `(${m.nonTaxable})`, { x: G + 10, y: y - 22, size: 7.5, font: normal, color: GRIS })
    }

    droite(page, argent(l.prixUnitaire), xTaux, y - 15, normal, 9, GRIS)
    droite(page, String(l.quantite), xQte, y - 15, normal, 9, GRIS)
    droite(page, argent(l.quantite * l.prixUnitaire), xMontant, y - 15, gras, 9.5, ENCRE)
    y -= hLigne
  }

  // 4. Bloc des Totaux & Taxes
  y -= 8
  const xTotauxLibelle = 430

  // Sous-total
  droite(page, m.sousTotal, xTotauxLibelle, y, normal, 9, GRIS)
  droite(page, argent(f.sousTotal), xMontant, y, normal, 9, ENCRE)
  y -= 15

  // Taxes
  if (f.exonere) {
    droite(page, m.exonere, xTotauxLibelle, y, normal, 9, GRIS)
    y -= 15
  } else {
    const taxes: [string, number, number][] = [
      [m.tps, f.tauxTps ?? 0, f.tps],
      [m.tvq, f.tauxTvq ?? 0, f.tvq],
    ]
    for (const [nom, taux, valeur] of taxes) {
      if (taux <= 0 && valeur <= 0) continue
      droite(page, `${nom} (${pourcent(taux)})`, xTotauxLibelle, y, normal, 8.5, GRIS)
      droite(page, `+${argent(valeur)}`, xMontant, y, normal, 8.5, GRIS)
      y -= 14
    }
  }

  // Total général
  page.drawLine({ start: { x: 320, y: y + 6 }, end: { x: D, y: y + 6 }, thickness: 0.5, color: TRAIT })
  y -= 4
  droite(page, m.total, xTotauxLibelle, y, gras, 10, MARINE)
  droite(page, argent(f.total), xMontant, y, gras, 10, MARINE)
  y -= 16

  // Déjà réglé éventuel
  if (f.regle > 0) {
    droite(page, m.dejaRegle, xTotauxLibelle, y, normal, 9, GRIS)
    droite(page, `−${argent(f.regle)}`, xMontant, y, normal, 9, GRIS)
    y -= 15
  }

  // Bandeau final de SOLDE DÛ
  const hBandeauSolde = 22
  page.drawRectangle({ x: 320, y: y - hBandeauSolde, width: D - 320, height: hBandeauSolde, color: MARINE })
  ecrire(page, m.soldeDu, { x: 330, y: y - 14.5, size: 9, font: gras, color: BLANC })
  droite(page, argent(solde), xMontant, y - 14.5, gras, 10, BLANC)
  y -= hBandeauSolde + 16

  // 5. Notes du cabinet & Conditions de paiement
  const yBas = Math.max(y, 110)
  if (f.notes || c.conditionsPaiement) {
    const lignesNotes: string[] = []
    if (f.notes) lignesNotes.push(`${m.notes} : ${f.notes}`)
    if (c.conditionsPaiement) {
      lignesNotes.push(`${m.conditions} : ${c.conditionsPaiement.split("\n")[0]}`)
    }
    const hEncadreNotes = lignesNotes.length * 13 + 12
    page.drawRectangle({
      x: G, y: yBas - hEncadreNotes, width: largeurTableau, height: hEncadreNotes, color: VOILE,
      borderColor: TRAIT, borderWidth: 0.5,
    })
    page.drawRectangle({
      x: G, y: yBas - hEncadreNotes, width: 2.5, height: hEncadreNotes, color: OR,
    })
    let yTxt = yBas - 12
    for (const ligne of lignesNotes) {
      ecrire(page, couper(ligne, normal, 8, largeurTableau - 20), {
        x: G + 10, y: yTxt, size: 8, font: normal, color: ENCRE,
      })
      yTxt -= 13
    }
  }

  // 6. Pied de page officiel plein en MARINE
  const numerosTaxe = [c.numeroTps && `${m.tps} : ${c.numeroTps}`, c.numeroTvq && `${m.tvq} : ${c.numeroTvq}`]
    .filter(Boolean).join("  ·  ")
  const mentionGauche = numerosTaxe || c.nom
  piedOfficiel(page, f.numero, mentionGauche, 1, 1, normal, gras)

  if (f.statut === "draft") filigrane(page, m.brouillon, gras)

  return doc.save()
}

/**
 * Interface & Génération du REÇU DE PAIEMENT conforme aux ententes.
 */
export interface RecuPdf {
  numero: string
  date: string
  montant: number
  mode: string
  reference: string
  notes: string
  clientNom: string
  clientCourriel: string
  dossierReference: string
  factureNumero: string
  factureTotal: number
  dejaRegle: number
  enFideicommis: boolean
  /**
   * Les services de la facture réglée, tels qu'elle les porte. Le reçu les
   * reprend pour qu'on sache CE QUI a été payé, et pas seulement combien —
   * c'est ce qu'un client produit à l'impôt ou à son employeur.
   */
  services?: LignePdf[]
  langue?: LanguePdf
}

export async function recuPdf(r: RecuPdf, c: CabinetPdf): Promise<Uint8Array> {
  const langue: LanguePdf = r.langue ?? "fr"
  const m = MOTS[langue]
  const argent = argentDe(langue)

  const doc = await PDFDocument.create()
  const page = doc.addPage([LARGEUR, HAUTEUR])
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const gras = await doc.embedFont(StandardFonts.HelveticaBold)

  // 1. En-tête officiel bi-colonne
  const reperes = [
    { label: m.numeroRecu, valeur: r.numero },
    { label: m.dateRecu, valeur: r.date },
    { label: m.factureLiee, valeur: r.factureNumero || "—" },
    { label: m.dossier, valeur: r.dossierReference || "—" },
  ]

  let y = await enTeteOfficiel(
    doc,
    page,
    c,
    normal,
    gras,
    { surTitre: m.recu, sousTitre: m.recuSousTitre },
    m.permisAbrege,
    reperes
  )

  // 2. Panneau « REÇU DE » + Encadré Montant Reçu
  const largeurPanneau = 240
  const lignesClient = [
    { texte: r.clientNom, taille: 10, gras: true, couleur: ENCRE },
    { texte: r.clientCourriel, taille: 8.5, gras: false, couleur: GRIS },
    { texte: r.reference ? `Réf. transaction : ${r.reference}` : "", taille: 8, gras: false, couleur: GRIS },
  ]
  const hPanneau = panneauPartie(page, G, y, largeurPanneau, m.recuDe, lignesClient, normal, gras)

  // Encadré Montant Reçu en haut à droite
  const xEncadre = 320
  const largEncadre = D - xEncadre
  page.drawRectangle({
    x: xEncadre, y: y - hPanneau, width: largEncadre, height: hPanneau, color: VOILE,
    borderColor: TRAIT, borderWidth: 0.5,
  })
  page.drawRectangle({
    x: xEncadre, y: y - hPanneau, width: 3, height: hPanneau, color: OR,
  })
  ecrire(page, m.montantRecu, { x: xEncadre + 12, y: y - 16, size: 8, font: gras, color: GRIS })
  ecrire(page, argent(r.montant), { x: xEncadre + 12, y: y - 36, size: 15, font: gras, color: MARINE })
  ecrire(page, `${m.modeCol} : ${m.modes[r.mode] ?? r.mode}`, { x: xEncadre + 12, y: y - 52, size: 8.5, font: normal, color: ENCRE })
  ecrire(page, r.enFideicommis ? m.enFiducie : m.compteGeneral, { x: xEncadre + 12, y: y - 64, size: 8, font: gras, color: r.enFideicommis ? MARINE : GRIS })

  y -= hPanneau + 20

  // 3. Tableau du Versement
  const largeurTableau = D - G
  const HAUTEUR_ENTETE = 22
  // « DESTINATION » commençait à 420 et débordait sur « MONTANT (CAD) ».
  const xMode = 300
  const xDest = 395
  const xMontant = D - 10

  page.drawRectangle({ x: G, y: y - HAUTEUR_ENTETE, width: largeurTableau, height: HAUTEUR_ENTETE, color: MARINE })
  ecrire(page, m.description, { x: G + 10, y: y - 14.5, size: 8, font: gras, color: BLANC })
  ecrire(page, m.modeCol, { x: xMode, y: y - 14.5, size: 8, font: gras, color: BLANC })
  ecrire(page, m.destinationCol, { x: xDest, y: y - 14.5, size: 8, font: gras, color: BLANC })
  droite(page, m.montant, xMontant, y - 14.5, gras, 8, BLANC)
  y -= HAUTEUR_ENTETE

  const hLigne = 26
  page.drawRectangle({
    x: G, y: y - hLigne, width: largeurTableau, height: hLigne,
    borderColor: TRAIT, borderWidth: 0.5,
  })
  // La ligne dit CE QUI a été payé : les services de la facture réglée. Elle
  // affichait « Paiement reçu » — vrai, mais le client lisait un reçu sans
  // savoir pour quoi. La note du paiement (« tranche ») la complète.
  const servicesPayes = (r.services ?? []).map((l) => l.description).filter(Boolean).join(" · ")
  const libellePaiement = servicesPayes
    ? r.notes ? `${servicesPayes} — ${r.notes}` : servicesPayes
    : r.notes || m.paiement
  ecrire(page, couper(libellePaiement, normal, 9.5, 230), { x: G + 10, y: y - 16, size: 9.5, font: normal, color: ENCRE })
  ecrire(page, m.modes[r.mode] ?? r.mode, { x: xMode, y: y - 16, size: 9, font: normal, color: GRIS })
  ecrire(page, r.enFideicommis ? "Fidéicommis" : "Général", { x: xDest, y: y - 16, size: 8.5, font: gras, color: r.enFideicommis ? MARINE : GRIS })
  droite(page, argent(r.montant), xMontant, y - 16, gras, 9.5, ENCRE)
  y -= hLigne + 16

  // 3 bis. Les services de la facture réglée — mêmes libellés, mêmes montants
  // que sur la facture. Ce que les lignes ne couvrent pas du total, ce sont
  // les taxes : on l'affiche tel quel plutôt que de refaire leur calcul ici.
  const services = r.services ?? []
  if (services.length > 0) {
    const xQte = 435
    page.drawRectangle({ x: G, y: y - HAUTEUR_ENTETE, width: largeurTableau, height: HAUTEUR_ENTETE, color: MARINE })
    ecrire(page, m.servicesFactures, { x: G + 10, y: y - 14.5, size: 8, font: gras, color: BLANC })
    droite(page, m.quantite, xQte, y - 14.5, gras, 8, BLANC)
    droite(page, m.montant, xMontant, y - 14.5, gras, 8, BLANC)
    y -= HAUTEUR_ENTETE

    // Une page, pas davantage : au-delà, le reçu renvoie à la facture plutôt
    // que de déborder sous le pied de page.
    const hService = 20
    let affichees = 0
    for (const l of services) {
      if (y - hService < 210) break
      page.drawRectangle({ x: G, y: y - hService, width: largeurTableau, height: hService, borderColor: TRAIT, borderWidth: 0.5 })
      ecrire(page, couper(l.description, normal, 9, 330), { x: G + 10, y: y - 13, size: 9, font: normal, color: ENCRE })
      droite(page, String(l.quantite), xQte, y - 13, normal, 9, GRIS)
      droite(page, argent(l.quantite * l.prixUnitaire), xMontant, y - 13, normal, 9, ENCRE)
      y -= hService
      affichees++
    }
    if (affichees < services.length) {
      ecrire(page, `… ${r.factureNumero}`, { x: G + 10, y: y - 12, size: 8, font: normal, color: GRIS })
      y -= 16
    }

    const horsTaxes = services.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0)
    const taxes = Math.round((r.factureTotal - horsTaxes) * 100) / 100
    if (affichees === services.length && taxes > 0) {
      y -= 4
      droite(page, m.taxesFacture, 430, y - 10, normal, 8.5, GRIS)
      droite(page, `+${argent(taxes)}`, xMontant, y - 10, normal, 8.5, GRIS)
      y -= 14
    }
    y -= 16
  }

  // 4. Synthèse de la Facture rattachée
  if (r.factureNumero) {
    const xTotauxLibelle = 430
    droite(page, m.totalFacture, xTotauxLibelle, y, normal, 9, GRIS)
    droite(page, argent(r.factureTotal), xMontant, y, normal, 9, ENCRE)
    y -= 15
    droite(page, m.regleAJour, xTotauxLibelle, y, normal, 9, GRIS)
    droite(page, `−${argent(r.dejaRegle)}`, xMontant, y, normal, 9, GRIS)
    y -= 15

    const soldeRestant = Math.max(0, r.factureTotal - r.dejaRegle)
    const hBandeauSolde = 22
    page.drawRectangle({ x: 320, y: y - hBandeauSolde, width: D - 320, height: hBandeauSolde, color: MARINE })
    ecrire(page, m.soldeRestant, { x: 330, y: y - 14.5, size: 9, font: gras, color: BLANC })
    droite(page, argent(soldeRestant), xMontant, y - 14.5, gras, 10, BLANC)
    y -= hBandeauSolde + 20
  }

  // 5. Mention légale fidéicommis (Article 13 CICC)
  if (r.enFideicommis) {
    page.drawRectangle({
      x: G, y: y - 36, width: largeurTableau, height: 36, color: VOILE,
      borderColor: TRAIT, borderWidth: 0.5,
    })
    page.drawRectangle({
      x: G, y: y - 36, width: 2.5, height: 36, color: OR,
    })
    ecrire(page, m.fiducie1, { x: G + 10, y: y - 14, size: 8, font: normal, color: ENCRE })
    ecrire(page, m.fiducie2, { x: G + 10, y: y - 26, size: 8, font: normal, color: ENCRE })
    y -= 46
  }

  ecrire(page, m.merci, { x: G, y: Math.max(y, 100), size: 9, font: normal, color: GRIS })

  // 6. Pied de page officiel plein
  piedOfficiel(page, r.numero, c.nom, 1, 1, normal, gras)

  return doc.save()
}

/**
 * Interface & Génération du REGISTRE MENSUEL DU COMPTE CLIENT (Fidéicommis).
 */
export interface RegistreMensuelPdf {
  periode: string
  lignes: {
    nom: string
    dernierMouvement: string | null
    ouverture: number
    depots: number
    retraits: number
    cloture: number
  }[]
  totaux: { ouverture: number; depots: number; retraits: number; cloture: number }
  langue?: LanguePdf
}

export async function registreMensuelPdf(
  r: RegistreMensuelPdf,
  c: CabinetPdf
): Promise<Uint8Array> {
  const langue: LanguePdf = r.langue ?? "fr"
  const m = MOTS[langue]
  const argent = argentDe(langue)

  const doc = await PDFDocument.create()
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const gras = await doc.embedFont(StandardFonts.HelveticaBold)

  const pages: PDFPage[] = []
  let page = doc.addPage([LARGEUR, HAUTEUR])
  pages.push(page)

  // Chaque colonne chiffrée a la même largeur (65 points), et les intitulés
  // trop longs passent sur deux lignes : plus rien ne se chevauche.
  const xNom = G + 10
  const xDerniere = 180
  const xOuverture = D - 205
  const xDepots = D - 140
  const xRetraits = D - 75
  const xSolde = D - 10
  const LARGEUR_COLONNE = 58
  const largeurTableau = D - G

  // 1. En-tête officiel
  const reperes = [
    { label: m.periodeRegistre, valeur: r.periode },
    { label: m.compteFiducie, valeur: c.nom || "—" },
    { label: "TITULAIRE CRIC", valeur: c.numeroPermis ? `${m.permisAbrege} ${c.numeroPermis}` : "—" },
  ]

  let y = await enTeteOfficiel(
    doc,
    page,
    c,
    normal,
    gras,
    { surTitre: m.registreMensuel, sousTitre: m.registreSousTitre },
    m.permisAbrege,
    reperes
  )

  // 2. Encadré de synthèse : TOTAL FONDS DÉTENUS
  const hSynthese = 38
  page.drawRectangle({
    x: G, y: y - hSynthese, width: largeurTableau, height: hSynthese, color: VOILE,
    borderColor: TRAIT, borderWidth: 0.5,
  })
  page.drawRectangle({
    x: G, y: y - hSynthese, width: 3, height: hSynthese, color: OR,
  })
  ecrire(page, m.fondsDetenus, { x: G + 12, y: y - 16, size: 8, font: gras, color: GRIS })
  ecrire(page, argent(r.totaux.cloture), { x: G + 12, y: y - 30, size: 14, font: gras, color: MARINE })
  droite(page, `Période : ${r.periode}`, D - 12, y - 22, normal, 9, GRIS)
  y -= hSynthese + 18

  // 3. Dessin des colonnes du tableau
  const HAUTEUR_ENTETE = 26
  const enTeteColonnes = (p: PDFPage, yy: number) => {
    p.drawRectangle({ x: G, y: yy - HAUTEUR_ENTETE, width: largeurTableau, height: HAUTEUR_ENTETE, color: MARINE })
    intitule(p, m.colClient, xNom, yy, gras, 7.5, xDerniere - xNom - 10, "gauche")
    intitule(p, m.colDerniere, xDerniere, yy, gras, 7.5, xOuverture - LARGEUR_COLONNE - xDerniere - 8, "gauche")
    intitule(p, m.colOuverture, xOuverture, yy, gras, 7.5, LARGEUR_COLONNE, "droite")
    intitule(p, m.colDepots, xDepots, yy, gras, 7.5, LARGEUR_COLONNE, "droite")
    intitule(p, m.colRetraits, xRetraits, yy, gras, 7.5, LARGEUR_COLONNE, "droite")
    intitule(p, m.colSolde, xSolde, yy, gras, 7.5, LARGEUR_COLONNE, "droite")
  }

  enTeteColonnes(page, y)
  y -= HAUTEUR_ENTETE

  const BAS_PAGE = 80

  if (r.lignes.length === 0) {
    y -= 15
    ecrire(page, m.aucunFonds, { x: G + 10, y, size: 9, font: normal, color: GRIS })
    y -= 20
  }

  for (const l of r.lignes) {
    if (y < BAS_PAGE + 40) {
      page = doc.addPage([LARGEUR, HAUTEUR])
      pages.push(page)
      y = 780
      // En-tête de rappel sur page 2+
      ecrire(page, `${c.nom}  ·  ${m.registreMensuel} (${r.periode})`, { x: G, y: 792, size: 8, font: normal, color: GRIS })
      page.drawLine({ start: { x: G, y: 784 }, end: { x: G + 40, y: 784 }, thickness: 1.6, color: OR })
      page.drawLine({ start: { x: G + 40, y: 784 }, end: { x: D, y: 784 }, thickness: 0.5, color: TRAIT })
      y = 760
      enTeteColonnes(page, y)
      y -= HAUTEUR_ENTETE
    }

    const hLigne = 20
    page.drawRectangle({
      x: G, y: y - hLigne, width: largeurTableau, height: hLigne,
      borderColor: TRAIT, borderWidth: 0.5,
    })
    ecrire(page, couper(l.nom, gras, 8.5, xDerniere - xNom - 10), { x: xNom, y: y - 13.5, size: 8.5, font: gras, color: ENCRE })
    ecrire(page, l.dernierMouvement ?? "—", { x: xDerniere, y: y - 13.5, size: 8, font: normal, color: GRIS })
    droite(page, argent(l.ouverture), xOuverture, y - 13.5, normal, 8.5, GRIS)
    droite(page, l.depots ? argent(l.depots) : "—", xDepots, y - 13.5, normal, 8.5, ENCRE)
    droite(page, l.retraits ? argent(l.retraits) : "—", xRetraits, y - 13.5, normal, 8.5, ENCRE)
    droite(page, argent(l.cloture), xSolde, y - 13.5, gras, 9, MARINE)
    y -= hLigne
  }

  // 4. Ligne de Totaux Consolidés pleine en MARINE
  if (y < BAS_PAGE + 35) {
    page = doc.addPage([LARGEUR, HAUTEUR])
    pages.push(page)
    y = 760
  }

  const hTotaux = 22
  page.drawRectangle({ x: G, y: y - hTotaux, width: largeurTableau, height: hTotaux, color: MARINE })
  ecrire(page, m.totauxRegistre, { x: xNom, y: y - 14.5, size: 8.5, font: gras, color: BLANC })
  droite(page, argent(r.totaux.ouverture), xOuverture, y - 14.5, gras, 8.5, BLANC)
  droite(page, argent(r.totaux.depots), xDepots, y - 14.5, gras, 8.5, BLANC)
  droite(page, argent(r.totaux.retraits), xRetraits, y - 14.5, gras, 8.5, BLANC)
  droite(page, argent(r.totaux.cloture), xSolde, y - 14.5, gras, 9.5, BLANC)
  y -= hTotaux + 20

  // 5. Mention de responsabilité professionnelle
  ecrire(page, m.responsabiliteRegistre, { x: G, y: y, size: 7.5, font: normal, color: GRIS })
  ecrire(page, m.responsabiliteRegistre2, { x: G, y: y - 10, size: 7.5, font: normal, color: GRIS })

  // 6. Pied de page officiel plein sur toutes les pages
  pages.forEach((p, idx) => {
    piedOfficiel(p, `REGISTRE-${r.periode}`, c.nom, idx + 1, pages.length, normal, gras)
  })

  return doc.save()
}

/**
 * Interface & Génération de l'ÉTAT DE RAPPROCHEMENT BANCAIRE (Fidéicommis).
 */
export interface RapprochementPdf {
  periodeFin: string
  soldeBancaire: number
  soldeRegistre: number
  ecarts: { libelle: string; montant: number }[]
  parClient: { nom: string; solde: number }[]
  clos: boolean
  closLe: string | null
  closPar: string | null
  notes: string | null
  langue?: LanguePdf
}

export async function rapprochementPdf(r: RapprochementPdf, c: CabinetPdf): Promise<Uint8Array> {
  const langue: LanguePdf = r.langue ?? "fr"
  const m = MOTS[langue]
  const argent = argentDe(langue)

  const doc = await PDFDocument.create()
  const page = doc.addPage([LARGEUR, HAUTEUR])
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const gras = await doc.embedFont(StandardFonts.HelveticaBold)

  // 1. En-tête officiel
  const reperes = [
    { label: m.periodeArretee, valeur: r.periodeFin },
    { label: m.compteFiducie, valeur: c.nom || "—" },
    { label: "STATUT CONFORMITÉ", valeur: r.clos ? "ARRÊTÉ & CONFORME" : "BROUILLON EN COURS" },
  ]

  let y = await enTeteOfficiel(
    doc,
    page,
    c,
    normal,
    gras,
    { surTitre: m.rapprochement, sousTitre: m.rapprochementSousTitre },
    m.permisAbrege,
    reperes
  )

  const largeurTableau = D - G

  // 2. Encadré Tri-colonne : Relevé vs Registre vs Écart
  const explique = r.ecarts.reduce((t, e) => t + e.montant, 0)
  const residuel = Math.round((r.soldeBancaire + explique - r.soldeRegistre) * 100) / 100

  const hSynthese = 46
  page.drawRectangle({
    x: G, y: y - hSynthese, width: largeurTableau, height: hSynthese, color: VOILE,
    borderColor: TRAIT, borderWidth: 0.5,
  })
  page.drawRectangle({
    x: G, y: y - hSynthese, width: 3, height: hSynthese, color: residuel === 0 ? OR : MARINE,
  })

  const col1 = G + 15
  const col2 = G + 185
  const col3 = G + 355

  ecrire(page, m.soldeReleve, { x: col1, y: y - 16, size: 7.5, font: gras, color: GRIS })
  ecrire(page, argent(r.soldeBancaire), { x: col1, y: y - 34, size: 12, font: gras, color: ENCRE })

  ecrire(page, m.soldeRegistre, { x: col2, y: y - 16, size: 7.5, font: gras, color: GRIS })
  ecrire(page, argent(r.soldeRegistre), { x: col2, y: y - 34, size: 12, font: gras, color: MARINE })

  ecrire(page, m.ecartResiduel, { x: col3, y: y - 16, size: 7.5, font: gras, color: GRIS })
  ecrire(page, argent(residuel), {
    x: col3, y: y - 34, size: 12, font: gras,
    color: residuel === 0 ? MARINE : ENCRE,
  })

  y -= hSynthese + 18

  // 3. Éléments de rapprochement / Ajustements
  page.drawRectangle({ x: G, y: y - 18, width: largeurTableau, height: 18, color: MARINE })
  ecrire(page, m.elementsRapprochement, { x: G + 10, y: y - 12.5, size: 7.5, font: gras, color: BLANC })
  y -= 18

  if (r.ecarts.length === 0) {
    const hLigne = 20
    page.drawRectangle({
      x: G, y: y - hLigne, width: largeurTableau, height: hLigne,
      borderColor: TRAIT, borderWidth: 0.5,
    })
    ecrire(page, m.aucunEcart, { x: G + 10, y: y - 13.5, size: 8, font: normal, color: GRIS })
    y -= hLigne
  } else {
    for (const e of r.ecarts) {
      const hLigne = 18
      page.drawRectangle({
        x: G, y: y - hLigne, width: largeurTableau, height: hLigne,
        borderColor: TRAIT, borderWidth: 0.5,
      })
      ecrire(page, couper(e.libelle, normal, 8.5, 340), { x: G + 10, y: y - 12.5, size: 8.5, font: normal, color: ENCRE })
      droite(page, `${e.montant > 0 ? "+" : "−"}${argent(Math.abs(e.montant))}`, D - 10, y - 12.5, normal, 8.5, ENCRE)
      y -= hLigne
    }
  }

  y -= 14

  // 4. Ventilation par client
  page.drawRectangle({ x: G, y: y - 18, width: largeurTableau, height: 18, color: MARINE })
  ecrire(page, m.ventilationClients, { x: G + 10, y: y - 12.5, size: 7.5, font: gras, color: BLANC })
  droite(page, m.solde, D - 10, y - 12.5, gras, 7.5, BLANC)
  y -= 18

  const clientsAffiches = r.parClient.slice(0, 10)
  for (const cl of clientsAffiches) {
    const hLigne = 18
    page.drawRectangle({
      x: G, y: y - hLigne, width: largeurTableau, height: hLigne,
      borderColor: TRAIT, borderWidth: 0.5,
    })
    ecrire(page, couper(cl.nom, normal, 8.5, 340), { x: G + 10, y: y - 12.5, size: 8.5, font: normal, color: ENCRE })
    droite(page, argent(cl.solde), D - 10, y - 12.5, gras, 8.5, MARINE)
    y -= hLigne
  }

  // Ligne de total ventilation
  const totalVentile = r.parClient.reduce((t, x) => t + x.solde, 0)
  page.drawRectangle({ x: G, y: y - 20, width: largeurTableau, height: 20, color: VOILE, borderColor: TRAIT, borderWidth: 0.5 })
  ecrire(page, m.totalVentilation, { x: G + 10, y: y - 13.5, size: 8, font: gras, color: ENCRE })
  droite(page, argent(totalVentile), D - 10, y - 13.5, gras, 9, MARINE)
  y -= 34

  // 5. Bloc d'attestation CICC & Signature
  page.drawRectangle({
    x: G, y: y - 48, width: largeurTableau, height: 48, color: VOILE,
    borderColor: TRAIT, borderWidth: 0.5,
  })
  page.drawRectangle({
    x: G, y: y - 48, width: 2.5, height: 48, color: OR,
  })
  ecrire(page, m.attestation, { x: G + 10, y: y - 14, size: 7.5, font: normal, color: ENCRE })
  ecrire(page, m.attestation2, { x: G + 10, y: y - 24, size: 7.5, font: normal, color: ENCRE })
  ecrire(page, `${m.arreteLe} ${r.closLe || r.periodeFin}  ·  ${m.par} ${r.closPar || c.nom}`, {
    x: G + 10, y: y - 38, size: 7.5, font: gras, color: MARINE,
  })
  droite(page, m.signatureConsultant, D - 10, y - 38, normal, 7.5, GRIS)

  // 6. Pied de page officiel plein
  piedOfficiel(page, `RAPPROCHEMENT-${r.periodeFin}`, c.nom, 1, 1, normal, gras)

  return doc.save()
}

/**
 * La PIÈCE D'UN MOUVEMENT en fidéicommis.
 *
 * Le registre mensuel résume un mois par client ; il ne dit pas, d'un dépôt
 * ou d'un retrait précis, qui l'a saisi, pour quelle facture, et ce qui
 * restait au client avant et après. C'est cette pièce qu'on classe au dossier,
 * qu'on remet au client qui la demande, ou qu'on produit à une inspection.
 */
export interface MouvementPdf {
  numero: string
  date: string
  type: string
  montant: number
  /** Positif pour une entrée, négatif pour une sortie. */
  montantSigne: number
  clientNom: string
  dossierReference: string
  factureNumero: string
  note: string
  saisiPar: string
  saisiLe: string
  soldeAvant: number
  soldeApres: number
  langue?: LanguePdf
}

export async function mouvementFideicommisPdf(r: MouvementPdf, c: CabinetPdf): Promise<Uint8Array> {
  const langue: LanguePdf = r.langue ?? "fr"
  const m = MOTS[langue]
  const argent = argentDe(langue)

  const doc = await PDFDocument.create()
  const page = doc.addPage([LARGEUR, HAUTEUR])
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const gras = await doc.embedFont(StandardFonts.HelveticaBold)

  // 1. En-tête officiel, comme le registre
  let y = await enTeteOfficiel(
    doc,
    page,
    c,
    normal,
    gras,
    { surTitre: m.pieceMouvement, sousTitre: m.registreSousTitre },
    m.permisAbrege,
    [
      { label: m.numeroPiece, valeur: r.numero },
      { label: m.dateMouvement, valeur: r.date },
      { label: m.clientRepere, valeur: r.clientNom || "—" },
      { label: m.dossier, valeur: r.dossierReference || "—" },
    ]
  )

  // 2. Le détail, en lignes libellé / valeur
  const largeurTableau = D - G
  const HAUTEUR_ENTETE = 22
  page.drawRectangle({ x: G, y: y - HAUTEUR_ENTETE, width: largeurTableau, height: HAUTEUR_ENTETE, color: MARINE })
  ecrire(page, m.detailMouvement, { x: G + 10, y: y - 14.5, size: 8, font: gras, color: BLANC })
  y -= HAUTEUR_ENTETE

  const signe = r.montantSigne < 0 ? "-" : "+"
  const details: [string, string][] = [
    [m.typeMouvement, m.typesMouvement[r.type] ?? r.type],
    [m.montantMouvement, `${signe} ${argent(r.montant)}`],
    [m.factureMouvement, r.factureNumero || "—"],
    [m.noteMouvement, r.note || "—"],
    [m.saisiPar, r.saisiPar || "—"],
    [m.saisiLe, r.saisiLe || "—"],
  ]
  const hLigne = 22
  const xValeur = G + 190
  for (const [libelle, valeur] of details) {
    page.drawRectangle({ x: G, y: y - hLigne, width: largeurTableau, height: hLigne, borderColor: TRAIT, borderWidth: 0.5 })
    ecrire(page, libelle, { x: G + 10, y: y - 14.5, size: 9, font: normal, color: GRIS })
    ecrire(page, couper(valeur, gras, 9, D - xValeur - 10), { x: xValeur, y: y - 14.5, size: 9, font: gras, color: ENCRE })
    y -= hLigne
  }
  y -= 20

  // 3. Le solde du client, avant puis après
  const xLibelle = 430
  const xMontant = D - 10
  droite(page, m.soldeAvant, xLibelle, y, normal, 9, GRIS)
  droite(page, argent(r.soldeAvant), xMontant, y, normal, 9, ENCRE)
  y -= 15
  droite(page, m.montantMouvement, xLibelle, y, normal, 9, GRIS)
  droite(page, `${signe}${argent(r.montant)}`, xMontant, y, normal, 9, r.montantSigne < 0 ? ENCRE : MARINE)
  y -= 10
  const hBandeau = 22
  page.drawRectangle({ x: 300, y: y - hBandeau, width: D - 300, height: hBandeau, color: MARINE })
  ecrire(page, m.soldeApres, { x: 310, y: y - 14.5, size: 9, font: gras, color: BLANC })
  droite(page, argent(r.soldeApres), xMontant, y - 14.5, gras, 10, BLANC)
  y -= hBandeau + 24

  // 4. Mention de l'article 13 et de la responsabilité du consultant
  page.drawRectangle({ x: G, y: y - 36, width: largeurTableau, height: 36, color: VOILE, borderColor: TRAIT, borderWidth: 0.5 })
  page.drawRectangle({ x: G, y: y - 36, width: 2.5, height: 36, color: OR })
  ecrire(page, m.fiducie1, { x: G + 10, y: y - 14, size: 8, font: normal, color: ENCRE })
  ecrire(page, m.fiducie2, { x: G + 10, y: y - 26, size: 8, font: normal, color: ENCRE })
  y -= 50
  ecrire(page, m.responsabiliteRegistre, { x: G, y, size: 7.5, font: normal, color: GRIS })
  ecrire(page, m.responsabiliteRegistre2, { x: G, y: y - 10, size: 7.5, font: normal, color: GRIS })

  piedOfficiel(page, r.numero, c.nom, 1, 1, normal, gras)
  return doc.save()
}

/**
 * Le JOURNAL DES MOUVEMENTS du compte en fidéicommis, imprimable.
 *
 * La liste de l'écran, sur papier : chaque mouvement, du plus ancien au plus
 * récent, avec le solde du compte après chacun. Le dernier solde doit
 * correspondre au relevé bancaire — c'est la première chose qu'on vérifie.
 */
export interface JournalMouvementsPdf {
  /** La date d'établissement, déjà mise en forme. */
  etatAu: string
  lignes: {
    date: string
    clientNom: string
    type: string
    objet: string
    montantSigne: number
    soldeCompte: number
  }[]
  entrees: number
  sorties: number
  solde: number
  langue?: LanguePdf
}

export async function journalMouvementsPdf(r: JournalMouvementsPdf, c: CabinetPdf): Promise<Uint8Array> {
  const langue: LanguePdf = r.langue ?? "fr"
  const m = MOTS[langue]
  const argent = argentDe(langue)

  const doc = await PDFDocument.create()
  const normal = await doc.embedFont(StandardFonts.Helvetica)
  const gras = await doc.embedFont(StandardFonts.HelveticaBold)
  const pages: PDFPage[] = []
  let page = doc.addPage([LARGEUR, HAUTEUR])
  pages.push(page)

  const largeurTableau = D - G
  const xDate = G + 8
  const xClient = G + 62
  const xType = G + 152
  const xObjet = G + 240
  const xMontant = D - 75
  const xSolde = D - 8
  const LARGEUR_CHIFFRE = 62

  let y = await enTeteOfficiel(
    doc,
    page,
    c,
    normal,
    gras,
    { surTitre: m.journalMouvements, sousTitre: m.registreSousTitre },
    m.permisAbrege,
    [
      { label: m.etatAu, valeur: r.etatAu },
      { label: m.compteFiducie, valeur: c.nom || "—" },
      { label: m.nombreMouvements, valeur: String(r.lignes.length) },
    ]
  )

  const HAUTEUR_ENTETE = 26
  const enTeteColonnes = (p: PDFPage, yy: number) => {
    p.drawRectangle({ x: G, y: yy - HAUTEUR_ENTETE, width: largeurTableau, height: HAUTEUR_ENTETE, color: MARINE })
    intitule(p, m.colDate, xDate, yy, gras, 7.5, xClient - xDate - 6, "gauche")
    intitule(p, m.colClient, xClient, yy, gras, 7.5, xType - xClient - 6, "gauche")
    intitule(p, m.colMouvement, xType, yy, gras, 7.5, xObjet - xType - 6, "gauche")
    intitule(p, m.colObjet, xObjet, yy, gras, 7.5, xMontant - LARGEUR_CHIFFRE - xObjet, "gauche")
    intitule(p, m.colMontantJ, xMontant, yy, gras, 7.5, LARGEUR_CHIFFRE, "droite")
    intitule(p, m.colSoldeCompte, xSolde, yy, gras, 7.5, LARGEUR_CHIFFRE, "droite")
  }

  enTeteColonnes(page, y)
  y -= HAUTEUR_ENTETE

  const BAS_PAGE = 80
  if (r.lignes.length === 0) {
    y -= 15
    ecrire(page, m.aucunMouvement, { x: G + 10, y, size: 9, font: normal, color: GRIS })
    y -= 20
  }

  const largeurObjet = xMontant - LARGEUR_CHIFFRE - xObjet
  for (const l of r.lignes) {
    // L'objet passe sur deux lignes plutôt que d'être coupé : « Dépôt
    // automatique à l'enregistrement du paiement » doit se lire en entier.
    const lignesObjet = envelopper(l.objet || "—", normal, 7.5, largeurObjet).slice(0, 2)
    const hLigne = lignesObjet.length > 1 ? 26 : 20
    if (y - hLigne < BAS_PAGE + 40) {
      page = doc.addPage([LARGEUR, HAUTEUR])
      pages.push(page)
      ecrire(page, `${c.nom}  ·  ${m.journalMouvements} (${r.etatAu})`, { x: G, y: 792, size: 8, font: normal, color: GRIS })
      page.drawLine({ start: { x: G, y: 784 }, end: { x: G + 40, y: 784 }, thickness: 1.6, color: OR })
      page.drawLine({ start: { x: G + 40, y: 784 }, end: { x: D, y: 784 }, thickness: 0.5, color: TRAIT })
      y = 760
      enTeteColonnes(page, y)
      y -= HAUTEUR_ENTETE
    }
    page.drawRectangle({ x: G, y: y - hLigne, width: largeurTableau, height: hLigne, borderColor: TRAIT, borderWidth: 0.5 })
    const yTexte = y - hLigne / 2 - 3.5
    ecrire(page, l.date, { x: xDate, y: yTexte, size: 8, font: normal, color: GRIS })
    ecrire(page, couper(l.clientNom, gras, 8, xType - xClient - 6), { x: xClient, y: yTexte, size: 8, font: gras, color: ENCRE })
    ecrire(page, couper(m.typesCourts[l.type] ?? l.type, normal, 8, xObjet - xType - 6), { x: xType, y: yTexte, size: 8, font: normal, color: GRIS })
    lignesObjet.forEach((t, i) => ecrire(page, t, { x: xObjet, y: lignesObjet.length > 1 ? y - 10.5 - i * 9 : yTexte, size: 7.5, font: normal, color: GRIS }))
    droite(page, `${l.montantSigne < 0 ? "-" : "+"}${argent(Math.abs(l.montantSigne))}`, xMontant, yTexte, gras, 8.5, l.montantSigne < 0 ? ENCRE : MARINE)
    droite(page, argent(l.soldeCompte), xSolde, yTexte, normal, 8.5, ENCRE)
    y -= hLigne
  }

  // Les totaux : ce qui est entré, ce qui est sorti, ce qui reste.
  if (y < BAS_PAGE + 90) {
    page = doc.addPage([LARGEUR, HAUTEUR])
    pages.push(page)
    y = 760
  }
  y -= 18
  const xLibelle = 430
  droite(page, m.totalEntrees, xLibelle, y, normal, 9, GRIS)
  droite(page, `+${argent(r.entrees)}`, xSolde, y, normal, 9, ENCRE)
  y -= 15
  droite(page, m.totalSorties, xLibelle, y, normal, 9, GRIS)
  droite(page, `-${argent(r.sorties)}`, xSolde, y, normal, 9, ENCRE)
  y -= 10
  const hBandeau = 22
  page.drawRectangle({ x: 300, y: y - hBandeau, width: D - 300, height: hBandeau, color: MARINE })
  ecrire(page, m.soldeFinal, { x: 310, y: y - 14.5, size: 9, font: gras, color: BLANC })
  droite(page, argent(r.solde), xSolde, y - 14.5, gras, 10, BLANC)
  y -= hBandeau + 24

  ecrire(page, m.responsabiliteRegistre, { x: G, y, size: 7.5, font: normal, color: GRIS })
  ecrire(page, m.responsabiliteRegistre2, { x: G, y: y - 10, size: 7.5, font: normal, color: GRIS })

  pages.forEach((p, i) => piedOfficiel(p, m.journalMouvements, c.nom, i + 1, pages.length, normal, gras))
  return doc.save()
}
