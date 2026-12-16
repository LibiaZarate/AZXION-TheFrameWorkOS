// POST /api/agente · Lo llama quien recibe los mensajes (n8n, la app…) una vez por turno.
// Contrato completo: CONTRATO.md. Clave: Authorization: Bearer <AGENTE_CLAVE>
import { createHash, timingSafeEqual } from 'node:crypto'
import { responder, seguimiento, VERSION } from '../motor/index.js'
import { negocioPorOmision } from '../motor/cargar.js'
import { iaOpenRouter } from '../motor/ia.js'

const huella = (s) => createHash('sha256').update(String(s)).digest()
function autorizado(req) {
  const clave = (process.env.AGENTE_CLAVE || '').trim()
  const dada = String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim()
  return clave.length >= 24 && !!dada && timingSafeEqual(huella(clave), huella(dada))
}

export async function atender(entrada, { ia, negocio } = {}) {
  const mal = (estado, error) => ({ estado, cuerpo: { error } })
  if (!entrada || typeof entrada !== 'object') return mal(400, 'Falta el cuerpo en JSON.')
  if (JSON.stringify(entrada).length > 400000) return mal(413, 'La conversación es demasiado grande.')
  const n = negocio || negocioPorOmision()
  const real = entrada.modo !== 'prueba'
  if (real && n.negocio.estado !== 'listo') return mal(409, 'Este agente todavía tiene el negocio de ejemplo. Llena negocio/ y cambia «estado» a listo.')
  const ahora = entrada.ahora ? Date.parse(entrada.ahora) : Date.now()
  if (!Number.isFinite(ahora)) return mal(400, '«ahora» no es una fecha válida.')
  if (entrada.accion === 'seguimiento') return { estado: 200, cuerpo: seguimiento({ ...entrada, ahora }, n) }
  if (entrada.lead == null || typeof entrada.mensaje !== 'string') return mal(400, 'Faltan «lead» o «mensaje».')
  if (!ia) return mal(503, 'Falta la llave de la IA. Avisa a una persona para que conteste.')
  const t0 = Date.now()
  const s = await responder({ ...entrada, con_traza: !real && entrada.con_traza }, { ia, negocio: n })
  return { estado: 200, cuerpo: { ...s, uso: { ms: Date.now() - t0, llamadas: ia.uso } } }
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Solo POST.' })
  if (!autorizado(req)) return res.status(401).json({ error: 'No autorizado.' })
  try {
    const entrada = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    const { estado, cuerpo } = await atender(entrada, { ia: iaOpenRouter() })
    res.status(estado).json(cuerpo)
  } catch (e) {
    console.error('agente', VERSION, e?.message)
    res.status(500).json({ error: 'El agente falló. Avisa a una persona para que conteste.' })
  }
}
