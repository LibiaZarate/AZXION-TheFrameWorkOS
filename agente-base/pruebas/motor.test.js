// Pruebas del motor. Usan un negocio armado aquí mismo, para que sigan pasando
// aunque cambies negocio/. Sin IA y sin costo.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, cpSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cargarNegocio, leerYaml } from '../motor/cargar.js'
import { responder, seguimiento } from '../motor/index.js'
import { iaSimulada, iaOpenRouter } from '../motor/ia.js'
import { cotizar, montosEn } from '../motor/precios.js'
import { cantidadDicha, cantidadReal, nombreDicho } from '../motor/verificar.js'
import { opcionesHorario } from '../motor/decidir.js'
import { bloqueFijo } from '../motor/redactar.js'
import { esquemaEntender } from '../motor/entender.js'
import { atender } from '../api/agente.js'
import handler from '../api/agente.js'

const FIJO = fileURLToPath(new URL('./negocio-de-prueba/', import.meta.url))
const n = cargarNegocio(FIJO)
const AHORA = '2026-12-16T17:00:00Z'
const hablar = (mensaje, caso = {}, extra = {}) => { const ia = iaSimulada(caso); return responder({ lead: {}, conversacion: [], mensaje, ahora: AHORA, con_traza: true, ...extra }, { ia, negocio: n }).then((s) => ({ ...s, ia })) }
const todo = (s) => s.mensajes.join('\n')

