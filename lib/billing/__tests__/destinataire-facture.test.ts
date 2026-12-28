import { test, describe } from "node:test"
import assert from "node:assert/strict"
import { destinataireDeFacture, rattachementPossible } from "@/lib/invoices/destinataire"

/**
 * Ce que ces épreuves cherchent à prendre en défaut.
 *
 * Une facture peut désormais naître d'un client sans dossier. Le risque est
 * double : facturer sans destinataire, ou imputer la facture d'un client au
 * dossier d'un autre quand l'écran transmet les deux.
 */

const justin = { id: "c-1", name: "Justin Trudeau" }
const autre = { id: "c-2", name: "Fatou Traoré" }
const dossierJustin = { id: "m-1", client_id: "c-1", client_name: "Justin Trudeau" }

describe("une facture sans dossier", () => {
  test("le client suffit", () => {
    assert.deepEqual(
      destinataireDeFacture({ client: justin, dossier: null, clientDemande: true, dossierDemande: false }),
      { ok: true, clientId: "c-1", clientNom: "Justin Trudeau", dossierId: null }
    )
  })

  test("un client demandé mais introuvable est refusé", () => {
    const r = destinataireDeFacture({ client: null, dossier: null, clientDemande: true, dossierDemande: false })
    assert.equal(r.ok, false)
  })

  test("ni client ni dossier : refusé", () => {
    const r = destinataireDeFacture({ client: null, dossier: null, clientDemande: false, dossierDemande: false })
    assert.equal(r.ok, false)
  })
})

describe("une facture rattachée à un dossier", () => {
  test("le dossier seul garde le comportement d'avant", () => {
    assert.deepEqual(
      destinataireDeFacture({ client: null, dossier: dossierJustin, clientDemande: false, dossierDemande: true }),
      { ok: true, clientId: "c-1", clientNom: "Justin Trudeau", dossierId: "m-1" }
    )
  })

  test("le dossier d'un AUTRE client est refusé", () => {
    const r = destinataireDeFacture({ client: autre, dossier: dossierJustin, clientDemande: true, dossierDemande: true })
    assert.equal(r.ok, false)
  })

  test("un dossier sans client est refusé", () => {
    const r = destinataireDeFacture({
      client: null,
      dossier: { id: "m-9", client_id: null, client_name: "Inconnu" },
      clientDemande: false,
      dossierDemande: true,
    })
    assert.equal(r.ok, false)
  })

  test("un dossier demandé mais introuvable est refusé", () => {
    const r = destinataireDeFacture({ client: justin, dossier: null, clientDemande: true, dossierDemande: true })
    assert.equal(r.ok, false)
  })
})

describe("rattacher un brouillon à un dossier après coup", () => {
  const brouillon = { status: "draft", client_id: "c-1" }

  test("un brouillon se rattache à un dossier de son client", () => {
    assert.deepEqual(rattachementPossible({ facture: brouillon, dossier: { id: "m-1", client_id: "c-1" } }), { ok: true })
  })

  test("une facture émise reste figée", () => {
    const r = rattachementPossible({ facture: { status: "issued", client_id: "c-1" }, dossier: { id: "m-1", client_id: "c-1" } })
    assert.equal(r.ok, false)
  })

  test("le dossier d'un AUTRE client est refusé", () => {
    const r = rattachementPossible({ facture: brouillon, dossier: { id: "m-2", client_id: "c-2" } })
    assert.equal(r.ok, false)
  })

  test("une facture sans client ne se rattache à rien", () => {
    const r = rattachementPossible({ facture: { status: "draft", client_id: null }, dossier: { id: "m-9", client_id: null } })
    assert.equal(r.ok, false)
  })

  test("facture ou dossier introuvable : refusé", () => {
    assert.equal(rattachementPossible({ facture: null, dossier: { id: "m-1", client_id: "c-1" } }).ok, false)
    assert.equal(rattachementPossible({ facture: brouillon, dossier: null }).ok, false)
  })
})
