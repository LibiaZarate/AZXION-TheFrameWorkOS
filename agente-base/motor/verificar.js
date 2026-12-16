// Un dato solo entra a la ficha si la PERSONA lo escribió. La IA a veces inventa cantidades
// y nombres (con una imagen, o copiando el número de un ejemplo). Aquí se comprueba.
import { norm, escapa, lista } from './util.js'

export const NUM = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  trece: 13, catorce: 14, quince: 15, dieciseis: 16, veinte: 20, veinticuatro: 24, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60,
  setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, quinientos: 500, quinientas: 500, mil: 1000,
}
const limpio = (t) => norm(t).replace(/https?:\/\/\S+/g, ' ').replace(/(\d),(\d{3})\b/g, '$1$2')

const empaquesDe = (n) => Object.entries({ docena: 12, ...(n.precios.empaques || {}) })

export function cantidadDicha(valor, texto, n) {
  const v = Number(valor)
  const t = limpio(texto)
  if (!(v > 0) || !t) return false
  // «anillos» también vale como «anillo».
  const nombres = [n.precios.unidad?.uno, n.precios.unidad?.varios, ...lista(n.precios.unidad?.otras)].filter(Boolean).map(norm)
  const unidades = [...new Set(nombres.flatMap((u) => [u, u.replace(/s$/, ''), u.replace(/es$/, '')]))].map(escapa).join('|')
  const empaques = empaquesDe(n).map(([e]) => `${escapa(norm(e))}s?`).join('|')
  // El número tal cual, sin contar montos, medidas, horas ni fechas («la de 500 ml», «$500», «el 20 de diciembre»).
  const noEs = 'ml|lt?s?|litros?|g|gr|kg|kilos?|cm|mm|mts?|metros?|pulgadas?|quilates?|k|pesos|mxn|usd|%|am|pm|hrs?|horas?|dias?|semanas?|meses|anos?|de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)'
  if (new RegExp(`(^|[^\\d.,$/:])(?<!\\$ )${v}(?![\\d/:])(?!\\s*(?:${noEs}|${empaques})\\b)(?!\\s*%)`).test(t)) return true
  if (unidades && new RegExp(`\\b${v}\\s+(${unidades})\\b`).test(t)) return true
  if (Object.entries(NUM).some(([w, x]) => x === v && x > 1 && new RegExp(`\\b${w}\\b(?!\\s+(?:${empaques})\\b)`).test(t))) return true
  if (v === 1 && (new RegExp(`\\b(un|una|uno)\\s+(${unidades || 'pieza'})\\b`).test(t) || /\b(solo|nada mas) (un|una|uno)\b/.test(t))) return true
  // Docenas y cajas: 2 docenas = 24. Los empaques del negocio se declaran en precios.yaml.
  return enEmpaques(t, n).some((x) => x.total === v)
}

function enEmpaques(t, n) {
  return empaquesDe(n).flatMap(([nombre, piezas]) => [...t.matchAll(new RegExp(`(?:(\\d+|[a-z]+)\\s+)?${escapa(norm(nombre))}s?\\b`, 'g'))].map((x) => {
    const k = x[1] === 'media' ? 0.5 : /^\d+$/.test(x[1] || '') ? Number(x[1]) : NUM[x[1]] || 1
    return { k, total: k * piezas }
  }))
}

// La cantidad que sí se guarda, o null. Si la IA devolvió «20» y la persona dijo «20 paquetes» de 10, son 200.
// Primero se busca en el último mensaje: lo más reciente manda.
export function cantidadReal(valor, textos, n) {
  const v = Number(valor)
  for (const texto of textos) {
    if (cantidadDicha(v, texto, n)) return v
    const e = enEmpaques(limpio(texto), n).find((x) => x.k === v)
    if (e) return e.total
  }
  return null
}

export function nombreDicho(nombre, texto) {
  const t = limpio(texto)
  return norm(nombre).split(' ').filter((p) => p.length >= 2).some((p) => new RegExp(`\\b${escapa(p)}\\b`).test(t))
}
