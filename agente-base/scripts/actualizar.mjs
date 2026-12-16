// npm run actualizar -- /ruta/del/proyecto/agente
// Lleva una mejora del motor a un proyecto que ya existe. NUNCA toca su carpeta negocio/.
import { cpSync, existsSync, rmSync, readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const base = fileURLToPath(new URL('..', import.meta.url))
const destino = process.argv[2] && resolve(process.argv[2])
const mal = (m) => { console.error(`✗ ${m}`); process.exit(1) }
if (!destino || !existsSync(join(destino, 'negocio', 'negocio.yaml')) || !existsSync(join(destino, 'motor', 'index.js'))) mal('Ahí no hay un agente hecho con esta base.')
if (resolve(base) === destino) mal('Esa es la base misma.')
const git = (...a) => { try { return execFileSync('git', ['-C', destino, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return null } }
const cambios = git('status', '--porcelain', '--', '.')
if (cambios === null) mal('Ese proyecto no está en Git, así que no habría forma de regresar. No toqué nada.')
if (cambios) mal('Ese proyecto tiene cambios sin guardar en Git. Guárdalos primero. No toqué nada.')
const version = (d) => readFileSync(join(d, 'motor', 'index.js'), 'utf8').match(/VERSION = '([^']+)'/)?.[1]
const antes = version(destino)
for (const d of ['motor', 'api', 'scripts', 'pruebas']) {
  rmSync(join(destino, d), { recursive: true, force: true })
  cpSync(join(base, d), join(destino, d), { recursive: true })
}
for (const f of ['CONTRATO.md', 'README.md', 'package.json', 'package-lock.json']) if (existsSync(join(base, f))) cpSync(join(base, f), join(destino, f))
console.log(`✓ Motor ${antes} → ${version(destino)}. negocio/ quedó igual.\nAntes de publicar: npm install, npm run revisar, npm test y npm run examen.`)
