// Compara negocio/ con el ejemplo con el que nació. Lo que siga igual es lo que falta llenar.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const MARCA = '.ejemplo.json'
// Siempre hay que cambiarlos. Los demás solo si todavía hablan del negocio de ejemplo.
const SIEMPRE = ['negocio.yaml', 'ficha.yaml', 'precios.yaml', 'preguntas.yaml', 'calificacion.yaml', 'tono.md', 'textos/valor.md']
const DEL_EJEMPLO = /pastel|porcion|relleno|unicornio|para \d+ personas/i

function archivos(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((f) => f.name.startsWith('.') ? [] : f.isDirectory() ? archivos(join(dir, f.name), base) : [relative(base, join(dir, f.name))]).sort()
}
// Sin comentarios ni espacios: borrar un comentario no cuenta como llenarlo.
const huella = (ruta) => createHash('sha256').update(readFileSync(ruta, 'utf8').replace(/^\s*#.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ')).digest('hex').slice(0, 16)

export const marcarEjemplo = (dir) => writeFileSync(join(dir, MARCA), JSON.stringify(Object.fromEntries(archivos(dir).map((f) => [f, huella(join(dir, f))])), null, 1) + '\n')

export function pendientes(dir) {
  if (!existsSync(join(dir, MARCA))) return null
  const antes = JSON.parse(readFileSync(join(dir, MARCA), 'utf8'))
  return archivos(dir).filter((f) => antes[f] === huella(join(dir, f)) && (SIEMPRE.includes(f) || DEL_EJEMPLO.test(readFileSync(join(dir, f), 'utf8'))))
}
