import { test, describe } from "node:test"
import assert from "node:assert/strict"
import { soldeAutourDuMouvement, journalChronologique, type LigneRegistre } from "@/lib/invoices/mouvement-fideicommis"

/**
 * Ce que ces épreuves cherchent à prendre en défaut.
 *
 * La pièce d'un mouvement imprime le solde du client avant et après. Un solde
 * faux sur une pièce de fidéicommis est pire qu'aucun solde : il serait
 * produit tel quel à une inspection.
 */

const l = (id: string, client: string, montant: number, date: string, saisie: string): LigneRegistre => ({
  id, client_id: client, signed_amount: montant, occurred_on: date, created_at: saisie,
})

const registre = [
  l("a", "justin", 1000, "2026-12-01", "2026-12-01T10:00:00Z"),
  l("b", "fatou", 800, "2026-12-02", "2026-12-02T09:00:00Z"),
  l("c", "justin", -500, "2026-12-10", "2026-12-10T15:00:00Z"),
  l("d", "justin", 609.72, "2026-12-10", "2026-12-10T16:00:00Z"),
]

describe("le solde autour d'un mouvement", () => {
  test("le premier mouvement part de zéro", () => {
    assert.deepEqual(soldeAutourDuMouvement(registre, "a"), { soldeAvant: 0, soldeApres: 1000 })
  })

  test("un retrait se déduit du solde antérieur", () => {
    assert.deepEqual(soldeAutourDuMouvement(registre, "c"), { soldeAvant: 1000, soldeApres: 500 })
  })

  test("deux mouvements du même jour se départagent à l'heure de saisie", () => {
    assert.deepEqual(soldeAutourDuMouvement(registre, "d"), { soldeAvant: 500, soldeApres: 1109.72 })
  })

  test("les mouvements d'un autre client ne comptent pas", () => {
    assert.deepEqual(soldeAutourDuMouvement(registre, "b"), { soldeAvant: 0, soldeApres: 800 })
  })

  test("l'ordre de lecture ne change rien", () => {
    assert.deepEqual(soldeAutourDuMouvement([...registre].reverse(), "d"), { soldeAvant: 500, soldeApres: 1109.72 })
  })

  test("un mouvement inconnu ne renvoie rien", () => {
    assert.equal(soldeAutourDuMouvement(registre, "z"), null)
  })
})

describe("le journal imprimable", () => {
  const j = journalChronologique([...registre].reverse())

  test("les mouvements sont remis dans l'ordre chronologique", () => {
    assert.deepEqual(j.lignes.map((x) => x.id), ["a", "b", "c", "d"])
  })

  test("le solde du compte suit chaque mouvement, tous clients confondus", () => {
    assert.deepEqual(j.lignes.map((x) => x.soldeCompte), [1000, 1800, 1300, 1909.72])
  })

  test("entrées, sorties et solde final se recoupent", () => {
    assert.deepEqual({ entrees: j.entrees, sorties: j.sorties, solde: j.solde }, { entrees: 2409.72, sorties: 500, solde: 1909.72 })
  })

  test("un registre vide donne un journal vide à zéro", () => {
    assert.deepEqual(journalChronologique([]), { lignes: [], entrees: 0, sorties: 0, solde: 0 })
  })
})
