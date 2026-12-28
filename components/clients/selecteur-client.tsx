"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Search, X, UserRound } from "lucide-react"
import { cn } from "@/lib/utils"
import { filtrerClients, type ClientChoisissable } from "@/lib/data/recherche-client"

export type { ClientChoisissable }

/**
 * Choisir un client du cabinet en tapant son nom.
 *
 * POURQUOI UN SÉLECTEUR ET NON UN CHAMP LIBRE. La fenêtre « Nouveau dossier »
 * demandait un nom à taper : le dossier naissait avec ce texte, rattaché à
 * aucune fiche. Il n'apparaissait donc ni sur la fiche du client, ni dans sa
 * facturation, et deux orthographes du même nom faisaient deux clients. Un
 * dossier, une facture partent d'un client QUI EXISTE.
 */

interface Props {
  id: string
  clients: ClientChoisissable[]
  valeur: ClientChoisissable | null
  onChange: (client: ClientChoisissable | null) => void
  className?: string
}

export function SelecteurClient({ id, clients, valeur, onChange, className }: Props) {
  const t = useTranslations("SelecteurClient")
  const [recherche, setRecherche] = React.useState("")
  const [ouvert, setOuvert] = React.useState(false)
  const [actif, setActif] = React.useState(0)
  const proposes = React.useMemo(() => filtrerClients(clients, recherche), [clients, recherche])

  const choisir = (c: ClientChoisissable) => {
    onChange(c)
    setRecherche("")
    setOuvert(false)
  }

  if (valeur) {
    return (
      <div className={cn("flex items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/5 px-4 py-3", className)}>
        <div className="flex min-w-0 items-center gap-3">
          <UserRound className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">{valeur.nom}</p>
            {(valeur.courriel || valeur.numero) && (
              <p className="truncate text-xs text-muted-foreground">
                {[valeur.numero, valeur.courriel].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl px-2 py-1 text-xs font-bold text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" aria-hidden /> {t("change")}
        </button>
      </div>
    )
  }

  const listeId = `${id}-liste`

  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={ouvert}
        aria-controls={listeId}
        aria-autocomplete="list"
        autoComplete="off"
        value={recherche}
        placeholder={t("placeholder")}
        onChange={(e) => {
          setRecherche(e.target.value)
          setOuvert(true)
          setActif(0)
        }}
        onFocus={() => setOuvert(true)}
        // Le délai laisse au clic sur une proposition le temps d'aboutir avant
        // que la liste ne disparaisse.
        onBlur={() => setTimeout(() => setOuvert(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault()
            setOuvert(true)
            setActif((i) => Math.min(i + 1, proposes.length - 1))
          } else if (e.key === "ArrowUp") {
            e.preventDefault()
            setActif((i) => Math.max(i - 1, 0))
          } else if (e.key === "Enter" && ouvert && proposes[actif]) {
            e.preventDefault()
            choisir(proposes[actif])
          } else if (e.key === "Escape") {
            setOuvert(false)
          }
        }}
        className="h-12 w-full rounded-2xl border border-border bg-muted/60 pl-11 pr-4 text-sm font-bold focus:border-primary focus:bg-card focus:outline-none"
      />

      {ouvert && (
        <ul
          id={listeId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-10 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-border bg-card p-1 shadow-xl"
        >
          {proposes.length === 0 ? (
            <li className="px-3 py-3 text-xs italic text-muted-foreground">
              {clients.length === 0 ? t("noClients") : t("noMatch")}
            </li>
          ) : (
            proposes.map((c, i) => (
              <li
                key={c.id}
                role="option"
                aria-selected={i === actif}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choisir(c)}
                onMouseEnter={() => setActif(i)}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-2",
                  i === actif ? "bg-primary/10" : "hover:bg-muted"
                )}
              >
                <p className="truncate text-sm font-bold text-foreground">{c.nom}</p>
                {(c.courriel || c.numero) && (
                  <p className="truncate text-xs text-muted-foreground">
                    {[c.numero, c.courriel].filter(Boolean).join(" · ")}
                  </p>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
