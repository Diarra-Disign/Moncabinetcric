"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { X, Receipt } from "lucide-react"
import { creerFacture } from "@/lib/data/invoice-actions"
import { PROGRAM_GROUPS, programmeDuCatalogue } from "@/lib/data/services-immigration"
import { SelecteurClient, type ClientChoisissable } from "@/components/clients/selecteur-client"

/**
 * Facturer un client pour un service, depuis l'onglet Facturation.
 *
 * Le client se choisit parmi TOUS ceux du cabinet — pas seulement ceux qui ont
 * un dossier : une consultation d'évaluation se facture avant qu'un dossier
 * existe. Le service vient du catalogue commun ; son prix indicatif pré-remplit
 * le montant, que le consultant corrige. Le dossier reste facultatif.
 *
 * La facture naît en BROUILLON, par la même action que depuis un dossier :
 * mêmes taxes, même numérotation, et c'est la base qui calcule les totaux.
 */

export interface DossierFacturable {
  reference: string
  /** L'identifiant applicatif du client — celui du sélecteur. */
  clientId?: string
  /** L'uuid du client — celui que porte une facture. */
  clientUuid?: string
  clientNom: string
  programme: string
}

const CHAMP =
  "w-full h-11 rounded-xl border border-border bg-muted/60 px-3 text-sm text-foreground focus:border-primary focus:bg-card focus:outline-none"
const ETIQUETTE = "text-xs font-extrabold uppercase tracking-wider text-muted-foreground"

interface Props {
  clients: ClientChoisissable[]
  dossiers: DossierFacturable[]
  onFermer: () => void
  onCree: (message: string) => void
}

export function NouvelleFacture({ clients, dossiers, onFermer, onCree }: Props) {
  const t = useTranslations("Billing.newInvoiceModal")
  const locale = useLocale()
  const [client, setClient] = React.useState<ClientChoisissable | null>(null)
  const [service, setService] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [montant, setMontant] = React.useState("")
  const [taxable, setTaxable] = React.useState(true)
  const [dossier, setDossier] = React.useState("")
  const [echeance, setEcheance] = React.useState("")
  const [erreur, setErreur] = React.useState<string | null>(null)
  const [enCours, demarrer] = React.useTransition()

  const dossiersDuClient = client ? dossiers.filter((d) => d.clientId === client.id) : []
  const montantValide = Number(montant.replace(",", ".")) > 0
  const pret = Boolean(client && description.trim() && montantValide)

  const choisirService = (valeur: string) => {
    setService(valeur)
    const p = programmeDuCatalogue(valeur)
    if (!p) return
    setDescription(p.label)
    // Un prix nul n'est pas un tarif : laisser le champ vide oblige à le saisir
    // plutôt que de proposer une facture à zéro dollar.
    setMontant(p.defaultPrice > 0 ? String(p.defaultPrice) : "")
  }

  const changerClient = (c: ClientChoisissable | null) => {
    setClient(c)
    // Le dossier choisi appartenait à l'ancien client.
    setDossier("")
  }

  const soumettre = () => {
    if (!client || !pret) return
    setErreur(null)
    demarrer(async () => {
      const fd = new FormData()
      fd.set("clientId", client.id)
      if (dossier) fd.set("matterReference", dossier)
      if (echeance) fd.set("dueOn", echeance)
      fd.set("locale", locale)
      fd.set(
        "lignes",
        JSON.stringify([
          { description: description.trim(), quantite: 1, prixUnitaire: Number(montant.replace(",", ".")), taxable },
        ])
      )
      const r = await creerFacture(fd)
      if (r.ok) onCree(r.message)
      else setErreur(r.message)
    })
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="nouvelle-facture-titre" className="fixed inset-0 z-[200] flex items-center justify-center bg-foreground/50 p-4">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Receipt className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <h2 id="nouvelle-facture-titre" className="text-base font-black text-foreground">{t("title")}</h2>
              <p className="mt-1 max-w-prose text-xs text-muted-foreground">{t("subtitle")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label={t("close")}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-4 overflow-y-auto p-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="facture-client" className={ETIQUETTE}>{t("client")}</label>
            <SelecteurClient id="facture-client" clients={clients} valeur={client} onChange={changerClient} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="facture-service" className={ETIQUETTE}>{t("service")}</label>
            <select id="facture-service" value={service} onChange={(e) => choisirService(e.target.value)} className={CHAMP}>
              <option value="">{t("servicePlaceholder")}</option>
              {PROGRAM_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="facture-description" className={ETIQUETTE}>{t("description")}</label>
            <input
              id="facture-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("descriptionPlaceholder")}
              className={CHAMP}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="facture-montant" className={ETIQUETTE}>{t("amount")}</label>
              <input
                id="facture-montant"
                inputMode="decimal"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                placeholder="0,00"
                className={CHAMP}
              />
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} />
                {t("taxable")}
              </label>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="facture-echeance" className={ETIQUETTE}>{t("dueOn")}</label>
              <input id="facture-echeance" type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} className={CHAMP} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="facture-dossier" className={ETIQUETTE}>{t("matter")}</label>
            <select
              id="facture-dossier"
              value={dossier}
              onChange={(e) => setDossier(e.target.value)}
              disabled={!client || dossiersDuClient.length === 0}
              className={CHAMP}
            >
              <option value="">{client && dossiersDuClient.length === 0 ? t("noMatterForClient") : t("matterNone")}</option>
              {dossiersDuClient.map((d) => (
                <option key={d.reference} value={d.reference}>
                  {d.reference}{d.programme ? ` · ${d.programme}` : ""}
                </option>
              ))}
            </select>
          </div>

          <p className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">{t("draftNote")}</p>

          {erreur && (
            <p role="alert" className="rounded-xl border border-error/30 bg-error/10 p-3 text-xs font-bold text-error-strong">{erreur}</p>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border p-5">
          <button type="button" onClick={onFermer} className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-foreground hover:bg-muted cursor-pointer">
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={soumettre}
            disabled={!pret || enCours}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 cursor-pointer"
          >
            <Receipt className="h-4 w-4" /> {enCours ? t("saving") : t("submit")}
          </button>
        </footer>
      </div>
    </div>
  )
}
