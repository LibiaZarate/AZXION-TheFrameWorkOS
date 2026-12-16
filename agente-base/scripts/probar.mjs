// npm run probar            platica con el agente en tu navegador (con la llave de .env)
// npm run probar -- local   lo mismo con Claude Code de esta computadora, sin llave
// Nada sale de aquí: no manda mensajes ni guarda en ninguna base.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { cargarNegocio } from '../motor/cargar.js'
import { atender } from '../api/agente.js'
import { iaOpenRouter, iaClaudeLocal } from '../motor/ia.js'

try { process.loadEnvFile('.env') } catch { /* sin .env */ }
const local = process.argv.includes('local')
const puerto = Number(process.env.PORT) || 4173
const pagina = readFileSync(new URL('./simulador.html', import.meta.url))

createServer(async (req, res) => {
  const json = (estado, cuerpo) => { res.writeHead(estado, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(cuerpo)) }
  if (req.method === 'GET') {
    if (req.url !== '/') return json(404, { error: 'No existe.' })
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    return res.end(pagina)
  }
  // Solo acepta su propia página: otra pestaña no puede gastar tu IA.
  if (req.headers['content-type'] !== 'application/json' || !/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || '')) return json(403, { error: 'No permitido.' })
  try {
    let cuerpo = ''
    for await (const x of req) { cuerpo += x; if (cuerpo.length > 500000) return json(413, { error: 'Demasiado largo.' }) }
    const negocio = cargarNegocio() // se relee en cada mensaje: cambias un archivo y lo ves al momento
    if (req.url === '/info') return json(200, { nombre: negocio.negocio.nombre, campos: negocio.ficha.campos.map((c) => ({ columna: c.columna, id: c.id })), estatus: negocio.calificacion.estatus })
    const r = await atender({ ...JSON.parse(cuerpo), modo: 'prueba' }, { ia: local ? iaClaudeLocal() : iaOpenRouter(), negocio })
    json(r.estado, r.cuerpo)
  } catch (e) { json(500, { error: e.message }) }
}).listen(puerto, '127.0.0.1', () => console.log(`Abre http://localhost:${puerto}  (Ctrl+C para cerrar)`))
