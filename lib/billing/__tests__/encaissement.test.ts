import { test, describe } from "node:test"
import assert from "node:assert/strict"
import { facturesEncaissables, planEncaissement, type FactureAEncaisser } from "@/lib/invoices/encaissement"

/**
 * Ce que ces épreuves cherchent à prendre en défaut.
 *
 * Encaisser plusieurs factures d'un coup, chacune en tout ou par tranche. Les
 * erreurs coûteuses : recevoir plus que le solde, encaisser un brouillon que
 * le client n'a jamais reçu, ou compter deux fois la même facture.
 */

const facture = (id: string, statut: string, solde: number, date = "2026-12-01"): FactureAEncaisser => ({
  id, numero: `FAC-${id}`, description: null, dossierReference: null,
  montant: 1000, regle: 1000 - solde, solde, statut, date,
})

const consultation = facture("1", "issued", 172.47, "2026-12-28")
const mandat = facture("2", "partial", 3000, "2026-11-01")
const brouillon = facture("3", "draft", 150)
const soldee = facture("4", "paid", 0)
const annulee = facture("5", "cancelled", 500)

describe("les factures proposées", () => {
  test("seules les factures émises avec un solde sont proposées, les plus anciennes d'abord", () => {
    assert.deepEqual(
      facturesEncaissables([consultation, mandat, brouillon, soldee, annulee]).map((f) => f.id),
      ["2", "1"]
    )
  })
})

describe("payer en entier", () => {
  test("le paiement vaut le solde, au cent près", () => {
    const r = planEncaissement([consultation], [{ invoiceId: "1", mode: "total" }])
    assert.deepEqual(r, { ok: true, paiements: [{ invoiceId: "1", montant: 172.47, partiel: false }] })
  })

  test("plusieurs factures d'un coup", () => {
    const r = planEncaissement([consultation, mandat], [
      { invoiceId: "1", mode: "total" },
      { invoiceId: "2", mode: "total" },
    ])
    assert.equal(r.ok && r.paiements.length, 2)
  })
})

describe("payer par tranche", () => {
  test("une tranche inférieure au solde est un paiement partiel", () => {
    const r = planEncaissement([mandat], [{ invoiceId: "2", mode: "partiel", montant: 1000 }])
    assert.deepEqual(r, { ok: true, paiements: [{ invoiceId: "2", montant: 1000, partiel: true }] })
  })

  test("une dernière tranche égale au solde solde la facture", () => {
    const r = planEncaissement([mandat], [{ invoiceId: "2", mode: "partiel", montant: 3000 }])
    assert.equal(r.ok && r.paiements[0].partiel, false)
  })

  test("une tranche supérieure au solde est refusée", () => {
    assert.equal(planEncaissement([mandat], [{ invoiceId: "2", mode: "partiel", montant: 3000.01 }]).ok, false)
  })

  test("une tranche sans montant, nulle ou négative est refusée", () => {
    assert.equal(planEncaissement([mandat], [{ invoiceId: "2", mode: "partiel" }]).ok, false)
    assert.equal(planEncaissement([mandat], [{ invoiceId: "2", mode: "partiel", montant: 0 }]).ok, false)
    assert.equal(planEncaissement([mandat], [{ invoiceId: "2", mode: "partiel", montant: -5 }]).ok, false)
  })
})

describe("ce qui ne s'encaisse pas", () => {
  test("rien de coché", () => {
    assert.equal(planEncaissement([consultation], []).ok, false)
  })

  test("un brouillon, une facture soldée ou annulée", () => {
    for (const f of [brouillon, soldee, annulee]) {
      assert.equal(planEncaissement([f], [{ invoiceId: f.id, mode: "total" }]).ok, false, f.statut)
    }
  })

  test("une facture inconnue — d'un autre client, par exemple", () => {
    assert.equal(planEncaissement([consultation], [{ invoiceId: "999", mode: "total" }]).ok, false)
  })

  test("la même facture cochée deux fois", () => {
    const r = planEncaissement([consultation], [
      { invoiceId: "1", mode: "total" },
      { invoiceId: "1", mode: "total" },
    ])
    assert.equal(r.ok, false)
  })
})
