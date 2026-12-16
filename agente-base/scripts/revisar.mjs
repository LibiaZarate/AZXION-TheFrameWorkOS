// npm run revisar · ¿Los archivos del negocio están bien y completos?
import { cargarNegocio, DIR_NEGOCIO } from '../motor/cargar.js'
import { cotizar, minimoPara, unitario, pesos } from '../motor/precios.js'
import { leerPedido } from '../motor/catalogo.js'
import { pendientes } from './pendientes.mjs'
import { leerCasos } from './casos.mjs'

let n, casos
try { n = cargarNegocio(DIR_NEGOCIO); casos = leerCasos(DIR_NEGOCIO).length } catch (e) { console.error(`✗ ${e.message}`); process.exit(1) }
console.log(`✓ Los archivos de «${n.negocio.nombre}» se entienden entre sí.\n`)

console.log('PRECIOS QUE VA A DAR (compáralos con los tuyos):')
if (n.precios.modo === 'por_cantidad') {
  const rutas = [null, ...Object.keys(n.precios.cantidades.minimo_por_ruta || {})]
  for (const r of rutas) console.log(`  mínimo${r ? ` para ${r}` : ''}: ${minimoPara(n, r)}`)
  const cortes = n.precios.opciones.flatMap((o) => (o.desde || []).flatMap((e) => [e.cantidad - 1, e.cantidad]))
  const min = n.precios.cantidades.minimo
  for (const q of [...new Set([min, n.precios.cantidades.ejemplo, ...cortes])].filter((q) => q >= min).sort((a, b) => a - b)) console.log(`  ${cotizar(n, { cantidad: q }).texto}`)
  // Un escalón mal puesto hace que pedir más salga más barato que pedir menos.
  for (const o of n.precios.opciones) for (const e of o.desde || []) {
    const antes = unitario(o, e.cantidad - 1) * (e.cantidad - 1), ya = e.precio * e.cantidad
    if (antes > ya) console.log(`  ⚠ ${o.nombre}: ${e.cantidad - 1} cuestan ${pesos(antes)} y ${e.cantidad} cuestan ${pesos(ya)}. ¿Así lo quieres?`)
  }
} else if (n.precios.modo === 'catalogo') {
  for (const l of n.catalogo.lineas) {
    const r = cotizar(n, { pedido: l.nombre })
    console.log(`\n  ${l.nombre}: ${r.texto ? r.texto.split('\n')[0] : `se cotiza → «${r.respuesta}»`}`)
    for (const p of l.productos || []) console.log(`    ${cotizar(n, {}, { catalogo: { ped: leerPedido(p.nombre, n) } }).texto}`)
  }
} else console.log(`  ${(cotizar(n, {})?.texto || n.precios.respuesta).replace(/\n/g, '\n  ')}`)

const faltan = pendientes(DIR_NEGOCIO)
console.log(`\nConversaciones de examen: ${casos}`)
if (faltan === null) console.log('\nEsta es la base. Para un proyecto nuevo: npm run nuevo -- <carpeta>')
else if (faltan.length) {
  console.log(`\nFALTA LLENAR (${faltan.length} archivos siguen igual que el ejemplo):`)
  for (const f of faltan) console.log(`  · negocio/${f}`)
} else console.log('\n✓ Ya no queda nada del ejemplo.')
console.log(`\nEstado: ${n.negocio.estado}${n.negocio.estado === 'ejemplo' ? ' → no contesta a clientes reales' : ''}`)
if (n.negocio.estado === 'listo' && (faltan?.length || casos < 5)) { console.error('✗ Está en «listo» pero todavía hay archivos del ejemplo o menos de 5 conversaciones de examen.'); process.exit(1) }
