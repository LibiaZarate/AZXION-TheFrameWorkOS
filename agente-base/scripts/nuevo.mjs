// npm run nuevo -- /ruta/del/proyecto/agente
// Copia la base completa a un proyecto nuevo. No pisa nada que ya exista.
import { cpSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join, relative, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marcarEjemplo } from './pendientes.mjs'

const base = fileURLToPath(new URL('..', import.meta.url))
const destino = process.argv[2] && resolve(process.argv[2])
const mal = (m) => { console.error(`✗ ${m}`); process.exit(1) }
if (existsSync(join(base, 'negocio', '.ejemplo.json'))) mal('Esto ya es el proyecto de un negocio: copiarlo llevaría sus datos a otro. Crea el nuevo desde la base.')
if (!destino) mal('Di dónde va: npm run nuevo -- /ruta/del/proyecto/agente')
const rel = relative(base, destino)
if (!rel.startsWith('..') && !isAbsolute(rel)) mal('El proyecto nuevo no puede quedar dentro de la base.')
if (existsSync(destino) && readdirSync(destino).length) mal(`Ya hay archivos en ${destino}. No toqué nada.`)
for (const f of ['motor', 'api', 'scripts', 'pruebas', 'negocio', 'public', 'package.json', 'package-lock.json', 'vercel.json', '.env.example', '.gitignore', 'README.md', 'CONTRATO.md']) {
  if (existsSync(join(base, f))) cpSync(join(base, f), join(destino, f), { recursive: true })
}
marcarEjemplo(join(destino, 'negocio'))
console.log(`✓ Agente nuevo en ${destino}

Sigue esto:
  1. npm install
  2. Llena negocio/            (npm run revisar dice qué falta)
  3. npm test                  (sin IA, no cuesta)
  4. npm run probar            (platica con él en tu navegador)
  5. npm run examen            (las conversaciones de examen con la IA real)`)
