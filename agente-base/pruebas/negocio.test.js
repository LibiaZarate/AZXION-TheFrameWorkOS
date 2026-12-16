// Corre las conversaciones de negocio/casos sin IA: comprueba TUS archivos, no la redacción.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cargarNegocio, DIR_NEGOCIO } from '../motor/cargar.js'
import { iaSimulada } from '../motor/ia.js'
import { leerCasos, correrCaso } from '../scripts/casos.mjs'

const negocio = cargarNegocio(DIR_NEGOCIO)
for (const caso of leerCasos(DIR_NEGOCIO)) {
  test(`conversación: ${caso.nombre || caso.archivo}`, async () => {
    const r = await correrCaso(caso, { negocio, ia: (t) => iaSimulada(t) })
    for (const t of r.turnos) {
      assert.deepEqual(t.fallas, [], `«${t.persona}» → ${t.salida.mensajes.join(' / ')} ${t.salida.revision.join(' ')}`)
      // Con una IA que obedece no debería hacer falta el respaldo: si hace falta, dos archivos se contradicen.
      assert.deepEqual(t.salida.revision, [], `«${t.persona}»: los archivos se contradicen`)
    }
  })
}
