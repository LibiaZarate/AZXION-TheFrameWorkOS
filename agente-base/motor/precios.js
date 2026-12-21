// Los montos SIEMPRE salen de aquí. La IA los copia; nunca hace cuentas.
import { llenar, lista, pesos } from './util.js'
import { esCatalogo, leerPedido, cotizarCatalogo, topeDicho } from './catalogo.js'

export { pesos }

// Precio por pieza para esa cantidad (con los escalones de mayoreo, si hay).
export function unitario(opcion, q) {
  return lista(opcion.desde).filter((e) => q >= e.cantidad).sort((a, b) => b.cantidad - a.cantidad)[0]?.precio ?? opcion.precio
}

// El mínimo puede cambiar según la ruta (por ejemplo, empresas desde 50).
export const minimoPara = (n, ruta) => n.precios.cantidades?.minimo_por_ruta?.[ruta] ?? n.precios.cantidades?.minimo ?? 0

function lineas(n, q, opciones) {
  return opciones.map((o) => {
    const u = q == null ? o.precio : unitario(o, q)
    return { id: o.id, nombre: o.nombre, cantidad: q, unitario: pesos(u), total: pesos(q == null ? u : Math.round(u * q * 100) / 100) }
  })
}

function bloque(n, q, opciones) {
  const p = n.precios
  const ls = lineas(n, q, opciones)
  const unidad = q === 1 ? p.unidad?.uno : p.unidad?.varios
  const partes = ls.map((l) => llenar(p.como_se_dice.opcion, { ...l, unidad }))
  const texto = q == null ? partes.join('\n') : llenar(p.como_se_dice.linea, { cantidad: q.toLocaleString('en-US'), unidad, opciones: partes.join('; ') })
  return { cantidad: q, lineas: ls, texto }
}

// Qué precio toca dar:
//   cantidad → la que pidió · minimo → pidió menos: el total del mínimo · ejemplo → no ha dicho cuántas
//   lista → servicios o paquetes con precio fijo · catalogo → modelos con medidas (catalogo.js) · null → este negocio no da precio por chat
export function cotizar(n, ficha, { economico = false, catalogo } = {}) {
  const p = n.precios
  if (esCatalogo(n)) return cotizarCatalogo(n, catalogo?.ped || leerPedido(ficha.pedido, n), { economico, cuales: catalogo?.cuales, tope: topeDicho(ficha.presupuesto) })
  if (p.modo === 'no_se_da') return null
  const barata = [...p.opciones].sort((a, b) => a.precio - b.precio)[0]
  const opciones = economico ? [barata] : p.opciones
  let tipo, qs
  if (p.modo === 'lista') [tipo, qs] = ['lista', [null]]
  else {
    const min = minimoPara(n, ficha[n.ficha.dato_ruta])
    const q = ficha.cantidad
    if (!Number.isInteger(q)) [tipo, qs] = ['ejemplo', [Math.max(p.cantidades.ejemplo, min)]]
    else if (q < min) [tipo, qs] = ['minimo', [min]]
    else [tipo, qs] = ['cantidad', economico && q > min ? [q, min] : [q]]
  }
  const bloques = qs.map((q) => bloque(n, q, opciones))
  return { tipo, bloques, texto: bloques.map((b) => b.texto).join('\n'), montos: bloques.flatMap((b) => b.lineas.flatMap((l) => [l.total, l.unitario])) }
}

// Todos los montos de un texto: «$2,000», «2,000 pesos», «2000 MXN».
export function montosEn(texto) {
  const t = texto || ''
  const num = '(\\d{1,3}(?:,\\d{3})+|\\d+)(\\.\\d{1,2})?'
  const con = [...t.matchAll(new RegExp(`\\$\\s?${num}`, 'g'))]
  const sin = [...t.matchAll(new RegExp(`(?<![\\d$,.])${num}\\s?(?:pesos|mxn|usd|d[oó]lares)\\b`, 'gi'))]
  return [...new Set([...con, ...sin].map((x) => Number(x[1].replace(/,/g, '') + (x[2] || ''))))]
}
