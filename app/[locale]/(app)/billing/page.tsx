import { BillingClient } from "./billing-client"
import { getClients, getFacturesDuCabinet, getMatters } from "@/lib/data"
import { versClientChoisissable } from "@/lib/data/recherche-client"

/**
 * L'écran Facturation du menu : la vue d'ensemble du cabinet.
 *
 * Il ne lit plus getInvoices() mais firm_invoices_view, seule à porter le
 * statut CALCULÉ et le montant réglé — la colonne status reste « issued » sur
 * une facture entièrement payée, si bien que cet écran et la fiche dossier
 * annonçaient deux états différents pour la même facture.
 *
 * Les clients sont TOUS chargés, et non déduits des dossiers : un client sans
 * dossier se facture aussi. Les dossiers servent à rattacher, facultativement,
 * la facture à l'un de ceux du client choisi.
 */
export default async function BillingPage() {
  const [factures, dossiers, clients] = await Promise.all([getFacturesDuCabinet(), getMatters(), getClients()])

  return (
    <BillingClient
      factures={factures}
      clients={clients.map(versClientChoisissable)}
      dossiers={dossiers.map((m) => ({
        reference: m.id,
        clientId: m.clientId,
        clientUuid: m.clientUuid,
        clientNom: m.clientName,
        programme: m.program ?? "",
      }))}
    />
  )
}
