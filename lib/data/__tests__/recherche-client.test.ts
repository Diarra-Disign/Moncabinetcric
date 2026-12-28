import { test, describe } from "node:test"
import assert from "node:assert/strict"
import { filtrerClients } from "@/lib/data/recherche-client"
import { PROGRAM_GROUPS, programmeDuCatalogue } from "@/lib/data/services-immigration"
import { TYPES_DE_DOSSIER } from "@/lib/data/matter-types"

/**
 * Ce que ces épreuves cherchent à prendre en défaut.
 *
 * Le sélecteur de client remplace un champ libre : s'il ne retrouve pas un
 * client qu'on tape comme on le prononce, le consultant n'a plus aucun moyen
 * d'ouvrir son dossier. Le catalogue, lui, décide du type de chaque dossier
 * ouvert depuis la fenêtre « Nouveau dossier ».
 */

const clients = [
  { id: "c-1", nom: "Justin Trudeau", courriel: "justin@example.ca", numero: "CRIC-2026-0001" },
  { id: "c-2", nom: "Héloïse Traoré", courriel: "heloise@example.ca", numero: "CRIC-2026-0002" },
  { id: "c-3", nom: "Mamadou Diallo" },
]

describe("la recherche d'un client", () => {
  test("sans recherche, tous les clients sont proposés", () => {
    assert.equal(filtrerClients(clients, "").length, 3)
  })

  test("le début du nom suffit, sans tenir compte de la casse", () => {
    assert.deepEqual(filtrerClients(clients, "just").map((c) => c.id), ["c-1"])
  })

  test("les accents ne comptent pas", () => {
    assert.deepEqual(filtrerClients(clients, "heloise").map((c) => c.id), ["c-2"])
  })

  test("le courriel et le numéro de dossier client retrouvent la fiche", () => {
    assert.deepEqual(filtrerClients(clients, "0002").map((c) => c.id), ["c-2"])
    assert.deepEqual(filtrerClients(clients, "justin@").map((c) => c.id), ["c-1"])
  })

  test("un client sans courriel reste trouvable par son nom", () => {
    assert.deepEqual(filtrerClients(clients, "diallo").map((c) => c.id), ["c-3"])
  })

  test("la liste proposée est bornée", () => {
    const beaucoup = Array.from({ length: 30 }, (_, i) => ({ id: `c-${i}`, nom: `Client ${i}` }))
    assert.equal(filtrerClients(beaucoup, "client").length, 8)
  })
})

describe("le catalogue des programmes", () => {
  const tous = PROGRAM_GROUPS.flatMap((g) => g.options)

  test("l'asile et la protection y figurent", () => {
    assert.ok(programmeDuCatalogue("Demande d'asile"))
    assert.ok(programmeDuCatalogue("Résidence Permanente - Personne Protégée"))
  })

  test("chaque valeur est unique : c'est elle qui est enregistrée en base", () => {
    assert.equal(new Set(tous.map((o) => o.value)).size, tous.length)
  })

  test("chaque programme ouvre un type de dossier connu", () => {
    for (const o of tous) assert.ok((TYPES_DE_DOSSIER as readonly string[]).includes(o.typeDossier), o.value)
  })

  test("une valeur inconnue ne renvoie rien", () => {
    assert.equal(programmeDuCatalogue("Programme inventé"), undefined)
  })
})
