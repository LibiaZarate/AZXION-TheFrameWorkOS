// Paso 2 · Decidir (código, sin IA). Con la ficha y lo que ya se hizo, elige qué toca y arma
// el «encargo» que recibe la IA que redacta. La estrategia está en negocio/; aquí solo el mecanismo.
import { llenar, norm, dice, lista, enZona, juntar } from './util.js'
import { cotizar } from './precios.js'
import { esCatalogo, leerPedido, detalles, enlaces, opcionesDeLinea, nombradosEn } from './catalogo.js'
import { cumplen, estatusDe } from './calificar.js'
import { anotar } from './ficha.js'

const campo = (n, id) => n.ficha.campos.find((c) => c.id === id)

// Horarios que se ofrecen para la llamada o visita, según el día y la hora del negocio.
export function opcionesHorario(ahora, n) {
  const c = n.negocio.cita
  if (!c) return ''
  const { h, dia } = enZona(ahora, n.negocio.zona_horaria)
  const tarde = h >= c.corte_hora
  if (dia === 0 || dia === 6 || (dia === 5 && tarde)) return c.opciones.fin_de_semana
  if (dia === 5) return c.opciones.viernes_temprano
  return tarde ? c.opciones.tarde : c.opciones.temprano
}

export function variables(n, ficha, ahora) {
  const g = n.negocio
  const v = { negocio: g.nombre, quien_atiende: g.quien_atiende, opciones_horario: opcionesHorario(ahora, n), ...(g.variables || {}) }
  for (const [k, x] of Object.entries(ficha)) if (x != null) v[k] = x
  v.nombre_coma = ficha.nombre ? `, ${ficha.nombre}` : ''
  if (esCatalogo(n)) v.enlace = enlaces(n, leerPedido(ficha.pedido, n))
  if (n.precios.modo === 'por_cantidad') {
    const min = cotizar(n, { ...ficha, cantidad: 1 })
    v.minimo = min.bloques[0].cantidad
    v.precio_minimo = min.texto
  }
  return v
}