test('precios: escalones, mínimo y ejemplo', () => {
  assert.equal(cotizar(n, { cantidad: 49 }).bloques[0].lineas[0].total, '$2,205')
  assert.equal(cotizar(n, { cantidad: 50 }).bloques[0].lineas[0].total, '$2,000')
  assert.equal(cotizar(n, { cantidad: 10 }).tipo, 'minimo')
  assert.equal(cotizar(n, { cantidad: 25, tipo_evento: 'empresa' }).bloques[0].cantidad, 30)
  assert.equal(cotizar(n, {}).tipo, 'ejemplo')
})
test('montos: los encuentra con signo y con la palabra pesos', () => {
  assert.deepEqual(montosEn('son $2,000 o 1,500 pesos, no 50 personas'), [2000, 1500])
  assert.deepEqual(montosEn('cuesta 2000 pesos y $12.50'), [12.5, 2000])
})
test('cantidad: solo si la persona la escribió', () => {
  for (const [v, t] of [[50, 'somos como 50'], [24, 'quiero 2 docenas'], [6, 'media docena'], [1200, 'serían 1,200 porciones'], [30, 'unas treinta personas'], [1, 'solo uno']]) assert.ok(cantidadDicha(v, t, n), `${v} en «${t}»`)
  for (const [v, t] of [[80, 'mira esta imagen'], [500, 'la de 500 ml'], [500, 'tengo $500'], [20, 'es el 20 de diciembre'], [5, 'a las 5 pm'], [2000, 'me ofrecieron 2000 pesos'], [3, 'lo quiero en 3 días']]) assert.ok(!cantidadDicha(v, t, n), `${v} en «${t}»`)
  assert.ok(nombreDicho('Ana', 'soy Ana')); assert.ok(!nombreDicho('Ana', 'es para mañana'))
})
test('cantidad: «20 paquetes» de 10 son 200, nunca 20', () => {
  const p = { ...n, precios: { ...n.precios, unidad: { uno: 'pieza', varios: 'piezas', otras: ['anillos', 'aretes'] }, empaques: { paquete: 10 } } }
  const real = (v, ...t) => cantidadReal(v, t, p)
  assert.equal(real(20, '20 paquetes de aretes'), 200); assert.equal(real(200, '20 paquetes'), 200); assert.equal(real(3, 'tres docenas'), 36)
  assert.equal(real(20, 'mejor 20 piezas', 'mejor 20 piezas | 20 paquetes'), 20); assert.equal(real(1, 'solo quiero un anillo'), 1); assert.equal(real(80, 'mira esta foto'), null)
})
test('si el valor venía después del precio, se mueve y no se repite', async () => {
  const s = await hablar('precio para 50', { dijo: { cantidad: 50 }, situaciones: ['pregunta_precio'], redacta: [['¡Hola! Para 50 porciones: Pastel clásico, $2,000; Pastel con relleno premium, $2,750.\nHacemos cada pastel desde cero, con el diseño que imaginas y el relleno que elijas.\n¿Con quién tengo el gusto?']] })
  assert.equal(todo(s).match(/desde cero/g).length, 1); assert.match(todo(s), /^¡Hola! Hacemos/); assert.ok(todo(s).indexOf('desde cero') < todo(s).indexOf('$2,000'))
})
test('si el paso ya no tiene pregunta, toma la del siguiente; y sabe quedarse callado', async () => {
  const lead = { nombre: 'Ana', tipo_evento: 'familiar', agente_pasos: 'saludo,valor' }
  assert.deepEqual((await hablar('para 60', { dijo: { cantidad: 60 } }, { lead })).traza.plan.preguntar, ['fecha_evento'])
  assert.deepEqual((await hablar('lo voy a pensar', { situaciones: ['lo_va_a_pensar'] }, { lead })).traza.plan.preguntar, [])
})
test('avisa si una coma cortó un texto', () => assert.throws(() => leerYaml('- { persona: Hola, quiero informes }', 'x'), /quiero informes.*comillas/))
test('un dato inventado por la IA no se guarda', async () => {
  const s = await hablar('mira esta foto', { dijo: { cantidad: 80, nombre: 'Carlos' } })
  assert.equal(s.guardar.porciones, undefined); assert.equal(s.guardar.nombre, undefined)
})
test('el valor va antes del precio, y se arregla sin pagar otra llamada', async () => {
  const s = await hablar('precio para 50', { dijo: { cantidad: 50 }, situaciones: ['pregunta_precio'], redacta: [['Para 50 porciones: Pastel clásico, $2,000; Pastel con relleno premium, $2,750. ¿Con quién tengo el gusto?']] })
  assert.ok(todo(s).indexOf('desde cero') >= 0 && todo(s).indexOf('desde cero') < todo(s).indexOf('$2,000')); assert.equal(s.ia.llamadas.redactar, 1)
})
test('un monto inventado no sale: dos intentos y texto de respaldo', async () => {
  const s = await hablar('precio para 50', { dijo: { cantidad: 50 }, situaciones: ['pregunta_precio'], redacta: [['Te sale en $999'], ['Te sale en 999 pesos']] })
  assert.ok(!todo(s).includes('999')); assert.ok(todo(s).includes('$2,000')); assert.ok(s.revision.some((x) => x.includes('respaldo')))
})
test('lo prohibido no sale', async () => {
  const s = await hablar('hola', { redacta: [['¡Hola! Te doy un descuento. ¿Con quién tengo el gusto?']] })
  assert.ok(!/descuento/.test(todo(s))); assert.match(s.revision[0], /descuentos/)
})
test('no repite una pregunta ya contestada ni insiste con las de una vez', async () => {
  const s = await hablar('ok', {}, { lead: { nombre: 'Ana', agente_pasos: 'saludo,valor,preg:tipo_evento' } })
  assert.ok(!s.traza.plan.preguntar.includes('nombre')); assert.ok(!s.traza.plan.preguntar.includes('tipo_evento'))
})
test('el precio no se repite, pero sí cambia si cambia la cantidad', async () => {
  const lead = { nombre: 'Ana', porciones: 50, tipo_evento: 'familiar', agente_pasos: 'saludo,valor,precio:50' }
  assert.equal((await hablar('ok, gracias', {}, { lead })).traza.plan.precio, null)
  assert.ok(todo(await hablar('mejor para 60', { dijo: { cantidad: 60 } }, { lead })).includes('$2,400'))
})
test('pasa a una persona con su nota, y después se calla', async () => {
  const s = await hablar('quiero hablar con alguien', { situaciones: ['pide_persona'] })
  assert.equal(s.ruta, 'entregar'); assert.match(s.entrega.nota, /Nombre: —/); assert.equal(s.ia.llamadas.redactar, 0)
  const d = await hablar('¿hola?', {}, { lead: s.guardar })
  assert.equal(d.ruta, 'ya_entregado'); assert.equal(d.ia.llamadas.entender, 0)
})
test('una queja lleva su disculpa aunque también pida a una persona', async () => { assert.match(todo(await hablar('llegó mal, pásame a alguien', { situaciones: ['queja', 'pide_persona'] })), /Lamento/) })
test('no repite con otras palabras lo que ya dijo el texto inicial', async () => {
  const s = await hablar('¿eres un robot?', { situaciones: ['pregunta_si_es_bot'], redacta: [['Sí, soy la asistente virtual de Pastelería Ejemplo. ¿Con quién tengo el gusto?']] })
  assert.match(s.revision[0], /No repitas esto/); assert.equal(todo(s).match(/asistente virtual/g).length, 1)
})
const con = (cambios) => ({ ...n, precios: { ...n.precios, ...cambios } })
const hablarCon = (negocio, mensaje, caso, lead = {}) => responder({ lead, conversacion: [], mensaje, ahora: AHORA, con_traza: true }, { ia: iaSimulada(caso), negocio })
test('sirve para servicios con lista de precios fijos', async () => {
  const lista = con({ modo: 'lista', opciones: [{ id: 'a', nombre: 'Sesión básica', precio: 1500 }, { id: 'b', nombre: 'Sesión completa', precio: 2800 }], como_se_dice: { opcion: '{nombre}: {total}' } })
  const s = await hablarCon(lista, '¿precio?', { situaciones: ['pregunta_precio'] })
  assert.ok(todo(s).includes('Sesión básica: $1,500\nSesión completa: $2,800')); assert.deepEqual(s.revision, [])
  const otra = await hablarCon(lista, 'ok', {}, s.guardar); assert.equal(otra.traza.plan.precio, null)
})
test('sirve para negocios que no dan precio por chat', async () => {
  const s = await hablarCon(con({ modo: 'no_se_da', respuesta: 'El precio depende de tu caso; te lo da la {quien_atiende} en la llamada.' }), '¿precio?', { situaciones: ['pregunta_precio'] })
  assert.match(todo(s), /te lo da la pastelera/); assert.ok(!todo(s).includes('$')); assert.deepEqual(s.revision, [])
})
test('si vuelve a preguntar lo mismo, se lo recuerda en vez de ignorarlo', async () => {
  const conversacion = [{ emisor: 'agente', texto: 'Trabajamos con 5 días de anticipación.', ts: AHORA }]
  const s = await hablar('¿y con cuánto tiempo?', { situaciones: ['pregunta_anticipacion'] }, { conversacion })
  assert.deepEqual(s.traza.plan.respuestas, []); assert.match(s.traza.plan.instrucciones[0], /5 días/); assert.match(s.traza.plan.respaldo.join(' '), /5 días/)
})
test('la pausa se respeta sin gastar IA', async () => { const s = await hablar('hola', {}, { lead: { bot_pausado: true } }); assert.equal(s.ruta, 'pausado'); assert.equal(s.ia.llamadas.entender, 0) })
test('acepta filas planas y filas con fields', async () => { const s = await hablar('ok', {}, { lead: { fields: { nombre: 'Ana', porciones: 50 } } }); assert.equal(s.traza.ficha.nombre, 'Ana') })
test('si la persona regresa después de cerrar, se reabre', async () => { const s = await hablar('hola, siempre sí', {}, { lead: { cerrado_at: '2026-12-01 10:00' } }); assert.equal(s.guardar.cerrado_at, null) })
test('un mensaje del negocio no es «fuera de tema»', async () => { const s = await hablar('¿de qué sabor hay?', { situaciones: ['fuera_de_tema'] }); assert.equal(s.ruta, 'responder'); assert.ok(!s.situaciones.includes('fuera_de_tema')) })
test('horarios: usa la hora del negocio, no la del servidor', () => {
  assert.equal(opcionesHorario(Date.parse('2026-12-16T23:30:00Z'), n), n.negocio.cita.opciones.tarde)        // miércoles 17:30 en CDMX
  assert.equal(opcionesHorario(Date.parse('2026-12-19T01:00:00Z'), n), n.negocio.cita.opciones.fin_de_semana) // viernes 19:00 en CDMX
})
test('el bloque fijo no cambia entre llamadas (si cambia, se pierde el ahorro de la caché)', () => { assert.equal(bloqueFijo(n), bloqueFijo(n)); assert.ok(!/\{\w+\}/.test(bloqueFijo(n).split('<como_trabajas>')[0])) })
test('una situación nueva en el archivo aparece sola en el esquema', () => {
  const ids = esquemaEntender({ ...n, situaciones: [...n.situaciones, { id: 'nueva', descripcion: 'x' }] }).properties.situaciones.items.enum
  assert.ok(ids.includes('nueva') && !ids.includes('menos_del_minimo'))
})

