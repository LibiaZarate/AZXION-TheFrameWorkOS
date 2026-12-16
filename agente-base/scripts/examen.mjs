// npm run examen            con la llave de OpenRouter (.env)
// npm run examen -- local   con Claude Code de esta computadora, sin llave
// npm run examen -- local 02   solo los casos cuyo archivo contenga «02»
import { cargarNegocio, DIR_NEGOCIO } from '../motor/cargar.js'
import { iaOpenRouter, iaClaudeLocal } from '../motor/ia.js'
import { leerCasos, correrCaso } from './casos.mjs'

try { process.loadEnvFile('.env') } catch { /* sin .env */ }
const args = process.argv.slice(2)
const local = args.includes('local')
const filtro = args.find((a) => a !== 'local')
const ia = local ? iaClaudeLocal() : iaOpenRouter()
if (!ia) { console.error('Falta OPENROUTER_API_KEY en .env. Para probar sin llave: npm run examen -- local'); process.exit(1) }

const negocio = cargarNegocio(DIR_NEGOCIO)
const casos = leerCasos(DIR_NEGOCIO).filter((c) => !filtro || c.archivo.includes(filtro))
let bien = 0, respaldos = 0, turnos = 0
for (const caso of casos) {
  const r = await correrCaso(caso, { negocio, ia: () => ia })
  if (r.ok) bien++
  console.log(`\n${r.ok ? '✓' : '✗'} ${r.caso}`)
  for (const t of r.turnos) {
    turnos++
    if (t.salida.revision.some((x) => x.includes('respaldo'))) respaldos++
    console.log(`  Persona: ${t.persona}`)
    for (const m of t.salida.mensajes) console.log(`  Agente:  ${m.replace(/\n/g, '\n           ')}`)
    console.log(`           [${t.salida.ruta} · ${t.salida.paso} · ${t.salida.estatus || 'sin estatus'}]`)
    for (const x of t.salida.revision) console.log(`           revisión → ${x}`)
    for (const f of t.fallas) console.log(`           ✗ ${f}`)
  }
}
const costo = ia.uso.reduce((a, u) => a + (u.costo || 0), 0)
console.log(`\n${bien} de ${casos.length} conversaciones bien · ${respaldos} de ${turnos} turnos salieron con texto de respaldo${costo ? ` · costo ${costo.toFixed(4)} USD` : ''}`)
process.exit(bien === casos.length ? 0 : 1)
