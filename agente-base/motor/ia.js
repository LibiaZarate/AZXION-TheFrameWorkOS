// Las dos formas de llamar a la IA. El resto del motor no sabe cuál se usa.
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'

export const MODELO = 'anthropic/claude-haiku-5.5'

function leerJson(txt) {
  if (txt && typeof txt === 'object') return txt
  try { return JSON.parse(txt) } catch { /* a veces viene con texto alrededor */ }
  try { return JSON.parse(String(txt).match(/\{[\s\S]*\}/)?.[0]) } catch { return null }
}

// ── Producción: OpenRouter, con la llave y el límite de gasto del cliente ────
export function iaOpenRouter(env = process.env, pedir = fetch) {
  const llave = (env.OPENROUTER_API_KEY || '').trim()
  if (!llave) return null
  const uso = []
  async function llamar(paso, modelo, messages, esquema) {
    // Dos intentos si llega cortado o sin JSON. Los dos se cobran: por eso se anotan los dos.
    for (let intento = 1; intento <= 2; intento++) {
      const t0 = Date.now()
      const r = await pedir('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(12000),
        headers: { authorization: `Bearer ${llave}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: modelo, max_tokens: 1500, reasoning: { enabled: false }, messages, response_format: { type: 'json_schema', json_schema: { name: paso, strict: true, schema: esquema } } }),
      })
      const d = await r.json().catch(() => null)
      if (!r.ok) throw new Error(`OpenRouter ${r.status}: ${d?.error?.message || 'sin detalle'}`)
      uso.push({ paso, intento, modelo: d?.model, ms: Date.now() - t0, lee: d?.usage?.prompt_tokens, escribe: d?.usage?.completion_tokens, costo: d?.usage?.cost })
      const j = leerJson(d?.choices?.[0]?.message?.content)
      if (j && d.choices[0].finish_reason !== 'length') return j
    }
    return null
  }
  return {
    uso,
    entender: ({ instrucciones, ficha, charla, esquema }) => llamar('entender', env.MODELO_ENTIENDE || env.MODELO_REDACTA || MODELO, [{ role: 'system', content: `${instrucciones}\n\n<ficha_guardada>${ficha}</ficha_guardada>` }, ...charla], esquema),
    redactar: ({ fijo, variable, charla, esquema }) => llamar('redactar', env.MODELO_REDACTA || MODELO, [{ role: 'system', content: [{ type: 'text', text: fijo, cache_control: { type: 'ephemeral' } }, { type: 'text', text: variable }] }, ...charla], esquema),
  }
}

// ── Pruebas en tu computadora: Claude Code con tu suscripción, sin llave ─────
// Solo para probar. Nunca en producción: es más lento y usa tu cuenta, no la del cliente.
export function iaClaudeLocal({ modelo = 'haiku' } = {}) {
  const uso = []
  function llamar(paso, sistema, charla, esquema) {
    const guion = charla.map((m) => `${m.role === 'user' ? 'PERSONA' : 'NEGOCIO'}: ${m.content}`).join('\n')
    const entrada = `<conversacion>\n${guion}\n</conversacion>\nDevuelve solo el JSON que piden tus instrucciones para el último mensaje de PERSONA.`
    const args = ['-p', '--model', modelo, '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence', '--output-format', 'json', '--json-schema', JSON.stringify(esquema), '--system-prompt', sistema]
    return new Promise((ok, mal) => {
      const t0 = Date.now()
      const p = spawn('claude', args, { cwd: tmpdir(), timeout: 90000 })
      let out = '', err = ''
      p.stdout.on('data', (x) => (out += x)); p.stderr.on('data', (x) => (err += x))
      p.on('error', () => mal(new Error('No encontré Claude Code en esta computadora.')))
      p.on('close', () => {
        const d = leerJson(out)
        if (!d || d.is_error) return mal(new Error(`Claude local falló: ${String(d?.result || err).slice(0, 200)}`))
        uso.push({ paso, ms: Date.now() - t0 })
        ok(d.structured_output || leerJson(d.result))
      })
      p.stdin.end(entrada)
    })
  }
  return {
    uso,
    entender: ({ instrucciones, ficha, charla, esquema }) => llamar('entender', `${instrucciones}\n\n<ficha_guardada>${ficha}</ficha_guardada>`, charla, esquema),
    redactar: ({ fijo, variable, charla, esquema }) => llamar('redactar', `${fijo}\n\n${variable}`, charla, esquema),
  }
}

// ── Pruebas sin IA: responde lo que diga el caso y redacta obedeciendo el encargo ─
export function iaSimulada(caso = {}) {
  const colas = { redactar: [...(caso.redacta || [])] }
  const llamadas = { entender: 0, redactar: 0 }
  return {
    llamadas, uso: [],
    async entender() { llamadas.entender++; return { ficha: caso.dijo || {}, situaciones: caso.situaciones || [], tratamiento: 'tu', notas: caso.notas || '', catalogo: caso.catalogo } },
    async redactar({ variable }) {
      llamadas.redactar++
      if (colas.redactar.length) return { mensajes: colas.redactar.shift() }
      const e = JSON.parse(variable.match(/<encargo>\n([\s\S]*?)\n<\/encargo>/)[1])
      const partes = [e.saludar && (e.se_presenta_como ? `¡Hola! Soy ${e.se_presenta_como}.` : '¡Hola!'), e.texto_valor, e.texto_precio, ...e.respuestas, ...(e.respuestas_con_tus_palabras || []), ...(e.objetivo?.startsWith('Es tu último') ? [e.instrucciones[1], 'Una persona del equipo sigue por aquí.'] : []), e.preguntar.map((p) => p.pregunta).join(' ')].filter(Boolean)
      return { mensajes: [partes.join('\n') || 'Con gusto.'] }
    },
  }
}
