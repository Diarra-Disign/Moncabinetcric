"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { FolderPlus, Trash2 } from "lucide-react"
import { rattacherFactureADossier, supprimerFacture } from "@/lib/data/invoice-actions"
import type { FactureCabinet } from "@/lib/data/types"
import type { DossierFacturable } from "./nouvelle-facture"

/**
 * Ce qu'on peut encore faire d'un brouillon qui n'a pas de dossier.
 *
 * Le rattacher, quand le dossier du client s'ouvre ; ou le supprimer, s'il a
 * été créé par erreur. Un brouillon n'a jamais été envoyé : le supprimer ne
 * retire rien de ce que le client a reçu. Une facture émise, elle, s'annule
 * et ne s'efface pas — la base le refuserait de toute façon.
 */

const BOUTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[11px] font-bold hover:bg-muted cursor-pointer disabled:opacity-40"

interface Props {
  facture: FactureCabinet
  /** Les dossiers du client de la facture — et d'aucun autre. */
  dossiers: DossierFacturable[]
  onResultat: (r: { ok: boolean; message: string }) => void
}

export function ActionsBrouillon({ facture, dossiers, onResultat }: Props) {
  const t = useTranslations("Billing.draftActions")
  const locale = useLocale()
  const [mode, setMode] = React.useState<"repos" | "rattacher" | "supprimer">("repos")
  const [dossier, setDossier] = React.useState("")
  const [enCours, demarrer] = React.useTransition()

  const executer = (action: (fd: FormData) => Promise<{ ok: boolean; message: string }>, fd: FormData) =>
    demarrer(async () => {
      fd.set("id", facture.id)
      fd.set("locale", locale)
      const r = await action(fd)
      setMode("repos")
      onResultat(r)
    })

  if (mode === "rattacher") {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          aria-label={t("chooseMatter")}
          value={dossier}
          onChange={(e) => setDossier(e.target.value)}
          className="rounded-lg border border-border bg-background px-2 py-1.5 text-[11px] text-foreground"
        >
          <option value="">{t("chooseMatter")}</option>
          {dossiers.map((d) => (
            <option key={d.reference} value={d.reference}>
              {d.reference}{d.programme ? ` · ${d.programme}` : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!dossier || enCours}
          onClick={() => {
            const fd = new FormData()
            fd.set("matterReference", dossier)
            executer(rattacherFactureADossier, fd)
          }}
          className={`${BOUTON} border-primary text-primary`}
        >
          {enCours ? t("saving") : t("attachConfirm")}
        </button>
        <button type="button" onClick={() => setMode("repos")} className={`${BOUTON} text-muted-foreground`}>
          {t("cancel")}
        </button>
      </div>
    )
  }

  if (mode === "supprimer") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-1.5 rounded-lg border border-error/30 bg-error/10 px-3 py-1.5">
        <span className="text-[11px] font-bold text-error-strong">{t("deleteQuestion")}</span>
        <button
          type="button"
          disabled={enCours}
          onClick={() => executer(supprimerFacture, new FormData())}
          className={`${BOUTON} border-error/40 bg-card text-error-strong`}
        >
          {enCours ? t("deleting") : t("deleteConfirm")}
        </button>
        <button type="button" onClick={() => setMode("repos")} className={`${BOUTON} bg-card text-muted-foreground`}>
          {t("cancel")}
        </button>
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setMode("rattacher")}
        disabled={dossiers.length === 0}
        title={dossiers.length === 0 ? t("noMatter") : undefined}
        className={`${BOUTON} text-foreground`}
      >
        <FolderPlus className="h-3.5 w-3.5" /> {t("attach")}
      </button>
      <button type="button" onClick={() => setMode("supprimer")} className={`${BOUTON} text-error-strong`}>
        <Trash2 className="h-3.5 w-3.5" /> {t("delete")}
      </button>
    </>
  )
}
