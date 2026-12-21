// Precios de catálogo: muchos modelos, cada uno con sus medidas y su precio.
// La IA solo reconoce QUÉ producto nombró la persona. El código comprueba que sí lo dijo,
// busca el precio, suma y arma el texto. El pedido se guarda legible en un solo dato:
//   «Mesa Roble (6 personas); Silla Pino x6»   ·   «Mesas (6 personas)» si aún no elige modelo
import { llenar, lista, norm, escapa, dice, pesos } from './util.js'
import { cantidadDicha, NUM } from './verificar.js'

export const DATOS_CATALOGO = ['pedido', 'linea', 'modelo', 'medida', 'piezas', 'total']
const FRASES = {
  una: '{nombre}: {total}.', varias: '{piezas} × {nombre}: {total} ({unitario} cada una)', total: 'Total: {total}.',
  medidas: '{nombre}: {opciones}.', linea: '{nombre}: desde {desde} hasta {hasta}, según el modelo y la medida.',
  ejemplos: 'Por ejemplo: {opciones}.', cuales: 'Tenemos {opciones}.', accesible: 'Opciones más accesibles: {opciones}.', presupuesto: 'Dentro de ese presupuesto: {opciones}.',
}
const unir = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`)

export const esCatalogo = (n) => n.precios.modo === 'catalogo'
export const productos = (n) => n.catalogo.lineas.flatMap((l) => lista(l.productos).map((p) => ({ ...p, linea: l })))
const deLinea = (n, id) => n.catalogo.lineas.find((l) => l.id === id)
const precios = (p) => (p.medidas ? p.medidas.map((m) => m.precio) : [p.precio])
const desde = (p) => Math.min(...precios(p))
const fijo = (p) => !p.medidas || p.medidas.length === 1
export const grupos = (n) => [...new Set(productos(n).flatMap((p) => lista(p.medidas).map((m) => m.grupo)).filter(Boolean))]

// ── Leer y escribir el pedido ────────────────────────────────────────────────
export function leerPedido(texto, n) {
  const ps = productos(n)
  const r = { items: [], linea: null, grupo: null }
  for (const t of String(texto || '').split(';').map((x) => x.trim()).filter(Boolean)) {
    const [, nombre, medida, piezas] = t.match(/^(.*?)(?: \(([^)]*)\))?(?: x(\d+))?$/) || []
    const p = ps.find((x) => norm(x.nombre) === norm(nombre))
    if (p) r.items.push({ p, m: fijo(p) ? p.medidas?.[0] || null : p.medidas.find((x) => norm(x.nombre) === norm(medida)) || null, piezas: Number(piezas) || 1 })
    else { const l = n.catalogo.lineas.find((x) => norm(x.nombre) === norm(nombre)); if (l) { r.linea = l; r.grupo = medida || null } }
  }
  if (r.items.length) { const ls = new Set(r.items.map((i) => i.p.linea)); r.linea = r.items[0].p.linea; r.variasLineas = ls.size > 1 }
  return r
}
const nombrar = (i) => i.p.nombre + (i.m && !fijo(i.p) ? ` (${i.m.nombre})` : '')
const escribir = ({ items, linea, grupo }) => (items.length
  ? items.map((i) => nombrar(i) + (i.piezas > 1 ? ` x${i.piezas}` : '')).join('; ')
  : linea ? linea.nombre + (grupo ? ` (${grupo})` : '') : null)
const completo = (i) => fijo(i.p) || !!i.m
const unitario = (i) => i.m?.precio ?? i.p.precio
// Dos modelos del mismo tipo, uno de cada uno («¿el Roble o el Pino?»): los está comparando. No se suman.
const compara = ({ items }) => items.length > 1 && items.every((i) => i.piezas === 1) && items.some((a) => items.some((b) => a.p.id !== b.p.id && a.p.linea === b.p.linea))
export const totalDe = (ped) => (ped.items.length && ped.items.every(completo) && !compara(ped) ? Math.round(ped.items.reduce((a, i) => a + unitario(i) * i.piezas, 0) * 100) / 100 : null)

// Todo lo demás se calcula del pedido: así nunca se contradicen.
export function derivados(ped) {
  return {
    pedido: escribir(ped), linea: ped.linea?.id ?? null, modelo: ped.items.length ? ped.items.map((i) => i.p.nombre).join('; ') : null,
    medida: ped.items.length && ped.items.every(completo) ? ped.items.map((i) => i.m?.nombre || 'única').join('; ') : null,
    piezas: ped.items.length ? ped.items.reduce((a, i) => a + i.piezas, 0) : null, total: totalDe(ped),
  }
}

// ── Reconocer lo que dijo la persona ─────────────────────────────────────────
export function instruccionesCatalogo(n) {
  return [
    '', '<catalogo>',
    'En «catalogo» devuelve lo que la persona quiere EN ESTE MOMENTO según toda la conversación: si agregó, todos; si cambió de opinión, solo lo nuevo.',
    '- productos: solo modelos de esta lista que la persona nombró o eligió. Si nombra un modelo sin decir qué mueble o artículo y hay varios con ese nombre, déjalo vacío. Si lo que dijo es el nombre completo de un modelo, es ese, aunque otro se llame igual y algo más. Si no nombró ninguno, vacío.',
    '- medida: el número de la medida que eligió, o 0 si no la ha dicho. No la deduzcas.',
    '- piezas: cuántas unidades de ese producto; 0 si no lo dijo. Los asientos o personas de un modelo son su medida, no las piezas.',
    '- linea: de qué tipo de producto habla, o "". grupo: el tamaño que pidió aunque no elija modelo, o "".',
    ...n.catalogo.lineas.flatMap((l) => [
      `${l.id} = ${l.nombre}${l.palabras?.length ? ` (${l.palabras.join(', ')})` : ''}${lista(l.productos).length ? ':' : ': se cotiza aparte, sin modelos'}`,
      ...lista(l.productos).map((p) => `  ${p.id} = ${p.nombre}${fijo(p) ? '' : ` · ${p.medidas.map((m, i) => `${i + 1}) ${m.nombre}`).join(' ')}`}`),
    ]),
    '</catalogo>',
  ]
}
export const esquemaCatalogo = (n) => ({
  type: 'object', additionalProperties: false, required: ['productos', 'linea', 'grupo'],
  properties: {
    productos: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['producto', 'medida', 'piezas'], properties: { producto: { type: 'string', enum: productos(n).map((p) => p.id) }, medida: { type: 'integer' }, piezas: { type: 'integer' } } } },
    linea: { type: 'string', enum: [...n.catalogo.lineas.map((l) => l.id), ''] },
    grupo: { type: 'string', enum: [...grupos(n), ''] },
  },
})

// Lo que distingue a un modelo: «Roble» en «Mesa Roble». Las palabras de la línea no cuentan.
const palabras = (t) => norm(t).match(/[a-zñ]{3,}|\d+(?:\.\d+)?/g) || []
function propias(p) {
  const comunes = new Set(palabras([p.linea.nombre, ...lista(p.linea.palabras)].join(' ')).flatMap((w) => [w, w.replace(/s$/, ''), w.replace(/es$/, '')]))
  const x = palabras(p.nombre).filter((w) => w.length >= 4 && !comunes.has(w) && !['con', 'para', 'sin', 'set', 'juego'].includes(w))
  return x.length ? x : palabras(p.nombre)
}
// «Malta» es la Malta, no la Malta Redondo; «Malta redonda» sí es la Redondo.
const dicha = (texto, w) => dice(texto, w) || (/[oa]$/.test(w) && dice(texto, w.slice(0, -1) + (w.endsWith('o') ? 'a' : 'o')))
function masExacto(ps, texto) {
  const llenos = ps.filter((p) => propias(p).every((w) => dicha(texto, w)))
  const largo = Math.max(0, ...llenos.map((p) => propias(p).length))
  const mejores = llenos.filter((p) => propias(p).length === largo)
  return mejores.length === 1 && ps.every((p) => p.linea === mejores[0].linea) ? mejores : ps
}
const nombrado = (p, texto) => [...propias(p), ...lista(p.tambien)].some((w) => dice(texto, w))

function medidaDicha(p, m, textoLead, textoAgente) {
  if (norm(textoAgente).includes(norm(m.nombre))) return true // ya se la habíamos enseñado: «la segunda» vale
  const t = norm(textoLead)
  const enTodas = palabras(m.nombre).filter((w) => p.medidas.every((x) => palabras(x.nombre).includes(w)))
  return [...palabras(m.nombre), ...palabras(m.grupo), ...lista(m.dice).map(norm)].filter((w) => !enTodas.includes(w)).some((w) => {
    if (!/^\d/.test(w)) return dice(t, w)
    const letras = Object.entries(NUM).filter(([k, v]) => v === Number(w) && v > 1).map(([k]) => k)
    return [w, ...letras].some((x) => new RegExp(`(^|[^\\d.])${escapa(x)}(?![\\d.]*\\d)`).test(t))
  })
}

// Lo que entendió la IA + lo guardado → el pedido de ahora. Lo que no se puede comprobar no entra.
export function actualizarPedido(previo, crudo, { mensaje, textoLead, textoAgente }, n) {
  const c = crudo && typeof crudo === 'object' ? crudo : {}
  const ps = productos(n)
  const items = []
  const tamano = grupos(n).includes(c.grupo) ? c.grupo : null
  // Dijo «king» y ese modelo tiene una sola king: ya la eligió, aunque lo haya dicho antes.
  const porTamano = (p) => {
    const ms = fijo(p) ? [] : p.medidas.filter((z) => z.grupo && z.grupo === (tamano || previo.grupo) && medidaDicha(p, z, textoLead, ''))
    return ms.length === 1 ? ms[0] : null
  }
  for (const x of lista(c.productos)) {
    const p = ps.find((q) => q.id === x?.producto)
    if (!p || items.some((i) => i.p.id === p.id && i.idx === x.medida) || !nombrado(p, `${textoLead} ${textoAgente}`)) continue
    const antes = previo.items.find((i) => i.p.id === p.id)
    const elegida = fijo(p) ? p.medidas?.[0] || null : p.medidas[Number(x.medida) - 1]
    const m = elegida && (fijo(p) || medidaDicha(p, elegida, textoLead, textoAgente)) ? elegida : antes?.m || porTamano(p)
    const q = Number(x.piezas)
    items.push({ p, m, idx: x.medida, piezas: Number.isInteger(q) && q > 1 && q < 1000 && [mensaje, textoLead].some((t) => cantidadDicha(q, t, n)) ? q : q === 1 ? 1 : antes?.piezas || 1 })
  }
  const linea = deLinea(n, c.linea)
  const grupo = tamano
  if (items.length) return { ped: { items, linea: items[0].p.linea, grupo }, cuales: [] }

  // Nombró «Roble» y hay mesa, silla y banca Roble: se le enseñan, no se adivina.
  // «¿De qué madera son sus muebles?» habla de todo lo que se vende, no de un modelo.
  const general = new Set(palabras(n.negocio.que_vende).flatMap((w) => [w, w.replace(/s$/, ''), w.replace(/es$/, '')]))
  // «Malta de 6» sin decir qué mueble: si solo un tipo viene en ese tamaño, es ese.
  const conTamano = (xs) => { const y = tamano ? xs.filter((p) => lista(p.medidas).some((m) => m.grupo === tamano)) : []; return y.length ? y : xs }
  const cuales = masExacto(conTamano(ps.filter((p) => (!linea || p.linea === linea) && [...propias(p), ...lista(p.tambien)].some((w) => w.length >= 4 && !general.has(w) && dice(mensaje, w)) && !previo.items.some((i) => i.p.id === p.id))), mensaje)
  if (cuales.length === 1) return { ped: { items: [{ p: cuales[0], m: fijo(cuales[0]) ? cuales[0].medidas?.[0] || null : porTamano(cuales[0]), piezas: 1 }], linea: cuales[0].linea, grupo: null }, cuales: [] }
  // Ya había elegido modelo y ahora pregunta por otra cosa: solo cambia si en este mensaje habla de otra línea.
  if (previo.items.length) {
    const otra = linea && !previo.items.some((i) => i.p.linea === linea) && [linea.nombre, ...lista(linea.palabras)].some((w) => dice(mensaje, w) || dice(mensaje, w.replace(/s$/, '')))
    // «¿Y cuáles sí tienen de 8?»: el modelo que eligió no viene en ese tamaño, se le enseñan los que sí.
    const otroTamano = !cuales.length && tamano && (!linea || previo.items[0].p.linea === linea) && previo.items.every((i) => i.p.medidas && !i.p.medidas.some((m) => m.grupo === tamano))
    if (otroTamano) return { ped: previo, cuales: [], consulta: { items: [], linea: previo.items[0].p.linea, grupo } }
    return { ped: previo, cuales: cuales.length <= 8 ? cuales : [], consulta: otra ? { items: [], linea, grupo } : null }
  }
  return { ped: { items: [], linea: linea || previo.linea, grupo: grupo || (linea && linea !== previo.linea ? null : previo.grupo) }, cuales: cuales.length <= 8 ? cuales : [] }
}

// «25 mil», «entre 30 y 40 mil», «$25,000» → el tope en pesos. Si no se entiende, null.
export function topeDicho(t) {
  const s = norm(t).replace(/(\d)[,.](?=\d{3}(?!\d))/g, '$1')
  const mil = /\d\s*(mil|k)\b/.test(s)
  const xs = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number).map((x) => (mil && x < 1000 ? x * 1000 : x)).filter((x) => x >= 1000)
  return xs.length ? Math.max(...xs) : null
}

// ── El precio en palabras ────────────────────────────────────────────────────
const etiqueta = (p, g) => { const m = g && lista(p.medidas).find((x) => x.grupo === g); return m ? `${p.nombre}, ${pesos(m.precio)}` : fijo(p) ? `${p.nombre}, ${pesos(precios(p)[0])}` : `${p.nombre}, desde ${pesos(desde(p))}` }

// Si ya dijo el tamaño («para 8»), solo se enseñan las medidas de ese tamaño.
const delGrupo = (p, g) => { const ms = g ? p.medidas.filter((m) => m.grupo === g) : []; return ms.length ? ms : p.medidas }

// tipo: pedido (total exacto) · medidas (falta elegir) · cuales (nombre repetido) · linea (rango) · accesible
//       cotizar (esa línea no tiene precio de lista) · null (todavía no dice qué busca)
export function cotizarCatalogo(n, ped, { economico = false, cuales = [], tope = null } = {}) {
  const f = { ...FRASES, ...(n.precios.como_se_dice || {}) }
  const sale = (tipo, clave, renglones, montos) => ({ tipo, clave, texto: renglones.join('\n'), montos, bloques: [{ cantidad: null, lineas: montos.map((total) => ({ total, unitario: total })) }] })
  const montosDe = (t) => t.match(/\$[\d,]+(?:\.\d{2})?/g) || []
  const con = (tipo, clave, renglones) => sale(tipo, clave, renglones, montosDe(renglones.join(' ')))

  if (economico) {
    const i = ped.items[0]
    const l = i?.p.linea || ped.linea
    const g = i?.m?.grupo || ped.grupo
    const tope = i ? (i.m?.precio ?? desde(i.p)) : Infinity
    const valor = (p) => lista(p.medidas).find((m) => m.grupo === g)?.precio ?? (g ? null : desde(p))
    const ops = lista(l?.productos).map((p) => ({ p, v: valor(p) })).filter((x) => x.v != null && x.v < tope && x.p.id !== i?.p.id).sort((a, b) => a.v - b.v).slice(0, 2)
    if (!ops.length) return null
    return con('accesible', `eco-${l.id}-${norm(g || '').replace(/\W+/g, '')}`, [llenar(f.accesible, { opciones: ops.map(({ p }) => etiqueta({ ...p }, g)).join('; ') })])
  }
  if (cuales.length > 1) return con('cuales', `cual-${cuales.map((p) => p.id).join('+')}`, [llenar(f.cuales, { opciones: cuales.map((p) => etiqueta(p)).join('; ') })])
  if (ped.items.length) {
    const total = totalDe(ped)
    const clave = ped.items.map((i) => `${i.p.id}${i.m ? `.${lista(i.p.medidas).indexOf(i.m) + 1}` : ''}${i.piezas > 1 ? `x${i.piezas}` : ''}`).join('+') + (total == null && ped.grupo ? `-${norm(ped.grupo).replace(/\W+/g, '')}` : '')
    const renglones = ped.items.map((i) => (completo(i)
      ? llenar(i.piezas > 1 ? f.varias : f.una, { nombre: nombrar(i), piezas: i.piezas, unitario: pesos(unitario(i)), total: pesos(Math.round(unitario(i) * i.piezas * 100) / 100) })
      : llenar(f.medidas, { nombre: i.p.nombre, opciones: delGrupo(i.p, ped.grupo).map((m) => `${m.nombre}, ${pesos(m.precio)}`).join('; ') })))
    if (total != null && ped.items.length > 1) renglones.push(llenar(f.total, { total: pesos(total) }))
    return con(ped.items.every(completo) ? 'pedido' : 'medidas', clave, renglones)
  }
  const l = ped.linea
  if (!l) return null
  if (!lista(l.productos).length) return { tipo: 'cotizar', clave: `linea-${l.id}`, respuesta: l.respuesta }
  const g = ped.grupo
  const ops = l.productos.map((p) => ({ p, v: g ? lista(p.medidas).find((m) => m.grupo === g)?.precio : desde(p), hasta: g ? lista(p.medidas).filter((m) => m.grupo === g).at(-1)?.precio : Math.max(...precios(p)) })).filter((x) => x.v != null).sort((a, b) => a.v - b.v)
  if (!ops.length) return cotizarCatalogo(n, { ...ped, grupo: null })
  // Dijo cuánto piensa gastar: se enseñan los que sí caben, no todo el rango.
  const caben = tope ? ops.filter((x) => x.v <= tope) : []
  if (caben.length) return con('linea', `linea-${l.id}${g ? `-${norm(g).replace(/\W+/g, '')}` : ''}-t${tope}`, [llenar(f.presupuesto, { opciones: caben.slice(-3).map(({ p }) => etiqueta(p, g)).join('; ') })])
  const muestra = ops.length <= 3 ? ops : [ops[0], ops[Math.floor(ops.length / 2)], ops.at(-1)]
  const [min, max] = [ops[0].v, Math.max(...ops.map((x) => x.hasta))]
  return con('linea', `linea-${l.id}${g ? `-${norm(g).replace(/\W+/g, '')}` : ''}`, [
    ...(min === max ? [] : [llenar(f.linea, { nombre: l.nombre + (g ? ` (${g})` : ''), desde: pesos(min), hasta: pesos(max) })]),
    llenar(min === max ? '{opciones}.' : f.ejemplos, { opciones: muestra.map(({ p }) => etiqueta(p, g)).join('; ') }),
  ])
}

// Lo que la IA puede contar de lo que eligió, y dónde verlo. Sale del catálogo, no de su memoria.
export const detalles = (ped, cuales = []) => (ped.items.length ? ped.items.map((i) => i.p) : cuales.length === 1 ? cuales : []).filter((p) => p.detalle || p.linea.detalle).map((p) => `${p.nombre}: ${[p.detalle, p.linea.detalle].filter(Boolean).join(' ')}`)
// Qué modelos hay de esa línea y en qué medidas, sin precios. Así no dice «no tengo ese dato».
export const opcionesDeLinea = (ped) => (!lista(ped.linea?.productos).length ? [] : [`${ped.linea.nombre} que hay: ${ped.linea.productos.map((p) => p.nombre + (fijo(p) ? '' : ` (${p.medidas.map((m) => m.nombre).join('; ')})`)).join(' · ')}`])
// Modelos que nombró en este mensaje sin elegirlos («¿en qué se diferencia del Pino?»): también se sabe cómo son.
export const nombradosEn = (ped, mensaje, n) => productos(n).filter((p) => p.linea === ped.linea && !ped.items.some((i) => i.p.id === p.id) && propias(p).every((w) => dicha(mensaje, w))).slice(0, 3)
export const enlaces = (n, ped) => unir([...new Set((ped.items.length ? ped.items.map((i) => i.p.enlace) : [ped.linea?.enlace]).filter(Boolean))]) || n.catalogo.enlace || ''

// Un modelo que no existe: «Comedor Versalles». Se compara con lo que dijo la persona, el catálogo y el
// nombre del negocio («Bicis Norte» no es un modelo).
export function modelosInventados(texto, conocido, n) {
  const cabezas = [...new Set(productos(n).map((p) => p.nombre.split(' ')[0]))]
  const existen = norm(productos(n).map((p) => p.nombre).join(' ') + ` ${n.negocio.nombre} ${conocido}`)
  return [...texto.matchAll(new RegExp(`\\b(${cabezas.map(escapa).join('|')})s?\\s+(\\p{Lu}[\\p{L}]{3,})`, 'giu'))].filter((x) => /^\p{Lu}/u.test(x[2]) && !dice(existen, x[2])).map((x) => `${x[1]} ${x[2]}`)
}

export function validarCatalogo(n, falla) {
  const a = 'catalogo.yaml'
  if (!lista(n.catalogo?.lineas).length) falla(a, 'falta la lista «lineas»')
  const ids = new Set(), nombres = new Set()
  const unico = (x, que) => {
    if (!/^[a-z0-9-]+$/.test(x?.id || '')) falla(a, `${que} «${x?.nombre || x?.id}»: «id» va en minúsculas, con guiones y sin espacios`)
    if (!x.nombre || /[;()]/.test(x.nombre)) falla(a, `«${x.id}»: falta «nombre», o lleva paréntesis o punto y coma`)
    if (ids.has(x.id) || nombres.has(norm(x.nombre))) falla(a, `«${x.nombre}» está repetido`)
    ids.add(x.id); nombres.add(norm(x.nombre))
  }
  for (const l of n.catalogo.lineas) {
    unico(l, 'la línea')
    if (!lista(l.productos).length && !l.respuesta) falla(a, `«${l.id}»: sin productos necesita «respuesta» (qué se contesta cuando preguntan el precio)`)
    for (const p of lista(l.productos)) {
      unico(p, 'el producto')
      if (!!p.medidas === (p.precio != null)) falla(a, `«${p.nombre}»: pon «precio» o «medidas», solo uno`)
      for (const m of p.medidas || [p]) if (!(m.precio > 0)) falla(a, `«${p.nombre}»: falta un precio`)
      const vistas = new Set()
      for (const m of lista(p.medidas)) { if (!m.nombre || /[;()]/.test(m.nombre) || vistas.has(norm(m.nombre))) falla(a, `«${p.nombre}»: una medida no tiene nombre, está repetida o lleva paréntesis`); vistas.add(norm(m.nombre)) }
      // Un cero de más se nota: una medida que cuesta 5 veces lo que otra del mismo modelo.
      if (p.medidas && Math.max(...precios(p)) > 5 * Math.min(...precios(p)) && !p.precio_confirmado) falla(a, `«${p.nombre}»: una medida cuesta más de 5 veces que otra. Si está bien, agrega «precio_confirmado: true»`)
    }
  }
}
