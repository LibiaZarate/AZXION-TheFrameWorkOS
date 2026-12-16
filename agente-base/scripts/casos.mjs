// Corre una conversación de examen completa, turno por turno, guardando la ficha entre turnos
// igual que lo haría la base de datos. La usan las pruebas (sin IA) y el examen (con IA).
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { leerYaml } from '../motor/cargar.js'
import { responder } from '../motor/index.js'
import { norm, lista } from '../motor/util.js'

export function leerCasos(dir) {
  const d = join(dir, 'casos')
  if (!existsSync(d)) return []
  return readdirSync(d).filter((f) => /\.ya?ml$/.test(f)).sort().map((f) => ({ archivo: f, ...leerYaml(readFileSync(join(d, f), 'utf8'), `negocio/casos/${f}`) }))
}

export async function correrCaso(caso, { negocio, ia, inicio = '2026-12-16T17:00:00Z' }) {
  let lead = {}
  const conversacion = []
  const turnos = []
  let reloj = Date.parse(caso.ahora || inicio)
  for (const t of caso.turnos) {
    reloj += 60000
    const s = await responder({ lead, mensaje: t.persona, conversacion, ahora: new Date(reloj).toISOString(), con_traza: true }, { ia: ia(t), negocio })
    lead = { ...lead, ...s.guardar }
    conversacion.push({ emisor: 'lead', texto: t.persona, ts: new Date(reloj).toISOString() })
    for (const m of s.mensajes) conversacion.push({ emisor: 'agente', texto: m, ts: new Date((reloj += 1000)).toISOString() })
    turnos.push({ persona: t.persona, salida: s, fallas: comparar(t.espera || {}, s, lead) })
  }
  return { caso: caso.nombre || caso.archivo, turnos, lead, ok: turnos.every((t) => !t.fallas.length) }
}

function comparar(e, s, lead) {
  const texto = norm(s.mensajes.join('\n'))
  const mal = []
  for (const k of ['ruta', 'paso', 'estatus']) if (e[k] != null && s[k] !== e[k]) mal.push(`${k}: esperaba «${e[k]}» y salió «${s[k]}»`)
  for (const x of lista(e.contiene)) if (!texto.includes(norm(x))) mal.push(`no dice «${x}»`)
  for (const x of lista(e.no_contiene)) if (texto.includes(norm(x))) mal.push(`no debía decir «${x}»`)
  for (const [k, v] of Object.entries(e.guarda || {})) if (norm(lead[k]) !== norm(v)) mal.push(`guardó ${k} = «${lead[k] ?? ''}» y esperaba «${v}»`)
  return mal
}