const charla = (horas, emisor = 'agente') => [{ emisor: 'lead', texto: 'hola', ts: new Date(Date.parse(AHORA) - (horas + 0.1) * 3600e3).toISOString() }, { emisor, texto: '¿Para cuántas?', ts: new Date(Date.parse(AHORA) - horas * 3600e3).toISOString() }]
const seg = (lead, conversacion, ahora = AHORA) => seguimiento({ lead, conversacion, ahora: Date.parse(ahora) }, n)
test('seguimiento: sale una vez, dentro de horario y con tope', () => {
  const s = seg({}, charla(21)); assert.equal(s.ruta, 'seguimiento'); assert.equal(s.plantilla, null)
  assert.equal(seg(s.guardar, charla(21)).ruta, 'nada')
  assert.equal(seg({}, charla(5)).ruta, 'nada')
  assert.equal(seg({}, charla(21), '2026-12-17T06:00:00Z').ruta, 'nada')
  assert.equal(seg({}, charla(21, 'lead')).ruta, 'nada')
  for (const lead of [{ bot_pausado: true }, { entregado_at: 'x' }, { cerrado_at: 'x' }, { agente_pasos: 'seg:1,seg:2' }]) assert.equal(seg(lead, charla(200)).ruta, 'nada')
})
test('seguimiento: con el dato lo menciona; sin él sale el texto de respaldo', () => {
  const s = n.negocio.seguimientos
  const con = { ...n, textos: { ...n.textos, 'seg-x': 'Hola. ¿Seguimos con {nombre}?' }, negocio: { ...n.negocio, seguimientos: { ...s, lista: [{ ...s.lista[0], texto: 'seg-x', si_falta_dato: s.lista[0].texto }, ...s.lista.slice(1)] } } }
  const va = (lead) => seguimiento({ lead, conversacion: charla(21), ahora: Date.parse(AHORA) }, con).mensajes[0]
  assert.match(va({ nombre: 'Ana' }), /Seguimos con Ana/); assert.doesNotMatch(va({}), /[{}]|Seguimos/)
})
test('seguimiento: después de 24 horas exige plantilla', () => {
  assert.equal(seg({}, charla(30)).ruta, 'nada')
  assert.equal(seg({ agente_pasos: 'seg:1', ultimo_seguimiento_at: '2026-12-13 11:00' }, charla(73)).plantilla, 'seguimiento_dos')
})

