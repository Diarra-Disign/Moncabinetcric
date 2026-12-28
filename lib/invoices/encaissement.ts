/**
 * Encaisser une ou plusieurs factures d'un client, en tout ou en partie.
 *
 * L'onglet Paiements du dossier enregistrait un paiement à la fois, saisi à la
 * main, et ne voyait que les factures DE CE DOSSIER. Or un client paie aussi
 * une consultation facturée avant le dossier, et un mandat se règle souvent
 * par tranches — première, deuxième, troisième.
 *
 * Module pur : l'action lit et écrit, la décision est prise ici.
 */

/** Une facture émise du client, telle que l'onglet Paiements la propose. */
export interface FactureAEncaisser {
  id: string
  numero: string
  description: string | null
  dossierReference: string | null
  montant: number
  regle: number
  solde: number
  statut: string
  date: string
}

/** Les statuts d'une facture qui attend encore de l'argent. */
const STATUTS_ENCAISSABLES = ["issued", "partial", "overdue"]

/**
 * Les factures qu'on peut encaisser : émises et pas entièrement réglées.
 *
 * Un brouillon n'est pas proposé : il n'a pas été envoyé, le client ne le doit
 * pas encore. Une facture annulée ou soldée non plus.
 */
export function facturesEncaissables(factures: FactureAEncaisser[]): FactureAEncaisser[] {
  return factures
    .filter((f) => STATUTS_ENCAISSABLES.includes(f.statut) && f.solde > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
}

export interface DemandeEncaissement {
  invoiceId: string
  /** « total » solde la facture ; « partiel » enregistre une tranche. */
  mode: "total" | "partiel"
  /** Le montant reçu, exigé pour une tranche. */
  montant?: number
}

export interface PaiementPrevu {
  invoiceId: string
  montant: number
  partiel: boolean
}

const auCent = (n: number) => Math.round(n * 100) / 100

export function planEncaissement(
  factures: FactureAEncaisser[],
  demandes: DemandeEncaissement[]
): { ok: true; paiements: PaiementPrevu[] } | { ok: false; message: string } {
  if (demandes.length === 0) return { ok: false, message: "Cochez au moins une facture." }

  const encaissables = new Map(facturesEncaissables(factures).map((f) => [f.id, f]))
  const vues = new Set<string>()
  const paiements: PaiementPrevu[] = []

  for (const d of demandes) {
    const f = encaissables.get(d.invoiceId)
    // Une facture absente de la liste est soldée, annulée, en brouillon — ou
    // d'un autre client. Dans tous les cas, elle n'a rien à recevoir ici.
    if (!f) return { ok: false, message: "Une des factures cochées n'attend plus de paiement." }
    if (vues.has(f.id)) return { ok: false, message: `La facture ${f.numero} est cochée deux fois.` }
    vues.add(f.id)

    if (d.mode === "total") {
      paiements.push({ invoiceId: f.id, montant: auCent(f.solde), partiel: false })
      continue
    }

    const montant = auCent(Number(d.montant))
    if (!Number.isFinite(montant) || montant <= 0) {
      return { ok: false, message: `Indiquez le montant reçu pour la facture ${f.numero}.` }
    }
    // Recevoir plus que le solde n'est pas une tranche : c'est une erreur de
    // saisie, ou un trop-perçu qui doit passer par le fidéicommis, pas par ici.
    if (montant > auCent(f.solde)) {
      return { ok: false, message: `Le montant dépasse le solde de la facture ${f.numero}.` }
    }
    paiements.push({ invoiceId: f.id, montant, partiel: montant < auCent(f.solde) })
  }

  return { ok: true, paiements }
}
