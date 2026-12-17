// Revisa que los archivos de negocio/ se entiendan entre sí. Un archivo roto nunca llega a un cliente.
import { lista } from './util.js'
import { validarCatalogo, DATOS_CATALOGO } from './catalogo.js'

export const MARCAS = ['saludo_dado', 'valor_dado', 'precio_dado']
export const TIPOS = ['texto', 'entero', 'opcion', 'fecha', 'catalogo']
export const MODOS_PRECIO = ['por_cantidad', 'lista', 'catalogo', 'no_se_da']
const ACCIONES = ['instruccion', 'ir_a_paso', 'responder_y_seguir', 'solo_responder', 'entregar', 'cerrar']
const TEXTOS = ['saludo', 'valor', 'entrega', 'generico', 'nota-para-la-persona', 'soy-asistente']

const falla = (archivo, msg) => { throw new Error(`negocio/${archivo}: ${msg}`) }

function conIds(archivo, xs, que) {
  if (!Array.isArray(xs)) falla(archivo, `falta la lista «${que}»`)
  const vistos = new Set()
  for (const x of xs) {
    if (!x?.id) falla(archivo, `hay un renglón de «${que}» sin «id»`)
    if (vistos.has(x.id)) falla(archivo, `«${x.id}» está repetido`)
    vistos.add(x.id)
  }
  return vistos
}

