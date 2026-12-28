/**
 * Retrouver un client du cabinet à partir de quelques lettres.
 *
 * Module pur, sans React : le sélecteur l'emploie à chaque frappe, et une
 * épreuve peut l'appeler directement.
 */

import type { ClientRecord } from "./types"

export interface ClientChoisissable {
  /** L'identifiant applicatif — `legacy_id` hérité ou uuid. */
  id: string
  nom: string
  courriel?: string
  numero?: string
}

/** Ce que le sélecteur a besoin de savoir d'une fiche — rien de plus ne part au navigateur. */
export function versClientChoisissable(c: ClientRecord): ClientChoisissable {
  return { id: c.id, nom: c.name, courriel: c.email || undefined, numero: c.fileNumber || undefined }
}

// « Héloïse » doit se trouver en tapant « heloise » : on cherche un client
// comme on le prononce, pas comme on se souvient de ses accents.
const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "")

/** Les clients dont le nom, le courriel ou le numéro contient la recherche. */
export function filtrerClients(
  clients: ClientChoisissable[],
  recherche: string,
  limite = 8
): ClientChoisissable[] {
  const q = sansAccents(recherche.trim().toLowerCase())
  const retenus = q
    ? clients.filter((c) =>
        [c.nom, c.courriel ?? "", c.numero ?? ""].some((v) => sansAccents(v.toLowerCase()).includes(q))
      )
    : clients
  return retenus.slice(0, limite)
}
