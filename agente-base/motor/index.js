// El cerebro: entender (IA) → decidir (código) → redactar (IA) → revisar (código).
// No guarda ni envía nada: devuelve qué mandar y qué guardar. Por eso funciona con cualquier
// base de datos y cualquier canal. La IA se recibe por parámetro, así las pruebas no gastan.
import { negocioPorOmision } from './cargar.js'
import { esCatalogo } from './catalogo.js'
import { pesos } from './precios.js'
import { plano, leerFicha, fusionar, ponerPedido, esAgente, marcas as leerMarcas, aColumnas, pasosHechos, textoDe, esLead } from './ficha.js'
import { instruccionesEntender, esquemaEntender, limpiarEntender } from './entender.js'
import { segmentoDe } from './calificar.js'
import { decidir } from './decidir.js'
import { bloqueFijo, bloqueVariable, historial, limpiarRedactar, ESQUEMA_REDACTAR } from './redactar.js'
import { revisar, revisarEstilo, ponerPrecio, anteponerValor, FALTA_VALOR, FALTA_PREGUNTA } from './revisar.js'
import { pausado, entregado } from './seguimiento.js'
import { llenar, norm, enZona, vacio } from './util.js'

export { seguimiento } from './seguimiento.js'
export const VERSION = '1.4.0'

