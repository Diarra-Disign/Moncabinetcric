/**
 * Le solde du client autour d'UN mouvement en fidéicommis.
 *
 * La pièce imprimée d'un mouvement dit ce qui est entré ou sorti, et surtout
 * ce qui restait au client avant et après. Ce solde se recompte ici à partir
 * des mouvements du client, dans l'ordre où ils ont eu lieu — date du
 * mouvement, puis heure de saisie pour départager deux mouvements du même
 * jour.
 *
 * Module pur : la route lit, le calcul est vérifiable sans base.
 */

export interface LigneRegistre {
  id: string
  client_id: string
  signed_amount: number
  occurred_on: string
  created_at: string
}

const auCent = (n: number) => Math.round(n * 100) / 100

const ordre = (l: LigneRegistre) => `${l.occurred_on}|${l.created_at}|${l.id}`

/**
 * Le journal imprimable : les mouvements du plus ancien au plus récent, avec
 * le solde du compte en fidéicommis après chacun, et les totaux.
 *
 * L'écran montre les plus récents d'abord, c'est ce qu'on consulte. Un
 * journal se lit dans l'autre sens : c'est ainsi que le solde courant a un
 * sens, et que le dernier chiffre est celui du relevé bancaire.
 */
export function journalChronologique<T extends LigneRegistre>(lignes: T[]): {
  lignes: (T & { soldeCompte: number })[]
  entrees: number
  sorties: number
  solde: number
} {
  let solde = 0
  let entrees = 0
  let sorties = 0
  const triees = [...lignes].sort((a, b) => ordre(a).localeCompare(ordre(b)))
  const avecSolde = triees.map((l) => {
    const montant = Number(l.signed_amount)
    solde += montant
    if (montant >= 0) entrees += montant
    else sorties -= montant
    return { ...l, soldeCompte: auCent(solde) }
  })
  return { lignes: avecSolde, entrees: auCent(entrees), sorties: auCent(sorties), solde: auCent(solde) }
}

export function soldeAutourDuMouvement(
  lignes: LigneRegistre[],
  id: string
): { soldeAvant: number; soldeApres: number } | null {
  const cible = lignes.find((l) => l.id === id)
  if (!cible) return null

  const avant = lignes
    .filter((l) => l.client_id === cible.client_id && ordre(l) < ordre(cible))
    .reduce((s, l) => s + Number(l.signed_amount), 0)

  return { soldeAvant: auCent(avant), soldeApres: auCent(avant + Number(cible.signed_amount)) }
}
