// Segmento y estatus. El estatus es una PROPUESTA para ordenar la atención; decide la persona.
import { dice, diasHasta, lista } from './util.js'
import { minimoPara } from './precios.js'

// Se deduce de lo que la persona escribió. Si no dijo a qué se dedica, queda null: no se adivina.
export function segmentoDe(textoLead, n) {
  let mejor = null
  for (const s of n.segmentos) {
    const palabras = s.palabras.filter((p) => dice(textoLead, p))
    if (palabras.length && (!mejor || palabras.length > mejor.palabras.length)) mejor = { id: s.id, nombre: s.nombre, prioridad: s.prioridad, palabras }
  }
  return mejor
}

// Una condición de los archivos: { dato: cantidad, minimo: 100 }, { dato: fecha, en_dias_max: 5 }…
export function cumple(c, { ficha, segmento, ahora, n }) {
  const v = c.dato === 'segmento' ? segmento?.id : c.dato === 'prioridad' ? segmento?.prioridad : ficha[c.dato]
  if (c.falta) return v == null
  if (c.en_dias_max != null) {
    const d = diasHasta(ficha[`${c.dato}_iso`], ahora, n.negocio.zona_horaria)
    return d != null && d >= 0 && d <= c.en_dias_max
  }
  if (v == null) return false
  if (c.es != null && !lista(c.es).map(String).includes(String(v))) return false
  if (c.minimo != null && !(Number(v) >= c.minimo)) return false
  if (c.menos_de != null && !(Number(v) < c.menos_de)) return false
  if (c.menos_del_minimo && !(Number(v) < minimoPara(n, ficha[n.ficha.dato_ruta]))) return false
  return true
}
export const cumplen = (cs, ctx) => lista(cs).length > 0 && lista(cs).every((c) => cumple(c, ctx))

// El primero de la lista que se cumpla gana (por regla o porque una situación lo propone).
export function estatusDe(propuestos, ctx) {
  const e = ctx.n.calificacion.estatus.find((x) => propuestos.includes(x.id) || lista(x.si_cumple).some((grupo) => cumplen(grupo, ctx)))
  return e?.id ?? null
}
