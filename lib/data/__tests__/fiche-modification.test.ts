import { test, describe } from "node:test"
import assert from "node:assert/strict"
import { chargeDeModification } from "@/lib/data/fiche-modification"

/**
 * Ce que ces épreuves cherchent à prendre en défaut.
 *
 * Le formulaire envoie la fiche ENTIÈRE, pas seulement ce qui a changé. Un
 * champ laissé vide arrive donc à chaque enregistrement. Le ranger en NULL
 * convient à l'adresse — le contrat saute la ligne — mais certaines colonnes
 * refusent NULL en base (`not null default ''`). PostgreSQL rejetait alors
 * TOUTE l'écriture (23502), et le consultant lisait « champs obligatoires
 * manquants » sans savoir lequel : il ne pouvait plus modifier la fiche d'un
 * client sans citoyenneté renseignée.
 */

describe("la modification d'une fiche client", () => {
  test("un champ vide d'une colonne NOT NULL devient une chaîne vide", () => {
    const charge = chargeDeModification("client", {
      last_name: "Trudeau",
      email: "justin@example.ca",
      phone: "",
      citizenship: "  ",
      residence: "",
      program: "",
      intake_motif: "",
    })
    assert.equal(charge.phone, "")
    assert.equal(charge.citizenship, "")
    assert.equal(charge.residence, "")
    assert.equal(charge.program, "")
    assert.equal(charge.intake_motif, "")
  })

  test("un champ vide d'une colonne facultative reste NULL", () => {
    const charge = chargeDeModification("client", {
      address: "",
      legal_name: " ",
      province: "",
    })
    assert.equal(charge.address, null)
    assert.equal(charge.legal_name, null)
    assert.equal(charge.province, null)
  })

  test("les colonnes d'une autre table sont écartées", () => {
    const charge = chargeDeModification("client", { company: "ACME", notes: "x" })
    assert.deepEqual(charge, {})
  })
})

describe("la modification d'une fiche prospect", () => {
  test("téléphone, notes et type de visa vides deviennent une chaîne vide", () => {
    const charge = chargeDeModification("lead", { phone: "", notes: "", visa_type: "" })
    assert.deepEqual(charge, { phone: "", notes: "", visa_type: "" })
  })
})
