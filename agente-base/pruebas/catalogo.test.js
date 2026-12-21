// «modo: catalogo»: muchos modelos con medidas. Sin IA y sin costo.
import { revisar } from '../motor/revisar.js'
import { totalDe } from '../motor/catalogo.js'
import { llenar } from '../motor/util.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { cargarNegocio } from '../motor/cargar.js'
import { responder } from '../motor/index.js'
import { iaSimulada } from '../motor/ia.js'
import { instruccionesEntender, esquemaEntender } from '../motor/entender.js'
import { leerPedido, derivados, modelosInventados, topeDicho } from '../motor/catalogo.js'
import { cotizar } from '../motor/precios.js'
import { carpetaCatalogo } from './catalogo-de-prueba/cambios.mjs'

const n = cargarNegocio(carpetaCatalogo())
const AHORA = '2026-12-16T17:00:00Z'
const cat = (productos = [], linea = '', grupo = '') => ({ productos: productos.map(([producto, medida = 0, piezas = 0]) => ({ producto, medida, piezas })), linea, grupo })
const hablar = (mensaje, caso = {}, extra = {}) => responder({ lead: {}, conversacion: [], mensaje, ahora: AHORA, con_traza: true, ...extra }, { ia: iaSimulada(caso), negocio: n })
const todo = (s) => s.mensajes.join('\n')
const YA = { nombre: 'Ana', tipo_evento: 'familiar' }