// entrada: { lead, mensaje, conversacion, ahora, con_traza } · opciones: { ia, negocio }
export async function responder(entrada, { ia, negocio } = {}) {
  const n = negocio || negocioPorOmision()
  const ahora = entrada.ahora ? Date.parse(entrada.ahora) : Date.now()
  const lead = entrada.lead || {}
  const f = plano(lead)
  const mensaje = String(entrada.mensaje || '').trim()
  const salida = { ruta: '', mensajes: [], adjuntos: [], guardar: {}, estatus: null, entrega: { si: false }, revision: [], version: { motor: VERSION, negocio: String(n.negocio.version) } }

  if (pausado(f)) return { ...salida, ruta: 'pausado' }
  if (entregado(f)) return { ...salida, ruta: 'ya_entregado' }
  if (!mensaje) return { ...salida, ruta: 'silencio' }

  // 1 · Entender
  const charla = historial(entrada.conversacion, mensaje)
  const previa = leerFicha(lead, n)
  const sabida = JSON.stringify(Object.fromEntries(Object.entries(previa).filter(([, v]) => v != null)))
  const crudo = await ia.entender({ instrucciones: instruccionesEntender(n, ahora), ficha: sabida, charla, esquema: esquemaEntender(n) })
  const ent = limpiarEntender(crudo, n)
  const textoLead = [...textoDe(entrada.conversacion, esLead), mensaje].join(' | ')
  const { ficha, cambios } = fusionar(previa, ent.ficha, mensaje, textoLead, n)
  const catalogo = esCatalogo(n) ? ponerPedido(ficha, cambios, ent.catalogo, { mensaje, textoLead, textoAgente: textoDe(entrada.conversacion, esAgente).join(' | ') }, n) : null
  const segmento = segmentoDe(textoLead, n)

  // 2 · Decidir
  const marcas = leerMarcas(lead, entrada.conversacion)
  // Si ya se le habló de usted, se sigue de usted: cambiar a media plática se nota.
  const tratamiento = marcas.usted ? 'usted' : ent.tratamiento
  const plan = decidir({ ficha, cambios, marcas, detectadas: ent.situaciones, segmento, ahora, mensaje, tratamiento, catalogo, textoLead }, n)

  plan.dijo = textoLead

  // 3 y 4 · Redactar y revisar: dos intentos y, si no, el texto de respaldo
  let mensajes = null
  let encargo = null
  if (plan.modo === 'fijo') {
    mensajes = plan.mensajes
    salida.revision.push(...revisar(mensajes, plan, n, { fijo: true }).map((x) => `texto fijo: ${x}`))
  } else {
    const fijo = bloqueFijo(n)
    const max = n.negocio.formato.mensajes_max
    let fallas = []
    let reserva = null // correcta, aunque suene mejorable
    for (let intento = 1; intento <= 2 && !mensajes; intento++) {
      encargo = bloqueVariable(plan, ficha, n, fallas)
      const inicio = plan.texto_inicial.map((x) => norm(x).slice(0, 24))
      const propios = limpiarRedactar(await ia.redactar({ fijo, variable: encargo, charla, esquema: ESQUEMA_REDACTAR })).filter((x) => !inicio.some((i) => norm(x).startsWith(i)))
      // El texto inicial sale en el primer mensaje, para no mandar (ni pagar) uno más.
      let propuesta = plan.texto_inicial.length ? [[...plan.texto_inicial, propios[0]].filter(Boolean).join('\n'), ...propios.slice(1)] : propios
      fallas = revisar(propuesta, plan, n)
      // Todo lo demás bien y olvidó el precio: lo pone el código, antes de la pregunta.
      if (plan.precio && fallas.some((x) => x.includes(plan.precio.texto))) {
        const con = ponerPrecio(propuesta, plan, max)
        if (!revisar(con, plan, n).length) { propuesta = con; fallas = [] }
      }
      if (fallas.length === 1 && fallas[0] === FALTA_VALOR) {
        const arreglada = anteponerValor(propuesta, plan.texto_valor, max)
        if (!revisar(arreglada, plan, n).length) { propuesta = arreglada; fallas = []; salida.revision.push('el código puso el valor antes del precio') }
      }
      // Todo bien y solo olvidó preguntar: la pregunta la pone el código.
      if (fallas.length === 1 && fallas[0].startsWith(FALTA_PREGUNTA)) {
        const con = [...propuesta.slice(0, -1), `${propuesta.at(-1)} ${plan.textos_preguntas[0].pregunta}`]
        if (!revisar(con, plan, n).length) { propuesta = con; fallas = []; salida.revision.push('el código puso la pregunta') }
      }
      if (!fallas.length) {
        const suena = revisarEstilo(propuesta, plan)
        if (!suena.length || intento === 2) mensajes = suena.length && reserva?.suena.length <= suena.length ? reserva.propuesta : propuesta
        else { reserva = { propuesta, suena }; fallas = suena; salida.estilo = suena }
      }
      else if (reserva) mensajes = reserva.propuesta
      else salida.revision.push(`intento ${intento}: ${fallas.join(' | ')}`)
    }
    if (!mensajes) {
      mensajes = plan.respaldo
      salida.revision.push('salió el texto de respaldo', ...revisar(mensajes, plan, n, { fijo: true }).map((x) => `texto fijo: ${x}`))
    }
  }

  // Lo que no llegó a preguntarse no cuenta como preguntado.
  if (plan.modo === 'ia' && !mensajes.join(' ').includes('?')) plan.hechos = plan.hechos.filter((h) => !/^(preg|min):/.test(h))

  // 5 · Qué mandar y qué guardar
  const z = enZona(ahora, n.negocio.zona_horaria)
  salida.mensajes = mensajes
  salida.adjuntos = plan.adjuntos || []
  salida.estatus = plan.estatus
  salida.paso = plan.paso
  salida.situaciones = [...plan.situaciones, ...plan.preguntas_frecuentes.map((q) => `pregunta_${q}`)]
  salida.segmento = segmento
  salida.guardar = { ...aColumnas(cambios, n), agente_pasos: [...new Set([...pasosHechos(lead), ...plan.hechos, ...(tratamiento === 'usted' ? ['usted'] : [])])].join(','), estatus_agente: plan.estatus || f.estatus_agente || '' }
  if (segmento) salida.guardar.segmento = segmento.id
  salida.ruta = plan.entrega?.si ? 'entregar' : plan.cierra ? 'cerrar' : 'responder'
  if (plan.cierra) salida.guardar.cerrado_at = `${z.fecha} ${z.hora}`
  else if (!vacio(f.cerrado_at)) salida.guardar.cerrado_at = null // volvió a escribir: se reabre
  if (plan.entrega?.si) {
    salida.entrega = { ...plan.entrega, nota: nota(n, ficha, plan, segmento, ent.notas) }
    salida.guardar.entregado_at = `${z.fecha} ${z.hora}`
  }
  if (entrada.con_traza) salida.traza = { entendio: ent, ficha, plan, encargo }
  return salida
}

// Lo que recibe la persona que sigue la conversación. Lo que no se sabe sale como «—».
function nota(n, ficha, plan, segmento, notas) {
  const v = Object.fromEntries(n.ficha.campos.map((c) => [c.id, ficha[c.id] ?? '—']))
  if (esCatalogo(n) && ficha.total) v.total = pesos(ficha.total)
  const estatus = n.calificacion.estatus.find((e) => e.id === plan.estatus)?.nombre || 'Sin clasificar'
  return llenar(n.textos['nota-para-la-persona'], { ...v, estatus, motivo_entrega: plan.entrega.motivo.replace(/_/g, ' '), segmento: segmento ? segmento.nombre : '—', notas: notas || '—' })
}
