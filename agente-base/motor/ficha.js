// La ficha: leerla de la fila de la base, fusionar lo nuevo y recordar lo que el agente ya hizo.
import { norm, vacio } from './util.js'
import { actualizarPedido, leerPedido, derivados } from './catalogo.js'
import { cantidadReal, nombreDicho } from './verificar.js'

// Acepta filas planas o con { fields: … } (NocoDB y Airtable las mandan así).
export const plano = (r) => (r && r.fields ? r.fields : r || {})

export const esAgente = (r) => /agente|asesor|bot|negocio/i.test(plano(r).emisor || '')
export const esLead = (r) => /lead|cliente|persona/i.test(plano(r).emisor || '')
export const textoDe = (filas, quien) => (filas || []).filter(quien).map((r) => (plano(r).texto || '').toString())

// Cada dato de tipo fecha guarda dos columnas: como lo dijo y en formato AAAA-MM-DD.
export function columnas(n) {
  const out = {}
  for (const c of n.ficha.campos) {
    out[c.id] = c.columna
    if (c.tipo === 'fecha') out[`${c.id}_iso`] = `${c.columna}_iso`
  }
  return out
}

export function leerFicha(lead, n) {
  const f = plano(lead)
  const enteros = new Set(n.ficha.campos.filter((c) => c.tipo === 'entero' || ['piezas', 'total'].includes(c.id)).map((c) => c.id))
  const ficha = {}
  for (const [id, col] of Object.entries(columnas(n))) {
    const v = vacio(f[col]) ? null : f[col]
    ficha[id] = v != null && enteros.has(id) ? (Number(v) > 0 ? Math.round(Number(v)) : null) : v
  }
  return ficha
}

// «agente_pasos» es la memoria de lo hecho: saludo, valor, precio:40, preg:fecha, adj:catalogo, sit:caro, seg:1…
export const pasosHechos = (lead) => new Set(String(plano(lead).agente_pasos || '').split(',').map((s) => s.trim()).filter(Boolean))

export function marcas(lead, conversacion) {
  const h = pasosHechos(lead)
  const delAgente = textoDe(conversacion, esAgente)
  const con = (pre) => new Set([...h].filter((x) => x.startsWith(pre)).map((x) => x.slice(pre.length)))
  const precios = con('precio:')
  return {
    saludo_dado: h.has('saludo') || delAgente.length > 0,
    valor_dado: h.has('valor'),
    precio_dado: precios.size > 0,
    precios, preguntados: con('preg:'), minimos: con('min:'), adjuntos: con('adj:'), situaciones: con('sit:'),
    texto_agente: norm(delAgente.join('\n')),
    texto_reciente: norm(delAgente.slice(-4).join('\n')),
    usted: h.has('usted'),
    ultimo_agente: delAgente.at(-1) || '',
  }
}

// null nunca borra. Cantidad y nombre solo entran si la persona los escribió.
export function fusionar(previa, nuevo, mensaje, textoLead, n) {
  const ficha = { ...previa }
  const cambios = {}
  for (const [k, x] of Object.entries(nuevo || {})) {
    const v = k === 'cantidad' && x != null ? cantidadReal(x, [mensaje, textoLead], n) : x
    if (v == null || ficha[k] === v) continue
    if (k === 'nombre' && !nombreDicho(v, textoLead)) continue
    ficha[k] = cambios[k] = v
  }
  return { ficha, cambios }
}

export function anotar(ficha, cambios, datos = {}) {
  for (const [k, v] of Object.entries(datos)) if (ficha[k] !== v) ficha[k] = cambios[k] = v
}

// Con catálogo: el pedido y lo que se calcula de él. Aquí sí se borra: si cambia de modelo, la medida vieja ya no vale.
export function ponerPedido(ficha, cambios, crudo, textos, n) {
  const r = actualizarPedido(leerPedido(ficha.pedido, n), crudo, textos, n)
  for (const [k, v] of Object.entries(derivados(r.ped))) {
    if ((ficha[k] ?? null) !== v && columnas(n)[k]) cambios[k] = v
    ficha[k] = v
  }
  return r
}

export function aColumnas(cambios, n) {
  const cols = columnas(n)
  return Object.fromEntries(Object.entries(cambios).filter(([k]) => cols[k]).map(([k, v]) => [cols[k], v]))
}
