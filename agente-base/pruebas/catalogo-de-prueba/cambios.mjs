// El negocio de prueba de siempre, pero vendiendo por catálogo.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const aqui = (f) => fileURLToPath(new URL(f, import.meta.url))
export function carpetaCatalogo(cambiar = (x) => x) {
  const d = mkdtempSync(join(tmpdir(), 'catalogo-'))
  cpSync(aqui('../negocio-de-prueba/'), d, { recursive: true })
  const ed = (f, ...pares) => writeFileSync(join(d, f), pares.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error(`${f}: ${a}`); return s.replace(a, b) }, readFileSync(join(d, f), 'utf8')))
  writeFileSync(join(d, 'catalogo.yaml'), cambiar(readFileSync(aqui('catalogo.yaml'), 'utf8')))
  writeFileSync(join(d, 'precios.yaml'), 'modo: catalogo\n')
  ed('ficha.yaml', ['campos:\n', `campos:
  - { id: pedido, columna: pedido, tipo: catalogo }
  - { id: linea, columna: linea, tipo: catalogo, pregunta: ¿Qué estás buscando?, se_nota_si_dice: [que estas buscando] }
  - { id: modelo, columna: modelo, tipo: catalogo, pregunta: ¿Cuál te gustó?, se_nota_si_dice: [cual te gusto] }
  - { id: medida, columna: medida, tipo: catalogo, pregunta: ¿Qué medida necesitas?, se_nota_si_dice: [que medida] }
  - { id: total, columna: total, tipo: catalogo }
`])
  ed('secuencia.yaml', ['listo_si: [precio_dado, cantidad]', 'listo_si: [precio_dado, modelo, medida]'], ['adelantar_si: [cantidad]', 'adelantar_si: [linea]'], ['pide: [cantidad]', 'pide: [linea, modelo, medida]'], ['pide_con_contexto: [cantidad, fecha_evento]', 'pide_con_contexto: [linea, modelo, medida]'])
  ed('calificacion.yaml', ['{ dato: cantidad, minimo: 100 }, { dato: fecha_evento }', '{ dato: total, minimo: 30000 }'])
  return d
}
