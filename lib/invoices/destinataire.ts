/**
 * À qui s'adresse une nouvelle facture.
 *
 * Une facture naissait toujours d'un dossier : l'onglet Facturation renvoyait
 * dans un dossier pour en créer une. Or un cabinet facture aussi ce qui
 * précède le dossier — une consultation d'évaluation, l'analyse d'un refus.
 * Le client suffit donc ; le dossier, quand il y en a un, précise la facture.
 *
 * Module pur : les lectures sont faites par l'action, la décision est prise
 * ici, où une épreuve peut la vérifier sans base.
 */

export interface ClientLu {
  id: string
  name: string
}

export interface DossierLu {
  id: string
  client_id: string | null
  client_name: string
}

export type Destinataire =
  | { ok: true; clientId: string; clientNom: string; dossierId: string | null }
  | { ok: false; message: string }

export function destinataireDeFacture(entree: {
  client: ClientLu | null
  dossier: DossierLu | null
  /** Vrai quand l'écran a demandé un client : son absence est alors une erreur. */
  clientDemande: boolean
  /** Vrai quand l'écran a demandé un dossier : son absence est alors une erreur. */
  dossierDemande: boolean
}): Destinataire {
  const { client, dossier, clientDemande, dossierDemande } = entree

  if (clientDemande && !client) return { ok: false, message: "Client introuvable." }
  if (dossierDemande && !dossier) return { ok: false, message: "Dossier introuvable." }

  if (dossier) {
    if (!dossier.client_id) {
      // Une facture sans client n'a pas de destinataire : mieux vaut le dire
      // ici que de laisser la clé étrangère refuser en langage technique.
      return { ok: false, message: "Rattachez ce dossier à un client avant de facturer." }
    }
    // Le dossier choisi doit être celui du client choisi. Sans ce contrôle, la
    // facture porterait le nom de l'un et s'imputerait au dossier de l'autre.
    if (client && dossier.client_id !== client.id) {
      return { ok: false, message: "Ce dossier n'appartient pas à ce client." }
    }
    return { ok: true, clientId: dossier.client_id, clientNom: client?.name ?? dossier.client_name, dossierId: dossier.id }
  }

  if (client) return { ok: true, clientId: client.id, clientNom: client.name, dossierId: null }

  return { ok: false, message: "Choisissez le client à facturer." }
}

/**
 * Peut-on rattacher, après coup, une facture à un dossier ?
 *
 * Seulement un BROUILLON : une facture émise est figée (la base le garantit
 * aussi), et changer son dossier changerait le document que le client a reçu.
 * Seulement à un dossier DU MÊME client : sinon la facture porterait le nom de
 * l'un et s'imputerait au dossier de l'autre.
 */
export function rattachementPossible(entree: {
  facture: { status: string; client_id: string | null } | null
  dossier: { id: string; client_id: string | null } | null
}): { ok: true } | { ok: false; message: string } {
  const { facture, dossier } = entree
  if (!facture) return { ok: false, message: "Facture introuvable." }
  if (!dossier) return { ok: false, message: "Dossier introuvable." }
  if (facture.status !== "draft") {
    return { ok: false, message: "Seul un brouillon peut être rattaché à un dossier." }
  }
  if (!facture.client_id || dossier.client_id !== facture.client_id) {
    return { ok: false, message: "Ce dossier n'appartient pas au client de la facture." }
  }
  return { ok: true }
}