test('un modelo con su medida: precio exacto', async () => {
  const s = await hablar('¿cuánto cuesta la Sierra rodada 29?', { catalogo: cat([['bici-sierra', 2]]), situaciones: ['pregunta_precio'] })
  assert.ok(todo(s).includes('Bici Sierra (Rodada 29): $9,900.')); assert.deepEqual(s.revision, [])
  assert.equal(s.guardar.pedido, 'Bici Sierra (Rodada 29)'); assert.equal(s.guardar.total, 9900); assert.equal(s.guardar.linea, 'bicicletas')
})
test('sin medida: enseña las que hay y la pregunta; al elegir, da el total', async () => {
  const s = await hablar('me gusta la bici Sierra', { catalogo: cat([['bici-sierra', 1]]) }, { lead: YA })
  assert.ok(todo(s).includes('Bici Sierra: Rodada 26, $8,900; Rodada 29, $9,900.')); assert.equal(s.guardar.total, undefined)
  assert.deepEqual(s.traza.plan.preguntar, ['medida'])
  const conversacion = [{ emisor: 'lead', texto: 'me gusta la bici Sierra' }, { emisor: 'agente', texto: todo(s) }]
  const d = await hablar('la segunda', { catalogo: cat([['bici-sierra', 2]]) }, { lead: { ...YA, ...s.guardar }, conversacion })
  assert.equal(d.guardar.total, 9900); assert.ok(todo(d).includes('$9,900'))
})
test('varias piezas y varios productos: desglose y total hecho por el código', async () => {
  const s = await hablar('quiero 2 bici Sierra rodada 26 y tres cascos Lince', { catalogo: cat([['bici-sierra', 1, 2], ['casco-lince', 0, 3]]) })
  assert.ok(todo(s).includes('2 × Bici Sierra (Rodada 26): $17,800 ($8,900 cada una)')); assert.ok(todo(s).includes('3 × Casco Lince: $3,600')); assert.ok(todo(s).includes('Total: $21,400.'))
  assert.equal(s.guardar.pedido, 'Bici Sierra (Rodada 26) x2; Casco Lince x3')
  assert.deepEqual(derivados(leerPedido(s.guardar.pedido, n)).total, 21400)
})
test('lo que la IA inventó no entra: ni modelo, ni medida, ni piezas', async () => {
  const s = await hablar('mira esta foto', { catalogo: cat([['bici-sierra', 2, 5]]) })
  assert.equal(s.guardar.pedido, undefined); assert.ok(!todo(s).includes('$'))
  const p = await hablar('la plegable', { catalogo: cat([['bici-plegable', 0, 80]]) }); assert.equal(p.guardar.pedido, 'Bici Plegable')
})
test('un nombre que está en dos líneas no se adivina: se enseñan las dos', async () => {
  const s = await hablar('precio de la Sierra', { catalogo: cat(), situaciones: ['pregunta_precio'] })
  assert.ok(todo(s).includes('Bici Sierra, desde $8,900; Casco Sierra, $950')); assert.equal(s.guardar.pedido, undefined)
})
test('solo dijo la línea: rango real, con ejemplos; y con tamaño, solo los de ese tamaño', async () => {
  const s = await hablar('¿qué precio tienen las bicis?', { catalogo: cat([], 'bicicletas'), situaciones: ['pregunta_precio'] })
  assert.ok(todo(s).includes('Bicicletas: desde $5,900 hasta $9,900')); assert.equal(s.guardar.pedido, 'Bicicletas')
  const g = await hablar('bicis rodada 29', { catalogo: cat([], 'bicicletas', 'rodada 29'), situaciones: ['pregunta_precio'] })
  assert.ok(todo(g).includes('desde $6,500 hasta $9,900')); assert.ok(!todo(g).includes('Plegable'))
})
test('una línea sin precio de lista se pasa a cotizar, sin montos', async () => {
  const s = await hablar('¿cuánto por el servicio?', { catalogo: cat([], 'taller'), situaciones: ['pregunta_precio'] })
  assert.match(todo(s), /se cotiza al revisar la bici; te lo confirma la pastelera/); assert.ok(!todo(s).includes('$')); assert.deepEqual(s.revision, [])
})
test('«está caro»: ofrece opciones más baratas del mismo tamaño', async () => {
  const s = await hablar('está caro', { situaciones: ['le_parece_caro'], catalogo: cat() }, { lead: { ...YA, pedido: 'Bici Sierra (Rodada 29)', agente_pasos: 'saludo,valor,precio:bici-sierra.2' } })
  assert.ok(todo(s).includes('Bici Urbana, $6,500')); assert.ok(!todo(s).includes('Plegable')); assert.equal(s.guardar.pedido, undefined)
  const b = await hablar('está caro', { situaciones: ['le_parece_caro'], catalogo: cat() }, { lead: { ...YA, pedido: 'Bici Urbana (Rodada 26)', agente_pasos: 'saludo,valor,precio:bici-urbana.1' } })
  assert.equal(b.traza.plan.precio, null); assert.match(b.traza.plan.objetivo, /más accesible/)
})
test('cambiar de modelo borra la medida anterior; un «ok» no borra nada', async () => {
  const lead = { ...YA, pedido: 'Bici Sierra (Rodada 29)', medida: 'Rodada 29', modelo: 'Bici Sierra', total: 9900, linea: 'bicicletas', agente_pasos: 'saludo,valor,precio:bici-sierra.2' }
  const s = await hablar('mejor la Urbana', { catalogo: cat([['bici-urbana']]) }, { lead }); assert.equal(s.guardar.medida, null); assert.equal(s.guardar.total, null); assert.ok(todo(s).includes('$5,900'))
  const o = await hablar('ok', { catalogo: cat() }, { lead }); assert.equal(o.guardar.pedido, undefined); assert.equal(o.traza.plan.precio, null)
})
test('ya eligió y pregunta por otra línea: se contesta sin perder su pedido', async () => {
  const lead = { ...YA, pedido: 'Bici Sierra (Rodada 29)', agente_pasos: 'saludo,valor,precio:bici-sierra.2' }
  const s = await hablar('¿y cascos?', { catalogo: cat([], 'cascos') }, { lead })
  assert.ok(todo(s).includes('Cascos: desde $950 hasta $1,200')); assert.ok(!('pedido' in s.guardar))
})
test('el total sirve para calificar', async () => {
  const s = await hablar('4 bici Sierra rodada 29', { catalogo: cat([['bici-sierra', 2, 4]]) }); assert.equal(s.estatus, 'caliente')
})
test('un modelo que no existe no sale', async () => {
  assert.deepEqual(modelosInventados('Te recomiendo la Bici Relámpago o la Bici Urbana', '', n), ['Bici Relámpago'])
  assert.deepEqual(modelosInventados('La Bici Cometa no la manejamos', '¿tienen la cometa?', n), [])
  assert.deepEqual(modelosInventados('Gracias por escribir a Bici Boreal', '', { ...n, negocio: { ...n.negocio, nombre: 'Bici Boreal' } }), [])
})
test('el catálogo va en las instrucciones sin precios, y en el esquema', () => {
  const t = instruccionesEntender(n, Date.parse(AHORA)); assert.ok(t.includes('bici-sierra = Bici Sierra · 1) Rodada 26 2) Rodada 29')); assert.ok(!t.includes('8900')); assert.ok(!/- (pedido|total|linea): /.test(t.split('<situaciones>')[0]))
  assert.ok(esquemaEntender(n).required.includes('catalogo'))
})
test('un catálogo mal escrito dice cuál producto', () => {
  const roto = (a, b) => () => cargarNegocio(carpetaCatalogo((x) => x.replace(a, b)))
  assert.throws(roto('grupo: rodada 29, precio: 9900', 'grupo: rodada 29, precio: 99000'), /Bici Sierra.*5 veces/)
  assert.throws(roto('nombre: Casco Lince', 'nombre: Casco Sierra'), /Casco Sierra.*repetido/)
  assert.throws(roto(/respuesta: .*\n/, '\n'), /taller.*respuesta/)
})
test('si ya dijo el tamaño, solo se enseñan las medidas de ese tamaño', async () => {
  const s = await hablar('¿cuánto cuesta la Sierra en rodada 29?', { catalogo: cat([['bici-sierra', 0]], 'bicicletas', 'rodada 29'), situaciones: ['pregunta_precio'] })
  assert.ok(todo(s).includes('$9,900')); assert.ok(!todo(s).includes('$8,900'))
})
test('una palabra que describe todo lo que se vende no es un modelo', async () => {
  const otro = { ...n, negocio: { ...n.negocio, que_vende: 'bicis plegables y de montaña' } }
  const s = await responder({ lead: {}, conversacion: [], mensaje: '¿sus bicis son plegables?', ahora: AHORA }, { ia: iaSimulada({}), negocio: otro })
  assert.ok(!todo(s).includes('$7,400'))
})
test('dijo el tamaño antes y luego el modelo: no se le vuelve a preguntar', async () => {
  const s = await hablar('¿y la Sierra?', { catalogo: cat([['bici-sierra', 0]], 'bicicletas') }, { lead: { ...YA, pedido: 'Bicicletas (rodada 29)' }, conversacion: [{ emisor: 'lead', texto: 'busco una rodada 29' }] })
  assert.equal(s.guardar.total, 9900)
})