export function validar(n) {
  const g = n.negocio
  for (const k of ['nombre', 'que_vende', 'zona_horaria', 'quien_atiende', 'version']) if (!g[k]) falla('negocio.yaml', `falta «${k}»`)
  if (!['ejemplo', 'listo'].includes(g.estado)) falla('negocio.yaml', '«estado» debe ser ejemplo o listo')
  try { new Intl.DateTimeFormat('es', { timeZone: g.zona_horaria }) } catch { falla('negocio.yaml', `la zona horaria «${g.zona_horaria}» no existe`) }
  for (const k of ['mensajes_max', 'lineas_max', 'preguntas_max', 'emojis_max']) if (!Number.isInteger(g.formato?.[k])) falla('negocio.yaml', `«formato.${k}» debe ser un número entero`)
  if (g.formato.mensajes_max < 1 || g.formato.preguntas_max < 1) falla('negocio.yaml', '«mensajes_max» y «preguntas_max» deben ser al menos 1')
  const s = g.seguimientos
  if (s) {
    if (!Array.isArray(s.lista) || !Number.isInteger(s.maximo_por_persona)) falla('negocio.yaml', '«seguimientos» necesita «lista» y «maximo_por_persona»')
    s.lista.forEach((x, i) => { if (!(x.despues_horas > 0) || !(x.texto in n.textos)) falla('negocio.yaml', `el seguimiento ${i + 1} necesita «despues_horas» y un «texto» que exista en textos/`); if (x.si_falta_dato && !(x.si_falta_dato in n.textos)) falla('negocio.yaml', `el seguimiento ${i + 1}: no existe textos/${x.si_falta_dato}.md`) })
  }

  // ficha
  const campos = conIds('ficha.yaml', n.ficha.campos, 'campos')
  for (const c of n.ficha.campos) {
    if (!/^[a-z_][a-z0-9_]*$/.test(c.columna || '')) falla('ficha.yaml', `«${c.id}»: «columna» va en minúsculas, sin espacios ni acentos`)
    if (!TIPOS.includes(c.tipo)) falla('ficha.yaml', `«${c.id}»: «tipo» debe ser ${TIPOS.join(', ')}`)
    if (c.tipo === 'catalogo' && (n.precios.modo !== 'catalogo' || !DATOS_CATALOGO.includes(c.id))) falla('ficha.yaml', `«${c.id}»: «tipo: catalogo» solo va con «modo: catalogo» y en ${DATOS_CATALOGO.join(', ')}`)
    if (c.tipo === 'opcion' && !lista(c.valores).length) falla('ficha.yaml', `«${c.id}»: faltan «valores»`)
    if (c.pregunta && !lista(c.se_nota_si_dice).length) falla('ficha.yaml', `«${c.id}»: falta «se_nota_si_dice» (sin eso no se evita repetir la pregunta)`)
    for (const k of Object.keys(c.solo_si || {})) if (!campos.has(k)) falla('ficha.yaml', `«${c.id}.solo_si»: «${k}» no existe`)
  }
  if (!campos.has('nombre')) falla('ficha.yaml', 'el dato «nombre» es obligatorio')
  if (n.ficha.dato_ruta && !campos.has(n.ficha.dato_ruta)) falla('ficha.yaml', `«dato_ruta»: «${n.ficha.dato_ruta}» no existe`)
  if (g.cita && !campos.has(g.cita.dato)) falla('negocio.yaml', `«cita.dato»: «${g.cita.dato}» no está en ficha.yaml`)
  const conocido = (x) => campos.has(x) || MARCAS.includes(x)

  // precios
  const p = n.precios
  if (!MODOS_PRECIO.includes(p.modo)) falla('precios.yaml', `«modo» debe ser ${MODOS_PRECIO.join(', ')}`)
  if (p.modo === 'no_se_da') { if (!p.respuesta) falla('precios.yaml', 'con «no_se_da» falta «respuesta»: qué se contesta cuando preguntan el precio') } else if (p.modo === 'catalogo') {
    if (n.ficha.campos.find((c) => c.id === 'pedido')?.tipo !== 'catalogo') falla('ficha.yaml', 'con «modo: catalogo» hace falta el dato «pedido» con «tipo: catalogo»')
    validarCatalogo(n, falla)
  } else {
    conIds('precios.yaml', p.opciones, 'opciones')
    if (!p.opciones.length) falla('precios.yaml', 'falta al menos una opción')
    for (const o of p.opciones) {
      if (!o.nombre || !(o.precio > 0)) falla('precios.yaml', `«${o.id}»: faltan «nombre» o «precio»`)
      for (const e of lista(o.desde)) if (!(e.cantidad > 0) || !(e.precio > 0)) falla('precios.yaml', `«${o.id}.desde»: cada renglón lleva «cantidad» y «precio»`)
    }
    if (!p.como_se_dice?.opcion) falla('precios.yaml', 'falta «como_se_dice.opcion»')
  }
  if (p.modo === 'por_cantidad') {
    if (!campos.has('cantidad')) falla('precios.yaml', 'con «por_cantidad» la ficha necesita el dato «cantidad»')
    if (!p.unidad?.uno || !p.unidad?.varios) falla('precios.yaml', 'falta «unidad» (uno y varios)')
    for (const k of ['minimo', 'ejemplo']) if (!Number.isInteger(p.cantidades?.[k]) || p.cantidades[k] < 1) falla('precios.yaml', `«cantidades.${k}» debe ser un entero`)
    if (p.cantidades.ejemplo < p.cantidades.minimo) falla('precios.yaml', 'el ejemplo no puede ser menor que el mínimo')
    if (!p.como_se_dice.linea) falla('precios.yaml', 'falta «como_se_dice.linea»')
  }

  // calificación
  const c = n.calificacion
  const estatus = conIds('calificacion.yaml', c.estatus, 'estatus')
  const revisaCond = (archivo, id, conds) => {
    for (const x of lista(conds)) if (!campos.has(x.dato) && !['segmento', 'prioridad'].includes(x.dato)) falla(archivo, `«${id}»: el dato «${x.dato}» no existe`)
  }
  for (const e of c.estatus) {
    if (!e.nombre) falla('calificacion.yaml', `«${e.id}»: falta «nombre»`)
    for (const grupo of lista(e.si_cumple)) revisaCond('calificacion.yaml', e.id, grupo)
  }
  if (!c.entrega) falla('calificacion.yaml', 'falta «entrega»')
  for (const k of [...lista(c.entrega.datos_minimos), ...lista(c.entrega.cuando_tenga)]) if (!campos.has(k)) falla('calificacion.yaml', `«entrega»: «${k}» no está en ficha.yaml`)
  for (const k of lista(c.entrega.estatus)) if (!estatus.has(k)) falla('calificacion.yaml', `«entrega.estatus»: «${k}» no existe`)

  // secuencia
  const pasos = conIds('secuencia.yaml', n.secuencia.pasos, 'pasos')
  if (!pasos.has('entrega')) falla('secuencia.yaml', 'falta el paso «entrega»')
  for (const x of n.secuencia.pasos) {
    for (const k of ['listo_si', 'requiere', 'adelantar_si', 'pide', 'pide_con_contexto']) for (const d of lista(x[k])) if (!conocido(d)) falla('secuencia.yaml', `«${x.id}.${k}»: «${d}» no está en ficha.yaml`)
    if (x.da && !['valor', 'precio'].includes(x.da)) falla('secuencia.yaml', `«${x.id}.da» debe ser valor o precio`)
    if (x.ejemplo && !(x.ejemplo in n.ejemplos)) falla('secuencia.yaml', `«${x.id}»: no existe ejemplos/${x.ejemplo}.md`)
    if (x.id !== 'entrega' && !x.objetivo) falla('secuencia.yaml', `«${x.id}»: falta «objetivo»`)
    if (x.id !== 'entrega' && !lista(x.listo_si).length) falla('secuencia.yaml', `«${x.id}»: falta «listo_si» (sin eso el agente se queda atorado ahí)`)
    for (const a of lista(x.adjuntos)) if (!(a in (g.adjuntos || {}))) falla('secuencia.yaml', `«${x.id}»: el adjunto «${a}» no está en negocio.yaml`)
  }
  for (const d of lista(n.secuencia.siempre_primero)) if (!campos.has(d)) falla('secuencia.yaml', `«siempre_primero»: «${d}» no existe`)

  // situaciones y preguntas frecuentes
  conIds('situaciones.yaml', n.situaciones, 'situaciones')
  conIds('preguntas.yaml', n.preguntas, 'preguntas')
  const comun = (archivo, x) => {
    if (x.estatus && !estatus.has(x.estatus)) falla(archivo, `«${x.id}»: el estatus «${x.estatus}» no existe`)
    for (const d of [...lista(x.pide), ...Object.keys(x.anota || {})]) if (!campos.has(d)) falla(archivo, `«${x.id}»: «${d}» no está en ficha.yaml`)
    for (const a of lista(x.adjuntos)) if (!(a in (g.adjuntos || {}))) falla(archivo, `«${x.id}»: el adjunto «${a}» no está en negocio.yaml`)
  }
  const revisaAccion = (s, x) => {
    if (!ACCIONES.includes(x.accion)) falla('situaciones.yaml', `«${s.id}»: «accion» debe ser ${ACCIONES.join(', ')}`)
    if (x.accion === 'ir_a_paso' && !pasos.has(x.paso)) falla('situaciones.yaml', `«${s.id}»: el paso «${x.paso}» no existe`)
    if (['responder_y_seguir', 'solo_responder', 'cerrar'].includes(x.accion) && !x.texto) falla('situaciones.yaml', `«${s.id}»: falta «texto»`)
    if (x.texto && !(x.texto in n.textos)) falla('situaciones.yaml', `«${s.id}»: no existe textos/${x.texto}.md`)
  }
  for (const s of n.situaciones) {
    if (!s.descripcion || !Number.isFinite(s.prioridad)) falla('situaciones.yaml', `«${s.id}»: faltan «descripcion» o «prioridad»`)
    revisaAccion(s, s)
    if (s.si_se_repite) { revisaAccion(s, { ...s, ...s.si_se_repite }); comun('situaciones.yaml', { ...s, ...s.si_se_repite }) }
    comun('situaciones.yaml', s)
    revisaCond('situaciones.yaml', s.id, s.la_detecta_el_codigo)
  }
  for (const q of n.preguntas) {
    if (!lista(q.dice).length || !q.responde) falla('preguntas.yaml', `«${q.id}»: faltan «dice» o «responde»`)
    comun('preguntas.yaml', q)
  }

  // prohibido y segmentos
  conIds('prohibido.yaml', n.prohibido, 'reglas')
  for (const r of n.prohibido) {
    if (!r.motivo || (!lista(r.frases).length && !r.patron)) falla('prohibido.yaml', `«${r.id}»: faltan «motivo» o «frases»`)
    if (r.patron) try { new RegExp(r.patron) } catch (e) { falla('prohibido.yaml', `«${r.id}»: el patrón no es válido (${e.message})`) }
  }
  conIds('segmentos.yaml', n.segmentos, 'segmentos')
  for (const x of n.segmentos) if (!lista(x.palabras).length) falla('segmentos.yaml', `«${x.id}»: faltan «palabras»`)

  for (const t of TEXTOS) if (!n.textos[t]) falla(`textos/${t}.md`, 'no existe o está vacío')
  if (!n.tono) falla('tono.md', 'no existe o está vacío')
  if (!n.reglas) falla('reglas-de-oro.md', 'no existe o está vacío')
}
