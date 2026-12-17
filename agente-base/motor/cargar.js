// Lee la carpeta negocio/ y la valida. Si algo está mal, el error dice qué archivo y qué dato.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'
import { validar } from './validar.js'
import { sinComentarios } from './util.js'

// Dentro de una app empaquetada (Next.js) esta ruta no sirve: ahí se llama cargarNegocio(ruta).
export const DIR_NEGOCIO = join(dirname(fileURLToPath(import.meta.url)), '..', 'negocio')

function yaml(dir, nombre) {
  const ruta = join(dir, nombre)
  if (!existsSync(ruta)) throw new Error(`negocio/${nombre}: no existe`)
  return leerYaml(readFileSync(ruta, 'utf8'), `negocio/${nombre}`)
}

export function leerYaml(texto, nombre) {
  let x
  try { x = YAML.parse(texto) || {} } catch (e) { throw new Error(`${nombre}: no se pudo leer (${e.message})`) }
  // { persona: Hola, quiero info } se lee mal: la coma parte el texto en dos sin avisar.
  const busca = (o) => {
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) {
      if (v === null && /\s/.test(k.trim())) throw new Error(`${nombre}: «${k}» quedó cortado por una coma dentro de { }. Pon el texto completo entre comillas`)
      busca(v)
    }
  }
  busca(x)
  return x
}

function md(dir, nombre) {
  const ruta = join(dir, nombre)
  return existsSync(ruta) ? sinComentarios(readFileSync(ruta, 'utf8')) : ''
}

function carpeta(dir) {
  if (!existsSync(dir)) return {}
  return Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => [f.slice(0, -3), md(dir, f)]))
}

export function cargarNegocio(dir = DIR_NEGOCIO) {
  const n = {
    negocio: yaml(dir, 'negocio.yaml'),
    ficha: yaml(dir, 'ficha.yaml'),
    precios: yaml(dir, 'precios.yaml'),
    catalogo: existsSync(join(dir, 'catalogo.yaml')) ? yaml(dir, 'catalogo.yaml') : null,
    secuencia: yaml(dir, 'secuencia.yaml'),
    situaciones: yaml(dir, 'situaciones.yaml').situaciones,
    preguntas: yaml(dir, 'preguntas.yaml').preguntas,
    calificacion: yaml(dir, 'calificacion.yaml'),
    prohibido: yaml(dir, 'prohibido.yaml').reglas,
    segmentos: existsSync(join(dir, 'segmentos.yaml')) ? yaml(dir, 'segmentos.yaml').segmentos || [] : [],
    tono: md(dir, 'tono.md'),
    reglas: md(dir, 'reglas-de-oro.md'),
    textos: carpeta(join(dir, 'textos')),
    ejemplos: carpeta(join(dir, 'ejemplos')),
    cambios: md(dir, 'CAMBIOS.md'), // opcional: la bitácora que ve el dueño en el tablero
  }
  validar(n)
  return n
}

let memo = null
export const negocioPorOmision = () => (memo ||= cargarNegocio())