test('el tamaño dicho antes se recuerda aunque la IA no reconozca el modelo', async () => {
  const conversacion = [{ emisor: 'lead', texto: 'busco bici rodada 29' }, { emisor: 'agente', texto: '¿Cuál te gustó?' }]
  const s = await hablar('¿la Urbana qué incluye?', { catalogo: cat() }, { lead: { ...YA, pedido: 'Bicicletas (rodada 29)', linea: 'bicicletas' }, conversacion })
  assert.match(s.guardar.pedido, /Bici Urbana \(.*29/); assert.ok(s.guardar.total > 0)
})

// ── Salieron de 50 pláticas simuladas (dic 2026) ─────────────────────────────
const conRedonda = () => { const m = structuredClone(n); const l = m.catalogo.lineas.find((x) => x.id === 'bicicletas'); l.productos.push({ ...structuredClone(l.productos.find((p) => p.id === 'bici-sierra')), id: 'bici-sierra-dorado', nombre: 'Bici Sierra Dorado' }); return m }
const con = (negocio, mensaje, caso, extra = {}) => responder({ lead: YA, conversacion: [], mensaje, ahora: AHORA, con_traza: true, ...extra }, { ia: iaSimulada(caso), negocio })

test('un nombre completo gana a otro que se llama igual y algo más', async () => {
  const m = conRedonda()
  const vacio = { catalogo: cat([], 'bicicletas'), situaciones: ['pregunta_precio'] }
  assert.match((await con(m, '¿cuánto la bici Sierra?', vacio)).guardar.pedido, /^Bici Sierra(?! Dorado)/)
  assert.match((await con(m, '¿cuánto la bici Sierra dorada?', vacio)).guardar.pedido, /^Bici Sierra Dorado/)
})

test('dijo su presupuesto: se enseñan los que caben, no todo el rango', async () => {
  assert.equal(cotizar(n, { pedido: 'Bicicletas', presupuesto: 'unos 6 mil' }).texto, 'Dentro de ese presupuesto: Bici Urbana, desde $5,900.')
  assert.match(cotizar(n, { pedido: 'Bicicletas', presupuesto: '2 mil' }).texto, /hasta/) // nada cabe: el rango de siempre
  assert.deepEqual(['25 mil', 'entre 30 y 40 mil', '$25,000', 'poquito', 'para 6'].map(topeDicho), [25000, 40000, 25000, null, null])
})

test('«está caro» con otras opciones: pregunta cuál le gustó aunque ya tuviera modelo', async () => {
  const s = await hablar('está caro', { situaciones: ['le_parece_caro'], catalogo: cat() }, { lead: { ...YA, pedido: 'Bici Sierra (Rodada 29)', agente_pasos: 'saludo,valor,precio:bici-sierra.2' } })
  assert.deepEqual(s.traza.plan.preguntar, ['modelo'])
})

test('«está caro» sin haber visto precios ni dicho qué busca: no ofrece ni dice que ya es lo más accesible', async () => {
  const s = await hablar('¿por qué más caro que en otra tienda?', { situaciones: ['le_parece_caro'], catalogo: cat() }, { lead: YA })
  assert.doesNotMatch(s.traza.plan.objetivo, /más accesible/)
})

test('«saluda_al_entregar»: también se presenta si pasa a una persona desde el primer mensaje', async () => {
  const entrega = n.situaciones.find((x) => x.accion === 'entregar' && x.inmediata && !x.la_detecta_el_codigo).id
  const m = { ...n, secuencia: { ...n.secuencia, saluda_al_entregar: true } }
  const saludo = n.textos.saludo.slice(0, 5)
  assert.ok((await con(m, 'hola', { situaciones: [entrega], catalogo: cat() })).mensajes[0].startsWith(saludo))
  assert.ok(!(await con(n, 'hola', { situaciones: [entrega], catalogo: cat() })).mensajes[0].startsWith(saludo))
})

test('«contesta_al_entregar»: la duda que sí sabemos se contesta antes de pasarla', async () => {
  const entrega = n.situaciones.find((x) => x.accion === 'entregar' && x.inmediata && !x.la_detecta_el_codigo).id
  const q = n.preguntas.find((x) => x.responde && !/\{/.test(x.responde))
  const m = { ...n, secuencia: { ...n.secuencia, contesta_al_entregar: true } }
  const caso = { situaciones: [entrega, `pregunta_${q.id}`], catalogo: cat() }
  assert.ok(todo(await con(m, 'hola', caso)).includes(q.responde))
  assert.ok(!todo(await con(n, 'hola', caso)).includes(q.responde))
})

test('una línea sin modelos (taller, cocinas) nunca pregunta cuál modelo', async () => {
  const s = await hablar('¿cuánto cuesta una reparación?', { catalogo: cat([], 'taller'), situaciones: ['pregunta_precio'] }, { lead: YA })
  assert.ok(!s.traza.plan.preguntar.some((k) => ['modelo', 'medida'].includes(k)))
})

test('si se despide y ya tocaba pasarla, se pasa aunque falte un dato', async () => {
  const cierra = { id: 'adios', descripcion: 'Se despide.', prioridad: 1, accion: 'instruccion', instruccion: 'Despídete.', sin_preguntar: true }
  const entrega = n.situaciones.find((x) => x.accion === 'entregar' && !x.inmediata && !x.la_detecta_el_codigo) || { id: 'visita_x', descripcion: 'Va a ir.', prioridad: 80, accion: 'entregar', pide: ['nombre'], texto: 'entrega' }
  const m = { ...n, situaciones: [...n.situaciones.filter((x) => x.id !== entrega.id), entrega, cierra] }
  const s = await con(m, 'gracias, nos vemos', { situaciones: [entrega.id, 'adios'], catalogo: cat() })
  assert.equal(s.ruta, 'entregar')
})

test('«da_precio» al pasar a una persona: se lleva el precio de lo que pidió, una sola vez', async () => {
  const x = { id: 'aparta_x', descripcion: 'Quiere apartarla.', prioridad: 95, accion: 'entregar', inmediata: true, texto: 'entrega', da_precio: true }
  const m = { ...n, situaciones: [...n.situaciones, x] }
  const lead = { ...YA, pedido: 'Bici Sierra (Rodada 29)' }
  const caso = { situaciones: ['aparta_x'], catalogo: cat() }
  const con1 = await con(m, 'la quiero', caso, { lead })
  assert.match(todo(con1), /\$/)
  const ya = await con(m, 'la quiero', caso, { lead: { ...lead, agente_pasos: 'saludo,valor,precio:bici-sierra.2' } })
  assert.doesNotMatch(todo(ya), /\$/)
})

test('«con_monto»: no pregunta si le acomoda el precio de algo que se cotiza', async () => {
  const k = 'comodo_x'
  const m = { ...n, ficha: { ...n.ficha, campos: [...n.ficha.campos, { id: k, pregunta: '¿Te acomoda?', solo_despues_de_precio: 'con_monto' }] }, secuencia: { ...n.secuencia, siempre_primero: [k] } }
  const s = await con(m, '¿cuánto cuesta una reparación?', { catalogo: cat([], 'taller'), situaciones: ['pregunta_precio'] }, { lead: YA })
  assert.ok(!s.traza.plan.preguntar.includes(k))
})

test('{tú|usted}: los textos del negocio cambian según cómo hable la persona', () => {
  assert.equal(llenar('{Te|Le} esperamos, {nombre}.', { nombre: 'Ana' }), 'Te esperamos, Ana.')
  assert.equal(llenar('{Te|Le} esperamos, {nombre}.', { nombre: 'Ana', usted: true }), 'Le esperamos, Ana.')
})

test('«entrega_natural»: el cierre lo escribe la IA; si pregunta o no dice quién sigue, sale el texto del negocio', async () => {
  const x = { id: 'pasa_x', descripcion: 'Pasa.', prioridad: 95, accion: 'entregar', inmediata: true, texto: 'entrega' }
  const m = { ...n, secuencia: { ...n.secuencia, entrega_natural: true }, situaciones: [...n.situaciones, x] }
  const caso = { situaciones: ['pasa_x'], catalogo: cat() }
  const bien = await con(m, 'gracias', { ...caso, redacta: [['Va, una persona del equipo te sigue ayudando por aquí.']] }, { lead: YA })
  assert.equal(bien.ruta, 'entregar'); assert.match(todo(bien), /^Va, una persona/)
  const mal = await con(m, 'gracias', { ...caso, redacta: [['¿Algo más?'], ['¿Algo más?']] }, { lead: YA })
  assert.equal(mal.ruta, 'entregar'); assert.doesNotMatch(todo(mal), /Algo más/)
  const fija = await con({ ...m, situaciones: [...n.situaciones, { ...x, texto_fijo: true }] }, 'gracias', { ...caso, redacta: [['No debe salir, equipo.']] }, { lead: YA })
  assert.doesNotMatch(todo(fija), /No debe salir/)
})

test('estilo: pide otra versión si suena a sistema, pero nunca manda el respaldo por eso', async () => {
  const m = { ...n, negocio: { ...n.negocio, estilo: { evitar: ['tomo nota'] } } }
  const s = await con(m, 'hola', { catalogo: cat(), redacta: [['Hola, tomo nota. ¿Con quién hablo?'], ['Hola, tomo nota otra vez. ¿Con quién hablo?']] })
  assert.ok(!s.revision.some((x) => /respaldo/.test(x)))
})

test('comparar dos modelos del mismo tipo no los suma; pedir varias piezas sí', () => {
  const [a, b] = n.catalogo.lineas.find((l) => l.productos?.length > 1).productos
  const it = (p, piezas = 1) => ({ p, m: p.medidas?.[0] || null, piezas })
  assert.equal(totalDe({ items: [it(a), it(b)] }), null)
  assert.ok(totalDe({ items: [it(a, 2), it(b)] }) > 0)
})

test('«tambien_vale»: contestar «sí, ese día abrimos» cuenta como respuesta; no contestar, no', () => {
  const r = 'La tienda abre de lunes a sábado de 10:00 a 20:00.'
  const plan = { respuestas: [r], respuestas_libres: [r], no_preguntar: [], tambien_vale: { [r]: ['abrimos'] } }
  const falta = (m) => revisar([m], plan, n).some((f) => f.includes('Te faltó contestar'))
  assert.equal(falta('Sí, el jueves abrimos.'), false)
  assert.equal(falta('Qué bueno que vienes.'), true)
})