export function decidir({ ficha, cambios, marcas, detectadas = [], segmento, ahora, mensaje = '', tratamiento = 'tu', catalogo = null, textoLead = '' }, n) {
  const f = n.negocio.formato
  const ctx = { ficha, segmento, ahora, n }
  const unaVez = (k) => !!campo(n, k)?.una_vez
  const tiene = (k) => (k in marcas && typeof marcas[k] === 'boolean' ? marcas[k] : ficha[k] != null)
  // Cocinas, reparaciones… no tienen modelos que elegir ni monto que comentar.
  const sinModelos = esCatalogo(n) && ficha.linea != null && !lista(n.catalogo.lineas.find((l) => l.id === ficha.linea)?.productos).length
  const aplica = (k) => !(sinModelos && campo(n, k)?.solo_despues_de_precio === 'con_monto') && Object.entries(campo(n, k)?.solo_si || {}).every(([d, v]) => ficha[d] === v)
  // Resuelto: ya se tiene, no aplica, o se preguntó una vez y es de los que no se insisten.
  const resuelto = (k) => tiene(k) || (campo(n, k) && (!aplica(k) || (unaVez(k) && marcas.preguntados.has(k))))

  // 1 · Situaciones: las que entendió la IA y las que calcula el código, de mayor a menor prioridad.
  let sits = n.situaciones.filter((s) => (s.la_detecta_el_codigo ? cumplen(s.la_detecta_el_codigo, ctx) : detectadas.includes(s.id)))
  const preguntas = n.preguntas.filter((q) => detectadas.includes(`pregunta_${q.id}`))
  // Un mensaje que trae datos o habla del negocio nunca es «fuera de tema».
  const delNegocio = Object.keys(cambios).length || preguntas.length || lista(n.negocio.palabras_del_negocio).some((p) => dice(mensaje, p))
  if (delNegocio) sits = sits.filter((s) => !s.ignorar_si_habla_del_negocio)
  // Segunda vez que pasa lo mismo: cambia la respuesta, salvo que la persona siga preguntando.
  sits = sits.map((s) => (s.si_se_repite && marcas.situaciones.has(s.id) && !mensaje.includes('?') ? { ...s, ...s.si_se_repite } : s))
  sits.sort((a, b) => b.prioridad - a.prioridad)
  for (const x of [...sits, ...preguntas]) anotar(ficha, cambios, x.anota)

  const deCatalogo = esCatalogo(n)
  const vars = { ...variables(n, ficha, ahora), usted: tratamiento === 'usted' }
  const propuestos = [...sits, ...preguntas].map((s) => s.estatus).filter(Boolean)
  const estatus = estatusDe(propuestos, ctx)
  const recordar = sits.filter((s) => s.si_se_repite).map((s) => `sit:${s.id}`)
  const base = { situaciones: sits.map((s) => s.id), preguntas_frecuentes: preguntas.map((q) => q.id), estatus, tratamiento }
  const principal = sits[0]

  if (principal?.accion === 'cerrar' || principal?.accion === 'solo_responder') {
    const cierra = principal.accion === 'cerrar'
    return { ...base, estatus: cierra ? principal.estatus || estatus : estatus, modo: 'fijo', paso: cierra ? 'cierre' : principal.id, cierra, mensajes: [llenar(n.textos[principal.texto], vars)], hechos: ['saludo', ...recordar] }
  }

  // 2 · ¿Pasa a una persona? Nunca sin los datos mínimos (se piden una vez más), salvo que sea inmediato.
  const ent = n.calificacion.entrega
  const minimos = lista(ent.datos_minimos).filter((k) => ficha[k] == null && !marcas.minimos.has(k))
  const entrega = sits.find((s) => s.accion === 'entregar')
  const entregar = (motivo) => {
    const horario = n.negocio.cita && ficha[n.negocio.cita.dato]
    const frase = horario && n.textos['entrega-horario'] ? ' ' + llenar(n.textos['entrega-horario'], { ...vars, horario }) : ''
    const propio = sits.find((s) => s.accion === 'entregar' && s.texto) // una queja lleva su disculpa aunque también pida a una persona
    // Si en ese mismo mensaje preguntó algo que sí sabemos, se contesta antes de pasarla.
    const dudas = n.secuencia.contesta_al_entregar && !sits.some((s) => s.sin_saludo) ? preguntas.map((q) => llenar(q.responde, vars)).filter((x) => x && !marcas.texto_agente.includes(norm(x).slice(0, 60))) : []
    const saluda = n.secuencia.saluda_al_entregar && !marcas.saludo_dado && !sits.some((s) => s.sin_saludo) && llenar(n.textos.saludo, vars)
    // «da_precio»: quien ya dijo qué quiere se lleva su precio aunque pase a una persona.
    const cot = deCatalogo && ficha.modelo && sits.some((s) => s.accion === 'entregar' && s.da_precio) && !sits.some((s) => s.sin_saludo) ? cotizar(n, ficha) : null
    const monto = cot?.texto && !marcas.precios.has(cot.clave) ? cot : null
    // «acompana»: su texto sale aunque se pase por otro motivo (la visita anotada no se pierde).
    const ademas = sits.filter((s) => s.accion === 'entregar' && s.acompana && s.texto && s !== propio).map((s) => llenar(n.textos[s.texto], vars))
    const mensajes = [[saluda, propio && llenar(n.textos[propio.texto], vars), ...ademas, monto?.texto, ...dudas].filter(Boolean).join('\n'), sits.some((s) => s.sin_aviso) ? '' : llenar(n.textos.entrega, vars) + frase].filter(Boolean)
    const hechos = ['saludo', 'entrega', ...(monto ? [`precio:${monto.clave}`] : []), ...recordar]
    const fijo = { ...base, modo: 'fijo', paso: 'entrega', entrega: { si: true, motivo }, mensajes: juntar(mensajes, f.mensajes_max), hechos }
    // «entrega_natural»: el cierre lo escribe la IA, respondiendo a lo último que dijo. Si no pasa la revisión, salen los textos de arriba.
    // Quejas y lo marcado «texto_fijo» no se arriesgan.
    const activas = sits.filter((s) => s.accion === 'entregar')
    if (!n.secuencia.entrega_natural || activas.some((s) => s.sin_saludo || s.texto_fijo)) return fijo
    const di = [propio && llenar(n.textos[propio.texto], vars), ...ademas, ...dudas].filter(Boolean)
    return {
      ...fijo, modo: 'ia', cierra_platica: true,
      objetivo: 'Es tu último mensaje: despídete retomando lo que la persona acaba de decir y deja claro que una persona del equipo sigue con ella por aquí.',
      instrucciones: ['No hagas ninguna pregunta. No digas a qué hora le van a escribir ni prometas nada. No le hagas un resumen de sus datos. Que el equipo sigue con ella va dentro de una frase sobre lo suyo, no como aviso suelto al final. Lo que preguntó y tú sí sabes (horario, dirección, algo ya platicado) lo contestas tú; no se lo dejes al equipo.', ...(di.length ? [`Di también esto, con tus palabras y sin copiarlo: ${di.map((x) => `«${x}»`).join(' ')}`] : [])],
      saludar: !marcas.saludo_dado, texto_inicial: [], texto_valor: null, precio: monto, respuestas: [], respuestas_libres: [], recordatorios: [],
      preguntar: [], textos_preguntas: [], no_preguntar: [], precio_ya_dado: marcas.precio_dado, adjuntos: [], nombre: ficha.nombre || null, datos_del_producto: [], ejemplo: n.ejemplos.cierre || null,
      debe_decir: [...new Set(activas.flatMap((s) => lista(s.no_puede_faltar)))].map((k) => ficha[k]).filter(Boolean), permitido: di,
      respaldo: fijo.mensajes, estilo: estiloDe(n, marcas, base),
    }
  }
  let paso
  const preEntrega = (pide) => ({ id: 'antes_de_entregar', objetivo: `Antes de pasarla con su ${n.negocio.quien_atiende}, consigue lo que falta.`, pide })
  if (entrega) {
    // Si ya se despide no se le pregunta más: se pasa con lo que haya, para que nadie se quede esperando.
    const seVa = sits.some((s) => s.sin_preguntar)
    const faltan = entrega.inmediata || seVa ? [] : [...new Set([...minimos, ...lista(entrega.pide).filter((k) => !resuelto(k) && !marcas.minimos.has(k))])]
    if (!faltan.length) return entregar(entrega.id)
    paso = preEntrega(faltan)
  } else if (lista(ent.estatus).includes(estatus) && lista(ent.cuando_tenga).every(resuelto)) {
    if (!minimos.length) return entregar(estatus)
    paso = preEntrega(minimos)
  }

  // 3 · El paso: el primero sin terminar, salvo que una situación mande a otro o uno se pueda adelantar.
  if (!paso) {
    const abierto = (p) => p.id !== 'entrega' && !lista(p.listo_si).every(resuelto)
    const pendientes = n.secuencia.pasos.filter((p) => abierto(p) && lista(p.requiere).every(tiene))
    const enviado = sits.filter((s) => s.accion === 'ir_a_paso').map((s) => ({ s, p: n.secuencia.pasos.find((p) => p.id === s.paso) })).find(({ p }) => abierto(p))
    paso = enviado ? { ...enviado.p, ...(enviado.s.pide ? { pide: enviado.s.pide } : {}) }
      : pendientes.find((p) => p.adelantar_si && p.adelantar_si.every(tiene)) || pendientes[0]
    if (!paso) {
      if (!minimos.length) return entregar('completo')
      paso = preEntrega(minimos)
    }
  }

  // 4 · Precio: se da una vez por cantidad (o por pedido). Solo se repite si eso cambia o si la persona lo pide de otra forma.
  // «¿Por qué más caro que en la otra tienda?» sin haber visto precios ni dicho qué mueble: no hay qué ofrecer todavía.
  const economico = sits.some((s) => s.ofrece === 'mas_economico') && (!deCatalogo || marcas.precio_dado || ficha.linea != null)
  const pide = sits.some((s) => s.da_precio && s.accion !== 'entregar')
  const alPasar = sits.some((s) => s.da_precio && s.accion === 'entregar') // se da una vez, no en cada mensaje
  // Con catálogo, nombrar un modelo o preguntar por otra línea ya es pedir su precio.
  const nuevo = deCatalogo ? 'pedido' in cambios && (ficha.modelo || marcas.precio_dado) || catalogo?.cuales.length || catalogo?.consulta : 'cantidad' in cambios && marcas.precio_dado
  const toca = economico || pide || alPasar || paso.da === 'precio' || nuevo
  const propuesto = deCatalogo && toca ? cotizar(n, ficha, { economico, catalogo: catalogo?.consulta ? { ped: catalogo.consulta } : catalogo }) : null
  const clave = deCatalogo ? propuesto?.clave : n.precios.modo === 'por_cantidad' ? (ficha.cantidad ?? 'ejemplo') : n.precios.modo
  const precio = deCatalogo ? (propuesto?.texto && (economico || pide || !marcas.precios.has(clave)) ? propuesto : null) : toca && (economico || !marcas.precios.has(String(clave))) ? cotizar(n, ficha, { economico }) : null
  const porCotizar = propuesto?.tipo === 'cotizar' && (pide || !marcas.precios.has(clave))
  const sinPrecio = porCotizar || toca && n.precios.modo === 'no_se_da' && !marcas.precios.has('no_se_da')

  // 5 · Respuestas escritas por el negocio. Si ya se mandó una, se recuerda con otras palabras en vez de copiarla.
  const respuestas = []
  const respuestas_libres = []
  const tambien_vale = {} // respuesta → palabras que también la contestan («sí, el jueves abrimos»)
  const recordatorios = []
  const agrega = (t, libre, vale) => {
    const r = llenar(t, vars)
    if (!r) return
    const va = marcas.texto_agente.includes(norm(r).slice(0, 60)) ? recordatorios : respuestas
    if (!va.includes(r)) va.push(r)
    if (libre && va === respuestas) respuestas_libres.push(r)
    if (lista(vale).length) tambien_vale[r] = lista(vale)
  }
  if (sinPrecio) agrega(porCotizar ? propuesto.respuesta : n.precios.respuesta)
  for (const x of [...preguntas, ...sits]) if (x.responde) agrega(x.responde, n.secuencia.respuestas_naturales && !x.tal_cual, x.tambien_vale)
  const inicial = sits.filter((s) => s.accion === 'responder_y_seguir').map((s) => llenar(n.textos[s.texto], vars))

  // 6 · Valor: qué es y por qué vale, antes del primer precio. Con «valor_con_precio» el saludo va sin él.
  const llevaValor = !marcas.valor_dado && (!!precio || paso.da === 'valor' || (!marcas.saludo_dado && !n.secuencia.valor_con_precio))
  const ruta = ficha[n.ficha.dato_ruta]
  const valor = llevaValor ? llenar(n.textos[`valor-${ruta}`] || n.textos.valor, vars) : null

  // 7 · Qué preguntar. Primero lo que siempre va primero; nunca lo que ya se sabe.
  const yaPregunta = (id) => lista(campo(n, id)?.se_nota_si_dice).some((x) => norm([...inicial, ...respuestas].join(' ')).includes(norm(x)))
  const contexto = Object.keys(cambios).length > 0
  const pedidos = paso.pide_con_contexto && contexto ? paso.pide_con_contexto : lista(paso.pide)
  const insiste = paso.id === 'antes_de_entregar'
  const candidatos = insiste ? pedidos : [...lista(n.secuencia.siempre_primero), ...pedidos]
  const cupo = f.preguntas_max - ([...inicial, ...respuestas].join(' ').match(/\?/g) || []).length
  const sePuede = (k) => {
    const c = campo(n, k)
    if (!c?.pregunta || ficha[k] != null || !aplica(k) || yaPregunta(k)) return false
    if (sinModelos && (k === 'modelo' || k === 'medida')) return false
    if (c.solo_despues_de_precio && !marcas.precio_dado && !precio) return false
    return insiste || !(c.una_vez && marcas.preguntados.has(k))
  }
  let posibles = [...new Set(candidatos)].filter(sePuede)
  // Si en este paso ya no hay qué preguntar, se toma la del siguiente: la plática no se queda sin rumbo.
  const yaVa = (k) => tiene(k) || (k === 'precio_dado' && !!precio) || (k === 'valor_dado' && !!valor)
  for (const p of posibles.length ? [] : n.secuencia.pasos) if (!posibles.length && lista(p.requiere).every(yaVa)) posibles = lista(p.pide).filter(sePuede)
  // Se le enseñaron modelos más accesibles: lo que sigue es saber cuál le gustó, aunque ya hubiera elegido otro.
  const reelige = economico && deCatalogo && !!precio && !!campo(n, 'modelo')?.pregunta
  if (reelige) posibles = ['modelo']
  if (sits.some((s) => s.sin_preguntar)) posibles = []
  const preguntar = posibles.slice(0, Math.max(0, Math.min(cupo, f.preguntas_por_turno ?? f.preguntas_max)))

  // Si ella hizo una pregunta y ya se le venía preguntando, esta vez se puede contestar sin preguntar de vuelta.
  // «Necesito sillas y mesas»: ya dijo qué busca aunque no haya una sola línea.
  const yaDijoQue = deCatalogo && n.catalogo.lineas.some((l) => [l.nombre, ...lista(l.palabras)].some((w) => dice(textoLead, w)))
  const comoPregunta = (k) => llenar((yaDijoQue && campo(n, k).pregunta_si_ya_dijo) || campo(n, k).pregunta, vars)
  // Tampoco se repite la misma pregunta dos veces seguidas si aún no puede contestarla.
  const opcionales = lista(n.secuencia.pregunta_opcional_en)
  const pregunta_opcional = !insiste && !!opcionales.length && ((opcionales.includes(paso.id) && mensaje.includes('?') && marcas.ultimo_agente.includes('?'))
    || preguntar.some((k) => norm(marcas.ultimo_agente).includes(norm(comoPregunta(k)))))

  // 8 · Archivos: cada uno una vez, salvo que la persona lo pida.
  const pedidosAdj = new Set([...sits, ...preguntas].flatMap((s) => lista(s.adjuntos)))
  const adjuntos = [...new Set([...lista(paso.adjuntos), ...pedidosAdj])].filter((a) => pedidosAdj.has(a) || !marcas.adjuntos.has(a))

  const hechos = ['saludo', ...recordar]
  if (valor) hechos.push('valor')
  if (precio || sinPrecio) hechos.push(`precio:${clave}`)
  for (const a of adjuntos) hechos.push(`adj:${a}`)
  for (const k of preguntar) hechos.push(`preg:${k}`, ...(insiste ? [`min:${k}`] : []))

  const pedidoAhora = deCatalogo ? leerPedido(ficha.pedido, n) : null
  const plan = {
    ...base, modo: 'ia', paso: paso.id,
    objetivo: precio?.tipo === 'minimo'
      ? `Explica con amabilidad que el pedido empieza desde ${precio.bloques[0].cantidad} ${n.precios.unidad.varios} (pidió ${ficha.cantidad}) y da ese total. No calcules el de ${ficha.cantidad}.`
      : economico && deCatalogo && !precio ? 'Dile con amabilidad que el modelo nuestro que eligió ya es de los más accesibles de esa línea y sigue con lo que toca. No hables así de lo que vio en otra tienda. No des montos.'
      : economico ? 'Ofrece la opción más accesible con los montos del encargo. No repitas el presupuesto que dijo la persona.' : paso.objetivo,
    saludar: !marcas.saludo_dado && !inicial.length,
    instrucciones: [...recordatorios.map((r) => `Ya se lo habías dicho; recuérdaselo en pocas palabras: «${r}»`), ...sits.filter((s) => s.instruccion).slice(0, 3).map((s) => llenar(s.instruccion, vars))],
    recordatorios, estilo: estiloDe(n, marcas, base),
    texto_inicial: inicial, texto_valor: valor, precio, respuestas, respuestas_libres, tambien_vale, preguntar,
    textos_preguntas: preguntar.map((k) => ({ dato: k, pregunta: comoPregunta(k) })), pregunta_opcional,
    no_preguntar: [...n.ficha.campos.filter((c) => ficha[c.id] != null && !(reelige && c.id === 'modelo')).map((c) => c.id), ...lista(n.ficha.nunca_preguntar).map((c) => c.id)],
    precio_ya_dado: marcas.precio_dado, adjuntos, adjuntos_ya_enviados: [...marcas.adjuntos].filter((a) => !adjuntos.includes(a)),
    nombre: ficha.nombre || null,
    datos_del_producto: deCatalogo ? [...detalles(pedidoAhora), ...nombradosEn(pedidoAhora, mensaje, n).flatMap((p) => detalles({ items: [] }, [p])), ...opcionesDeLinea(pedidoAhora)] : [],
    ejemplo: paso.ejemplo && precio?.tipo !== 'minimo' && !economico ? n.ejemplos[paso.ejemplo] : null,
    hechos,
  }
  plan.respaldo = respaldo(plan, n, vars)
  return plan
}

