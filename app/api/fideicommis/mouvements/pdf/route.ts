import { NextResponse } from "next/server"
import { getCurrentFirm, getCurrentMember, getSessionSupabase } from "@/lib/supabase/session"
import { langueDuDocument } from "@/lib/invoices/document"
import { journalChronologique } from "@/lib/invoices/mouvement-fideicommis"

/**
 * Le registre des mouvements en fidéicommis, imprimable.
 *
 * Même lecture que l'écran — firm_trust_ledger_view(), sous la session et sa
 * RLS —, remise dans l'ordre chronologique avec le solde du compte après
 * chaque mouvement.
 */
export async function GET(requete: Request) {
  const membre = await getCurrentMember()
  if (!membre) return new NextResponse("Session expirée.", { status: 401 })

  const sb = await getSessionSupabase()
  const langue = langueDuDocument(new URL(requete.url).searchParams.get("lang"))

  const [{ data, error }, cabinet] = await Promise.all([
    sb.rpc("firm_trust_ledger_view", { f_id: membre.firmId }),
    getCurrentFirm(),
  ])
  if (error) return new NextResponse("Lecture du registre impossible.", { status: 500 })

  const journal = journalChronologique(
    ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      client_id: String(r.client_id),
      signed_amount: Number(r.signed_amount ?? 0),
      occurred_on: String(r.occurred_on ?? ""),
      created_at: String(r.created_at ?? ""),
      clientNom: String(r.client_name ?? ""),
      type: String(r.entry_type ?? ""),
      // Même repli que la colonne « Objet » de l'écran.
      objet: String(r.memo || r.invoice_number || r.matter_reference || ""),
    }))
  )

  const etatAu = new Date().toLocaleDateString(langue === "en" ? "en-CA" : "fr-CA", {
    day: "numeric", month: "long", year: "numeric", timeZone: "America/Toronto",
  })

  const { journalMouvementsPdf } = await import("@/lib/invoices/pdf")
  const octets = await journalMouvementsPdf(
    {
      etatAu,
      lignes: journal.lignes.map((l) => ({
        date: l.occurred_on,
        clientNom: l.clientNom,
        type: l.type,
        objet: l.objet,
        montantSigne: l.signed_amount,
        soldeCompte: l.soldeCompte,
      })),
      entrees: journal.entrees,
      sorties: journal.sorties,
      solde: journal.solde,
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
      "Content-Disposition": `inline; filename="registre-des-mouvements.pdf"`,
      "Cache-Control": "private, no-store",
    },
  })
}