test('el negocio de ejemplo no puede contestar a clientes reales', async () => {
  const ejemplo = { ...n, negocio: { ...n.negocio, estado: 'ejemplo' } }
  const listo = { ...n, negocio: { ...n.negocio, estado: 'listo' } }
  const cuerpo = { lead: {}, mensaje: 'hola', conversacion: [] }
  assert.equal((await atender(cuerpo, { ia: iaSimulada(), negocio: ejemplo })).estado, 409)
  assert.equal((await atender({ ...cuerpo, modo: 'prueba' }, { ia: iaSimulada(), negocio: ejemplo })).estado, 200)
  assert.equal((await atender(cuerpo, { ia: iaSimulada(), negocio: listo })).estado, 200)
  assert.equal((await atender(cuerpo, { ia: null, negocio: listo })).estado, 503)
  assert.equal((await atender({}, { ia: iaSimulada(), negocio: listo })).estado, 400)
})
test('sin la clave correcta no entra nadie', async () => {
  const llama = async (authorization) => { const r = { setHeader() {}, status(x) { this.e = x; return this }, json() { return this } }; await handler({ method: 'POST', headers: { authorization }, body: {} }, r); return r.e }
  const antes = process.env.AGENTE_CLAVE
  process.env.AGENTE_CLAVE = 'prueba-'.repeat(5); assert.equal(await llama('Bearer otra'), 401); assert.notEqual(await llama('Bearer ' + 'prueba-'.repeat(5)), 401)
  process.env.AGENTE_CLAVE = 'corta'; assert.equal(await llama('Bearer corta'), 401)
  delete process.env.AGENTE_CLAVE; assert.equal(await llama('Bearer '), 401)
  if (antes) process.env.AGENTE_CLAVE = antes
})
test('la IA cortada o sin JSON se reintenta una vez y se anotan los dos cobros', async () => {
  const r = [{ choices: [{ finish_reason: 'length', message: { content: '{"mens' } }], usage: { cost: 1 } }, { choices: [{ finish_reason: 'stop', message: { content: '{"mensajes":["ok"]}' } }], usage: { cost: 1 } }]
  const ia = iaOpenRouter({ OPENROUTER_API_KEY: 'x' }, async () => ({ ok: true, json: async () => r.shift() }))
  assert.deepEqual(await ia.redactar({ fijo: 'a', variable: 'b', charla: [], esquema: {} }), { mensajes: ['ok'] }); assert.equal(ia.uso.length, 2)
})
test('un archivo mal escrito dice cuál y qué', () => {
  const casos = [['ficha.yaml', 'tipo: entero', 'tipo: numero', /ficha\.yaml.*cantidad/], ['precios.yaml', 'minimo: 20', 'minimo: 0', /precios\.yaml.*minimo/], ['secuencia.yaml', 'pide: [horario_llamada]', 'pide: [horaro]', /secuencia\.yaml.*horaro/], ['situaciones.yaml', 'texto: queja', 'texto: no-existe', /situaciones\.yaml.*no-existe/]]
  for (const [archivo, de, a, error] of casos) {
    const d = mkdtempSync(join(tmpdir(), 'agente-')); cpSync(FIJO, d, { recursive: true })
    const x = readFileSync(join(d, archivo), 'utf8'); assert.ok(x.includes(de), archivo); writeFileSync(join(d, archivo), x.replace(de, a))
    assert.throws(() => cargarNegocio(d), error)
  }
})
test('«valor_con_precio»: el saludo solo pide el nombre y el valor llega con el precio', async () => {
  const pasos = n.secuencia.pasos.map((p) => (p.da === 'valor' ? { ...p, da: undefined, listo_si: p.listo_si.filter((x) => x !== 'valor_dado') } : p))
  const m = { ...n, secuencia: { ...n.secuencia, pasos, valor_con_precio: true } }
  const p = (mensaje, dijo, situaciones, negocio = m) => responder({ lead: {}, conversacion: [], mensaje, ahora: AHORA, con_traza: true }, { ia: iaSimulada({ dijo, situaciones }), negocio })
  const hola = await p('hola', {}, [])
  assert.equal(hola.traza.plan.texto_valor, null); assert.deepEqual(hola.traza.plan.preguntar, ['nombre'])
  assert.ok((await p('precio para 50', { cantidad: 50 }, ['pregunta_precio'])).traza.plan.texto_valor)
  assert.ok((await p('hola', {}, [], n)).traza.plan.texto_valor, 'sin la opción, todo sigue igual')
})
