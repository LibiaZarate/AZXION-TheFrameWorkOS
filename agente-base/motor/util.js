// Utilidades compartidas. Nada de aquí depende del negocio.

// Minúsculas, sin acentos y sin espacios dobles: así se comparan los textos.
export const norm = (s) =>
  (s ?? '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

export const vacio = (v) => v == null || (typeof v === 'string' && !v.trim())
export const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const lista = (v) => (Array.isArray(v) ? v : v == null ? [] : [v])

// Llena {variables}. La que no exista se queda entre llaves y la revisión la detecta.
// {te|le}: lo primero sale de tú y lo segundo de usted.
export function llenar(plantilla, vars = {}) {
  return (plantilla || '').replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, tu, usted) => (vars.usted ? usted : tu)).replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : String(vars[k]))).trim()
}

export const sinComentarios = (s) => (s || '').replace(/<!--[\s\S]*?-->/g, '').trim()

// ¿El texto trae esta palabra o frase? Palabra completa, sin importar acentos. «pastel» también encuentra «pasteles».
export function dice(texto, frase) {
  const f = norm(frase)
  return !!f && new RegExp(`(^|[^a-z0-9ñ])${escapa(f)}(s|es)?($|[^a-z0-9ñ])`).test(norm(texto))
}

export const DIA_MS = 24 * 3600 * 1000

// Fecha y hora en la zona del negocio. El servidor corre en UTC: nunca usar getHours().
export function enZona(ms, zona) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(ms)).reduce((o, x) => ({ ...o, [x.type]: x.value }), {})
  const fecha = `${p.year}-${p.month}-${p.day}`
  return { fecha, hora: `${p.hour}:${p.minute}`, h: Number(p.hour), dia: new Date(fecha + 'T12:00:00Z').getUTCDay() }
}

export function diasHasta(iso, ahora, zona) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null
  return Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(enZona(ahora, zona).fecha + 'T00:00:00Z')) / DIA_MS)
}

// Junta los mensajes que sobran con el anterior, sin perder nada.
export function juntar(mensajes, max) {
  const out = mensajes.filter((t) => !vacio(t))
  while (out.length > max) out.splice(-2, 2, out.at(-2) + '\n' + out.at(-1))
  return out
}

export const pesos = (x) => '$' + x.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 })
