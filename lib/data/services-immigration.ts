/**
 * Le catalogue des services du cabinet — une seule liste pour tout le logiciel.
 *
 * POURQUOI CE FICHIER EXISTE. Il y avait DEUX listes, et elles ne disaient pas
 * la même chose. Le pipeline proposait « Résidence Permanente (Entrée
 * Express) » ; la fenêtre « Nouvelle Fiche Client » proposait « Résidence
 * Permanente (PEQ / Entrée Express) », quatre choix contre quatorze. Le même
 * service était donc enregistré sous deux chaînes différentes selon l'écran
 * qui avait créé la fiche — et rien ne les rapprochait ensuite.
 *
 * Ce n'est pas un défaut d'affichage : le nom du programme sert à retrouver la
 * liste de pièces à réclamer au client. Deux orthographes, deux listes de
 * pièces, pour un même mandat.
 *
 * Les valeurs retenues sont celles du pipeline : elles étaient les plus
 * complètes, et surtout ce sont elles qui sont DÉJÀ EN BASE. Changer les
 * libellés du pipeline aurait renommé des prospects existants.
 *
 * defaultPrice sert au pipeline pour proposer une valeur estimée. Il n'est pas
 * un tarif facturé — celui-là vit dans les Paramètres du cabinet.
 */

import type { TYPES_DE_DOSSIER } from "./matter-types"

/** Une prestation du catalogue. */
export interface ProgrammeCatalogue {
  value: string
  label: string
  defaultPrice: number
  /**
   * Le type de dossier qu'ouvre ce programme. Il décide de la catégorie du
   * dossier (voir `matter-creation.ts`) : sans lui, un dossier ouvert depuis
   * la fenêtre « Nouveau dossier » n'aurait pas de catégorie.
   */
  typeDossier: (typeof TYPES_DE_DOSSIER)[number]
}

export const PROGRAM_GROUPS: { label: string; options: ProgrammeCatalogue[] }[] = [
  {
    label: "Information & Renseignements",
    options: [
      { value: "Renseignements Généraux Cabinet", label: "Renseignements Généraux sur le Cabinet", defaultPrice: 0, typeDossier: "Consultation" },
      { value: "Consultation Initiale d'Évaluation", label: "Consultation Initiale d'Évaluation (Payante)", defaultPrice: 150, typeDossier: "Consultation" },
      { value: "Analyse de Refus & Conseils IRCC", label: "Analyse d'un Refus IRCC & Recommandations", defaultPrice: 500, typeDossier: "Consultation" },
    ]
  },
  {
    label: "Résidence Permanente (IRCC / MIFI)",
    options: [
      { value: "Résidence Permanente (Entrée Express)", label: "Entrée Express (FSW / CEC / FST)", defaultPrice: 4500, typeDossier: "Entrée express" },
      { value: "PEQ - Expérience Québécoise", label: "PEQ - Programme de l'Expérience Québécoise", defaultPrice: 4200, typeDossier: "Résidence permanente" },
      { value: "PRTQ - Travailleurs Qualifiés Québec", label: "PRTQ - Travailleurs Qualifiés Québec (MIFI)", defaultPrice: 4200, typeDossier: "Résidence permanente" },
      { value: "Parrainage d'Époux / Conjoint / Famille", label: "Parrainage Familial (Conjoint / Enfants)", defaultPrice: 3800, typeDossier: "Parrainage" },
      { value: "Programme Régional / PNP", label: "Programme des Candidats des Provinces (PCP/PNP)", defaultPrice: 4800, typeDossier: "Résidence permanente" },
    ]
  },
  {
    label: "Résidence Temporaire (Visas & Permis)",
    options: [
      { value: "Permis d'Études & CAQ", label: "Permis d'Études & CAQ Québec", defaultPrice: 2500, typeDossier: "Permis d'études" },
      { value: "EIMT / Permis de Travail (LMIA)", label: "EIMT & Permis de Travail (LMIA)", defaultPrice: 4500, typeDossier: "Permis de travail" },
      { value: "Visa de Visiteur / AVE / Super Visa", label: "Visa de Visiteur / AVE / Super Visa Parents", defaultPrice: 1800, typeDossier: "Visa visiteur" },
      { value: "Prolongation de Statut / Rétablissement", label: "Prolongation de Statut ou Rétablissement", defaultPrice: 1500, typeDossier: "Autre" },
    ]
  },
  {
    // Aucun prix indicatif : les honoraires d'un dossier d'asile varient trop
    // d'un cas à l'autre pour qu'un montant proposé par défaut serve à autre
    // chose qu'à être oublié sur une facture.
    label: "Asile & Protection",
    options: [
      { value: "Demande d'asile", label: "Demande d'asile au Canada", defaultPrice: 0, typeDossier: "Autre" },
      { value: "Résidence Permanente - Personne Protégée", label: "Résidence permanente — Personne protégée", defaultPrice: 0, typeDossier: "Résidence permanente" },
      { value: "Examen des Risques Avant Renvoi (ERAR)", label: "Examen des risques avant renvoi (ERAR)", defaultPrice: 0, typeDossier: "Autre" },
      { value: "Appel à la Section d'Appel des Réfugiés (SAR)", label: "Appel à la Section d'appel des réfugiés (SAR)", defaultPrice: 0, typeDossier: "Autre" },
    ]
  },
  {
    label: "Services aux Employeurs (B2B)",
    options: [
      { value: "EIMT - Recrutement International", label: "EIMT Volet Haute-Basse Rémunération", defaultPrice: 6500, typeDossier: "EIMT" },
      { value: "Conformité Employeur IRCC", label: "Audit de Conformité Employeur & Inspection IRCC", defaultPrice: 3500, typeDossier: "Autre" },
    ]
  }
]

/** La prestation du catalogue qui porte cette valeur, s'il y en a une. */
export function programmeDuCatalogue(valeur: string): ProgrammeCatalogue | undefined {
  for (const groupe of PROGRAM_GROUPS) {
    const trouve = groupe.options.find((o) => o.value === valeur)
    if (trouve) return trouve
  }
  return undefined
}
