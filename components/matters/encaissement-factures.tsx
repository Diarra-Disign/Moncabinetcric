"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { Banknote, CheckCircle2, Landmark } from "lucide-react"
import { useRouter } from "@/i18n/routing"
import { encaisserFactures } from "@/lib/data/matter-actions"
import type { DemandeEncaissement, FactureAEncaisser } from "@/lib/invoices/encaissement"
import { cn } from "@/lib/utils"

/**
 * Marquer comme payées une ou plusieurs factures émises du client.
 *
 * Chaque facture cochée se règle EN ENTIER (une consultation initiale) ou PAR
 * TRANCHE (un mandat payé en trois versements). Le reçu de chaque paiement est
 * produit aussitôt et reprend les services de sa facture.
 *
 * Le formulaire de saisie libre, plus bas dans l'onglet, reste pour ce qui ne
 * répond à aucune facture — un acompte, par exemple.
 */

const CHAMP =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"

const METHODES = ["interac", "bank_transfer", "card", "cheque", "cash", "other"] as const

interface Choix {
  mode: "total" | "partiel"
  montant: string
}

interface Props {
  factures: FactureAEncaisser[]
  /** L'uuid du client du dossier. */
  clientId: string
  /** L'uuid du dossier ouvert. */
  matterId: string
}

