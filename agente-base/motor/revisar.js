// Paso 4 · Revisar (código). Nada sale sin pasar por aquí. Devuelve las fallas en palabras
// que la IA entiende, para que escriba otra versión.
import { norm, lista, escapa } from './util.js'
import { montosEn, pesos } from './precios.js'
import { esCatalogo, modelosInventados } from './catalogo.js'

export const FALTA_VALOR = 'Primero di en una o dos líneas qué es y por qué vale (texto_valor), y después el precio.'
export const FALTA_PREGUNTA = 'Falta la pregunta de este turno: '
// «Tal cual» acepta que la una a su frase («depende del modelo, así que el equipo te confirma…»), no que la cambie.
const casiIgual = (r, t) => {
  const p = [...new Set(norm(r).match(/[a-zñ]{4,}|\d+/g) || [])]
  return t.includes(norm(r).replace(/[.!]+$/, '')) || (p.length > 3 && p.filter((w) => t.includes(w)).length / p.length >= 0.85)
}
const largas = (t) => [...new Set(norm(t).match(/[a-zñ]{6,}/g) || [])]
// ¿Aparece el mensaje de valor? Basta con algunas de sus palabras, porque la IA puede acortarlo.
export const traeValor = (texto, valor) => {
  const p = largas(valor), t = norm(texto)
  return p.filter((x) => t.includes(x)).length >= Math.min(3, p.length)
}
const primerMonto = (t) => { const i = t.search(/\$\s?\d/); return i < 0 ? t.length : i }

