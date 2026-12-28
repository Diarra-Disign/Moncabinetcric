import { NextResponse } from "next/server"
import { getCurrentFirm, getCurrentMember, getSessionSupabase } from "@/lib/supabase/session"
import { langueDuDocument } from "@/lib/invoices/document"
import { soldeAutourDuMouvement, type LigneRegistre } from "@/lib/invoices/mouvement-fideicommis"

/**
 * La pièce imprimable d'UN mouvement en fidéicommis.
 *
 * Aucun contrôle d'accès écrit ici, et c'est délibéré, comme pour les autres
 * pièces : la lecture passe par le client de SESSION, donc par la RLS et par
 * la garde de firm_trust_ledger_view(). Un mouvement d'un autre cabinet ne
 * revient pas, et la route répond 404.
 */
export async function GET(requete: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const membre = await getCurrentMember()
  if (!membre) return new NextResponse("Session expirée.", { status: 401 })

  const sb = await getSessionSupabase()
  const langue = langueDuDocument(new URL(requete.url).searchParams.get("lang"))

  const { data: ligne } = await sb.rpc("firm_trust_ledger_view", { f_id: membre.firmId }).eq("id", id).maybeSingle()
  if (!ligne) return new NextResponse("Mouvement introuvable.", { status: 404 })
  const mvt = ligne as Record<string, unknown>

  // Les mouvements du MÊME client, pour son solde avant et après.
  const [{ data: duClient }, cabinet] = await Promise.all([
    sb.rpc("firm_trust_ledger_view", { f_id: membre.firmId }).eq("client_id", String(mvt.client_id)),
    getCurrentFirm(),
  ])
  const soldes = soldeAutourDuMouvement(
    ((duClient ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      client_id: String(r.client_id),
      signed_amount: Number(r.signed_amount ?? 0),
      occurred_on: String(r.occurred_on ?? ""),
      created_at: String(r.created_at ?? ""),
    })) as LigneRegistre[],
    id
  ) ?? { soldeAvant: 0, soldeApres: Number(mvt.signed_amount ?? 0) }

  const lieu = langue === "en" ? "en-CA" : "fr-CA"
  const jour = (v: unknown) =>
    v ? new Date(`${String(v).slice(0, 10)}T12:00:00Z`).toLocaleDateString(lieu, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : ""
  const numero = `MVT-${id.slice(0, 8).toUpperCase()}`

  const { mouvementFideicommisPdf } = await import("@/lib/invoices/pdf")
  const octets = await mouvementFideicommisPdf(
    {
      numero,
      date: jour(mvt.occurred_on),
      type: String(mvt.entry_type ?? ""),
      montant: Number(mvt.amount ?? 0),
      montantSigne: Number(mvt.signed_amount ?? 0),
      clientNom: String(mvt.client_name ?? ""),
      dossierReference: mvt.matter_reference ? String(mvt.matter_reference) : "",
      factureNumero: mvt.invoice_number ? String(mvt.invoice_number) : "",
      note: mvt.memo ? String(mvt.memo) : "",
      saisiPar: mvt.recorded_by_name ? String(mvt.recorded_by_name) : "",
      saisiLe: jour(mvt.created_at),
      soldeAvant: soldes.soldeAvant,
      soldeApres: soldes.soldeApres,
      langue,
    },
    {
      nom: cabinet.name ?? "",
      adresse: [cabinet.address, cabinet.city, cabinet.province, cabinet.postalCode].filter(Boolean).join(", "),
      telephone: cabinet.phone ?? "",
      courriel: cabinet.email ?? "",
      numeroPermis: cabinet.rcicNumber ?? "",
      numeroTps: cabinet.taxGstNumber ?? "",
      numeroTvq: "",
      conditionsPaiement: "",
      logoUrl: cabinet.logoUrl ?? "",
    }
  )

  return new NextResponse(Buffer.from(octets), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${numero}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  })
}