export function EncaissementFactures({ factures, clientId, matterId }: Props) {
  const t = useTranslations("Encaissement")
  const locale = useLocale()
  const routeur = useRouter()
  const [choix, setChoix] = React.useState<Record<string, Choix>>({})
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10))
  const [methode, setMethode] = React.useState<string>("interac")
  const [reference, setReference] = React.useState("")
  const [destination, setDestination] = React.useState("")
  const [resultat, setResultat] = React.useState<{ ok: boolean; message: string } | null>(null)
  const [enCours, demarrer] = React.useTransition()

  const argent = (v: number) =>
    new Intl.NumberFormat(locale === "en" ? "en-CA" : "fr-CA", { style: "currency", currency: "CAD" }).format(v)
  const nombre = (s: string) => Number(s.replace(",", "."))

  const cochees = factures.filter((f) => choix[f.id])
  const total = cochees.reduce((s, f) => {
    const c = choix[f.id]
    return s + (c.mode === "total" ? f.solde : nombre(c.montant) || 0)
  }, 0)
  const tranchesValides = cochees.every((f) => {
    const c = choix[f.id]
    if (c.mode === "total") return true
    const m = nombre(c.montant)
    return m > 0 && m <= f.solde
  })
  const pret = cochees.length > 0 && tranchesValides && Boolean(destination)

  const basculer = (id: string) =>
    setChoix((c) => {
      if (c[id]) return Object.fromEntries(Object.entries(c).filter(([cle]) => cle !== id))
      return { ...c, [id]: { mode: "total", montant: "" } }
    })

  const modifier = (id: string, patch: Partial<Choix>) =>
    setChoix((c) => ({ ...c, [id]: { ...c[id], ...patch } }))

  const soumettre = () => {
    if (!pret) return
    setResultat(null)
    demarrer(async () => {
      const demandes: DemandeEncaissement[] = cochees.map((f) => {
        const c = choix[f.id]
        return c.mode === "total"
          ? { invoiceId: f.id, mode: "total" }
          : { invoiceId: f.id, mode: "partiel", montant: nombre(c.montant) }
      })
      const fd = new FormData()
      fd.set("clientId", clientId)
      fd.set("matterId", matterId)
      fd.set("demandes", JSON.stringify(demandes))
      fd.set("date", date)
      fd.set("methode", methode)
      fd.set("reference", reference)
      fd.set("destination", destination)
      const r = await encaisserFactures(fd)
      setResultat(r)
      if (r.ok) {
        setChoix({})
        setReference("")
        routeur.refresh()
      }
    })
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h3 className="text-sm font-black text-foreground">{t("title")}</h3>
      <p className="mt-1 max-w-prose text-xs text-muted-foreground">{t("subtitle")}</p>

      {resultat && (
        <p
          role="status"
          className={cn(
            "mt-3 rounded-xl border p-3 text-xs font-bold",
            resultat.ok ? "border-success/30 bg-success/10 text-success-strong" : "border-error/30 bg-error/10 text-error-strong"
          )}
        >
          {resultat.message}
        </p>
      )}

      {factures.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-border p-4 text-center text-xs italic text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <>
          <ul className="mt-3 space-y-2">
            {factures.map((f) => {
              const c = choix[f.id]
              return (
                <li key={f.id} className={cn("rounded-xl border p-3", c ? "border-primary bg-primary/5" : "border-border")}>
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" checked={Boolean(c)} onChange={() => basculer(f.id)} className="mt-1" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-bold text-foreground">{f.numero}</span>
                        <span className="text-sm font-black tabular-nums text-foreground">
                          {t("balance")} {argent(f.solde)}
                        </span>
                      </span>
                      {f.description && <span className="block text-xs text-muted-foreground">{f.description}</span>}
                      <span className="block text-[11px] text-muted-foreground">
                        {f.dossierReference ?? t("noMatter")} · {f.date}
                        {f.regle > 0 && ` · ${t("alreadyPaid")} ${argent(f.regle)} / ${argent(f.montant)}`}
                      </span>
                    </span>
                  </label>

                  {c && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 pl-7">
                      {(["total", "partiel"] as const).map((mode) => (
                        <label
                          key={mode}
                          className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary/10"
                        >
                          <input
                            type="radio"
                            name={`mode-${f.id}`}
                            checked={c.mode === mode}
                            onChange={() => modifier(f.id, { mode })}
                          />
                          {mode === "total" ? t("full", { montant: argent(f.solde) }) : t("partial")}
                        </label>
                      ))}
                      {c.mode === "partiel" && (
                        <input
                          aria-label={t("amountReceived")}
                          inputMode="decimal"
                          placeholder={t("amountReceived")}
                          value={c.montant}
                          onChange={(e) => modifier(f.id, { montant: e.target.value })}
                          className={cn(CHAMP, "w-40 font-mono")}
                        />
                      )}
                      {c.mode === "partiel" && nombre(c.montant) > f.solde && (
                        <span className="text-[11px] font-bold text-error-strong">{t("overBalance")}</span>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-[11px] font-bold text-muted-foreground">
              {t("date")}
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={cn(CHAMP, "mt-1")} />
            </label>
            <label className="text-[11px] font-bold text-muted-foreground">
              {t("method")}
              <select value={methode} onChange={(e) => setMethode(e.target.value)} className={cn(CHAMP, "mt-1")}>
                {METHODES.map((m) => (
                  <option key={m} value={m}>{t(`methods.${m}`)}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-bold text-muted-foreground">
              {t("reference")}
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder={t("referencePlaceholder")} className={cn(CHAMP, "mt-1")} />
            </label>
          </div>

          {/* Sans valeur pré-cochée, comme le formulaire libre : un défaut
              rendrait le choix facultatif dans les faits. */}
          <fieldset className="mt-3">
            <legend className="text-[11px] font-bold text-muted-foreground">{t("destination")}</legend>
            <div className="mt-1 flex gap-2">
              {[
                { v: "trust", l: t("trust"), I: Landmark },
                { v: "business", l: t("business"), I: Banknote },
              ].map(({ v, l, I }) => (
                <label
                  key={v}
                  className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-bold text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary/10"
                >
                  <input type="radio" name="destination-encaissement" value={v} checked={destination === v} onChange={() => setDestination(v)} />
                  <I aria-hidden className="h-3.5 w-3.5" />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              {cochees.length === 0
                ? t("nothingChecked")
                : t("summary", { n: cochees.length, total: argent(total) })}
            </p>
            <button
              type="button"
              onClick={soumettre}
              disabled={!pret || enCours}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              {enCours ? t("saving") : t("submit")}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