export function revisar(mensajes, plan, n, { fijo = false } = {}) {
  const f = n.negocio.formato
  const todo = mensajes.join('\n')
  const t = norm(todo)
  const fallas = []
  if (!t) return ['No escribiste ningún mensaje.']
  if (mensajes.length > f.mensajes_max) fallas.push(`Son ${mensajes.length} mensajes; el máximo es ${f.mensajes_max}.`)
  if (/\{\w+\}/.test(todo)) fallas.push('Quedó una variable sin llenar entre llaves.')
  if (/\*\*|^#|\[\[|\{\{/m.test(todo)) fallas.push('Escribe texto plano, sin markdown ni marcas.')
  const preguntas = (todo.match(/\?/g) || []).length
  if (preguntas > f.preguntas_max) fallas.push(`Hiciste ${preguntas} preguntas; el máximo es ${f.preguntas_max}.`)
  if ((todo.match(/\p{Extended_Pictographic}/gu) || []).length > f.emojis_max) fallas.push(`Usaste demasiados emojis; el máximo es ${f.emojis_max}.`)

  // Montos: solo los del encargo. Cualquier otro lo inventó la IA.
  const escritos = plan.modo === 'fijo' ? [todo] : [plan.precio?.texto, plan.texto_valor, ...lista(plan.respuestas), ...lista(plan.recordatorios), ...lista(plan.texto_inicial), ...lista(plan.textos_preguntas).map((p) => p.pregunta), ...lista(plan.permitido)]
  const permitidos = new Set(montosEn([...escritos, ...lista(plan.precio?.montos)].join(' ')))
  const inventados = montosEn(todo).filter((x) => !permitidos.has(x))
  if (inventados.length) fallas.push(`Quita ${inventados.map(pesos).join(', ')}: no viene en el encargo.${plan.precio_ya_dado && !plan.precio ? ' El precio ya se dio.' : ''}`)

  for (const r of n.prohibido) {
    if (lista(r.excepto_paso).includes(plan.paso)) continue
    let x = t
    for (const e of lista(r.excepto)) x = x.split(norm(e)).join(' ')
    const frase = lista(r.frases).some((p) => new RegExp(`(^|[^a-z0-9ñ])${escapa(norm(p))}`).test(x))
    if (frase || (r.patron && new RegExp(r.patron).test(x))) fallas.push(r.motivo)
  }
  if (fijo) return [...new Set(fallas)]

  if (esCatalogo(n)) for (const x of modelosInventados(todo, plan.dijo || '', n)) fallas.push(`Quita «${x}»: no es un modelo del catálogo.`)

  for (const [i, m] of mensajes.entries()) {
    if (m.split('\n').filter((l) => l.trim()).length > f.lineas_max + lista(plan.precio?.texto?.split('\n')).length + lista(plan.respuestas).length) fallas.push(`El mensaje ${i + 1} es muy largo; máximo ${f.lineas_max} líneas.`)
    if (m.length > 700) fallas.push(`El mensaje ${i + 1} es demasiado largo.`)
  }
  if (plan.precio) {
    const faltan = plan.precio.bloques.flatMap((b) => b.lineas.map((l) => l.total)).filter((x) => !todo.includes(x))
    if (faltan.length) fallas.push(`Copia esta frase tal cual: «${plan.precio.texto}»`)
    if (plan.texto_valor && !traeValor(todo.slice(0, primerMonto(todo)), plan.texto_valor)) fallas.push(FALTA_VALOR)
  }
  if (plan.cierra_platica) {
    if (preguntas) fallas.push('Es el cierre: no hagas preguntas.')
    if (!/equipo|una persona|propietari/.test(t)) fallas.push('Di que una persona del equipo sigue con ella por aquí.')
    for (const d of lista(plan.debe_decir)) if (!(norm(d).match(/[a-zñ]{4,}|\d+/g) || [norm(d)]).some((w) => t.includes(w))) fallas.push(`No puede faltar: «${d}».`)
  }
  const libres = lista(plan.respuestas_libres)
  for (const r of libres) {
    if (lista(plan.tambien_vale?.[r]).some((v) => t.includes(norm(v)))) continue
    const enlaces = r.match(/https?:\S+/g) || [], numeros = r.replace(/https?:\S+/g, '').match(/\d+/g) || [], p = largas(r)
    // Puede contestar solo la parte que le preguntaron («hoy abrimos hasta las 20:00»), pero algo de la respuesta tiene que estar.
    if (enlaces.some((d) => !todo.includes(d)) || (numeros.length && !numeros.some((d) => todo.includes(d))) || p.filter((w) => t.includes(w.slice(0, 6))).length < Math.min(numeros.length ? 1 : 2, p.length)) fallas.push(`Te faltó contestar bien esto: «${r}»`)
  }
  for (const r of lista(plan.respuestas)) if (!libres.includes(r) && r.length <= 140 && !casiIgual(r, t)) fallas.push(`Copia tal cual esta respuesta: «${r}»`)
  if (plan.saludar && n.negocio.se_presenta_como && !t.includes(norm(n.negocio.se_presenta_como))) fallas.push(`Preséntate: di que eres ${n.negocio.se_presenta_como}.`)
  if (lista(plan.preguntar).length && !preguntas && !plan.pregunta_opcional) fallas.push(`${FALTA_PREGUNTA}${plan.textos_preguntas[0].pregunta}`)

  // No volver a preguntar lo que ya se sabe ni lo que nunca se pregunta.
  const vigilados = [...n.ficha.campos, ...lista(n.ficha.nunca_preguntar)].filter((c) => plan.no_preguntar.includes(c.id))
  for (const q of (todo.match(/[^.!?¿\n]*¿?[^.!?¿\n]*\?/g) || []).map(norm)) {
    for (const c of vigilados) if (lista(c.se_nota_si_dice).some((x) => q.includes(norm(x)))) fallas.push(`No preguntes por «${c.id}»: ya se sabe o nunca se pregunta.`)
  }
  // Repetir con otras palabras lo que ya dijo el texto inicial.
  const inicial = lista(plan.texto_inicial).join(' ')
  if (inicial) {
    const yaDicho = norm(inicial)
    const resto = lista(plan.texto_inicial).reduce((x, i) => x.replace(i, ''), todo)
    if (resto.split(/[.!?\n]+/).some((o) => { const p = largas(o); return p.length >= 3 && p.filter((w) => yaDicho.includes(w)).length / p.length >= 0.6 })) fallas.push(`No repitas esto, ya se dijo: «${inicial}»`)
  }
  const nombre = norm(plan.nombre)
  if (nombre.length > 1 && mensajes.filter((m) => new RegExp(`\\b${escapa(nombre)}\\b`).test(norm(m))).length > 1) fallas.push('Usa su nombre una sola vez.')
  return [...new Set(fallas)]
}

// Cómo suena. Estas fallas piden otra versión, pero nunca mandan el texto de respaldo.
const DE_TU = /\b(te|tu|tus|ti|contigo|tienes|quieres|puedes|gustaria verte|prefieres|dime|cuentame|necesitas|buscas)\b/
const DE_USTED = /\b(usted|su visita|su nombre|le gustaria|le queda|digame|cuenteme|quiere usted|puede usted)\b/
export function revisarEstilo(mensajes, plan) {
  const e = plan.estilo
  if (!e) return []
  const fuera = [plan.precio?.texto, plan.texto_valor, ...lista(plan.respuestas), ...lista(plan.texto_inicial), ...lista(plan.textos_preguntas).map((p) => p.pregunta)].filter(Boolean)
  const mio = norm(fuera.reduce((x, y) => x.split(y).join(' '), mensajes.join('\n')))
  const fallas = []
  for (const x of [...e.usadas, ...e.evitar]) if (new RegExp(`(^|[^a-z0-9ñ])${escapa(norm(x))}`).test(mio)) fallas.push(`Quita «${x}» y dilo como lo diría una persona, o no lo digas.`)
  for (const x of e.ya_dicho) if (lista(x.frases).some((q) => mio.includes(norm(q)))) fallas.push(`Ya le dijiste ${x.que}: no lo repitas.`)
  for (const o of mio.split(/[.!?]+\s/).map((x) => x.trim())) if (o.length > 30 && e.anteriores.includes(o)) fallas.push(`Ya habías dicho «${o}»: no lo repitas.`)
  if (plan.tratamiento === 'usted' ? DE_TU.test(mio) : DE_USTED.test(mio)) fallas.push(`Escribe todo de ${plan.tratamiento === 'usted' ? 'usted' : 'tú'}.`)
  return [...new Set(fallas)]
}

// La IA a veces anuncia el precio y no lo escribe. Va en su propio renglón, antes de la pregunta final.
export function ponerPrecio(mensajes, plan, max) {
  const todo = mensajes.join('\n')
  const bloque = [plan.texto_valor && !traeValor(todo, plan.texto_valor) && plan.texto_valor, plan.precio.texto].filter(Boolean).join('\n')
  const ultimo = mensajes.at(-1) || ''
  const i = ultimo.lastIndexOf('¿')
  const antes = i < 0 ? ultimo : ultimo.slice(0, i).trim(), pregunta = i < 0 ? '' : ultimo.slice(i)
  const cola = [bloque, pregunta].filter(Boolean).join('\n')
  return mensajes.length < max && antes ? [...mensajes.slice(0, -1), antes, cola] : [...mensajes.slice(0, -1), [antes, cola].filter(Boolean).join('\n')]
}

// Si lo único que falla es el orden, se arregla sin pagar otra llamada.
export function anteponerValor(mensajes, valor, max) {
  // Si la IA ya lo había puesto, pero después del precio, se mueve en vez de repetirse.
  const out = mensajes.map((m) => m.replace(valor, '').replace(/\n\s*\n/g, '\n').trim()).filter(Boolean)
  if (traeValor(out.join('\n'), valor)) return mensajes
  const i = out.findIndex((m) => /\$\s?\d/.test(m))
  const hola = out[i]?.match(/^¡?hola[^.!\n$]*[.!]/i)?.[0]
  if (hola) { out[i] = out[i].slice(hola.length).trim(); valor = `${hola} ${valor}` }
  if (out.length < max) out.splice(Math.max(i, 0), 0, valor)
  else out[Math.max(i, 0)] = valor + '\n' + out[Math.max(i, 0)]
  return out
}
