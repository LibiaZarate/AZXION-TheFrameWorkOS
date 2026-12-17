// Seguimientos. Responde una sola pregunta: ¿a esta persona le toca uno AHORA?
// Los topes viven aquí para que un error del reloj no mande el mismo mensaje toda la noche.
import { llenar, vacio, enZona } from './util.js'
import { plano, leerFicha, pasosHechos, esLead } from './ficha.js'
import { variables } from './decidir.js'
import { revisar } from './revisar.js'

const HORA = 3600 * 1000
const ms = (r) => Date.parse(r.ts || r.created_at || r.CreatedAt || '')

export function seguimiento({ lead, conversacion, ahora }, n) {
  const s = n.negocio.seguimientos
  const no = (motivo) => ({ ruta: 'nada', motivo })
  if (!s?.activos) return no('los seguimientos están apagados')
  const f = plano(lead)
  if (pausado(f)) return no('una persona tiene pausado el agente')
  if (entregado(f)) return no('ya lo atiende una persona')
  if (f.cerrado_at) return no('la conversación se cerró')
  const filas = (conversacion || []).map(plano).filter((r) => Number.isFinite(ms(r))).sort((a, b) => ms(a) - ms(b))
  if (!filas.length) return no('no hay mensajes con hora')
  if (esLead(filas.at(-1))) return no('la persona escribió al último: le toca respuesta, no seguimiento')
  const hechos = pasosHechos(lead)
  const van = [...hechos].filter((x) => x.startsWith('seg:')).length
  if (van >= s.maximo_por_persona || van >= s.lista.length) return no('ya se mandaron todos los permitidos')
  const { h, fecha } = enZona(ahora, n.negocio.zona_horaria)
  if (h < (s.desde_hora ?? 9) || h >= (s.hasta_hora ?? 20)) return no('fuera de horario')
  const suyos = filas.filter(esLead)
  if (!suyos.length) return no('la persona nunca ha escrito')
  if (van && String(f.ultimo_seguimiento_at || '').slice(0, 10) === fecha) return no('ya recibió uno hoy')
  const toca = s.lista[van]
  const horas = (ahora - ms(filas.at(-1))) / HORA
  if (horas < toca.despues_horas) return no(`faltan ${Math.ceil(toca.despues_horas - horas)} horas`)

  const vars = variables(n, leerFicha(lead, n), ahora)
  // Si al texto le falta un dato (por ejemplo, el modelo), sale el de respaldo.
  const propio = llenar(n.textos[toca.texto], vars)
  const texto = toca.si_falta_dato && /\{\w+\}/.test(propio) ? llenar(n.textos[toca.si_falta_dato], vars) : propio
  const fallas = revisar([texto], { modo: 'fijo', paso: 'seguimiento' }, n, { fijo: true })
  if (fallas.length) return no(`el texto «${toca.texto}» no pasó la revisión: ${fallas.join(' | ')}`)
  // WhatsApp: a 24 horas del último mensaje de la persona, solo se puede mandar una plantilla aprobada.
  const ventana = ahora - ms(suyos.at(-1)) < 24 * HORA
  if (!ventana && !toca.plantilla) return no('pasaron 24 horas y este seguimiento no tiene plantilla aprobada')
  return {
    ruta: 'seguimiento', numero: van + 1, mensajes: [texto], plantilla: ventana ? null : toca.plantilla,
    guardar: { agente_pasos: [...hechos, `seg:${van + 1}`].join(','), ultimo_seguimiento_at: `${fecha} ${enZona(ahora, n.negocio.zona_horaria).hora}` },
  }
}

export const pausado = (f) => ['true', '1', 'si', 'sí', 'on'].includes(String(f.bot_pausado ?? '').trim().toLowerCase())
export const entregado = (f) => !vacio(f.entregado_at)