// Qué evitar para no sonar a sistema: lo que nunca se dice, lo que ya dijo hace poco y lo que solo se dice una vez.
function estiloDe(n, marcas, base) {
  const e = n.negocio.estilo
  if (!e) return null
  const pasa = [...base.situaciones, ...base.preguntas_frecuentes.map((q) => `pregunta_${q}`)]
  return {
    evitar: lista(e.evitar), usadas: lista(e.muletillas).filter((x) => dice(marcas.texto_reciente || '', x)),
    ya_dicho: lista(e.una_vez).filter((x) => lista(x.frases).some((q) => (marcas.texto_agente || '').includes(norm(q))) && !lista(x.salvo).some((s) => pasa.includes(s))),
    anteriores: marcas.texto_agente || '',
  }
}

// Si la IA falla dos veces sale esto: textos del negocio, con todo lo que tocaba decir.
function respaldo(plan, n, vars) {
  const primero = [plan.saludar && llenar(n.textos.saludo, vars), ...plan.texto_inicial, plan.texto_valor].filter(Boolean).join('\n')
  const out = [primero, plan.precio?.texto, ...plan.recordatorios, ...plan.respuestas, plan.textos_preguntas.map((p) => p.pregunta).join(' ')].filter(Boolean)
  return juntar(out.length ? out : [llenar(n.textos.generico, vars)], n.negocio.formato.mensajes_max)
}
