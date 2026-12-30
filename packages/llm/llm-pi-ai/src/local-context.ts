/**
 * Automatic context-window detection for models served by local or LAN endpoints.
 *
 * A custom provider's model capacity falls back to the route-wide default when
 * neither the model entry nor the installed catalog declares one. That fallback
 * hides a small local context window from compaction, so local routes probe the
 * server's own capacity before a request is sized.
 */

/** Context window assumed for a local endpoint that reports no capacity. */
export const LOCAL_CONTEXT_WINDOW_FALLBACK = 8_192

/** Marker header carried by capability probes so test servers can answer them without consuming scripted turns. */
export const LOCAL_CONTEXT_PROBE_HEADER = 'x-dsh-capability-probe'

/** Value sent with {@link LOCAL_CONTEXT_PROBE_HEADER}. */
export const LOCAL_CONTEXT_PROBE_VALUE = 'local-context'

/** Per-request deadline for one local capacity probe. */
const PROBE_TIMEOUT_MS = 1_200

/** Input of one local context capacity probe. */
export interface LocalContextProbeOptions {
  /** OpenAI-compatible route base URL, for example `http://192.168.1.5:11434/v1`. */
  readonly baseURL: string
  /** Model id as configured on the route. */
  readonly model: string
  /** Resolved credential for the route, when it has one. */
  readonly apiKey?: string
  /** Configured route headers. */
  readonly headers?: Readonly<Record<string, string>>
  /** Fetch implementation for tests; defaults to the global function. */
  readonly fetch?: typeof fetch
}

/** Narrow an unknown JSON value to a plain object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A positive integer from a number or a decimal string. */
function positiveInteger(value: unknown): number | undefined {
  let parsed = Number.NaN
  if (typeof value === 'number') parsed = value
  else if (typeof value === 'string' && /^\d+$/u.test(value)) parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

/** Parse a dotted IPv4 host into octets, or undefined for any other host text. */
function ipv4Octets(host: string): readonly [number, number, number, number] | undefined {
  const parts = host.split('.')
  if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/u.test(part))) return undefined
  return [Number(parts[0]), Number(parts[1]), Number(parts[2]), Number(parts[3])]
}

/**
 * Whether a route base URL points at a machine on the local host or local network.
 * @param baseURL - configured route base URL.
 * @returns true for loopback, private-range, link-local, and single-label hosts.
 */
export function isLocalEndpoint(baseURL: string | undefined): baseURL is string {
  if (baseURL === undefined) return false
  let parsed: URL
  try {
    parsed = new URL(baseURL)
  } catch (error: unknown) {
    void error /* an unparseable route URL is not a usable local endpoint */
    return false
  }
  let host = parsed.hostname.toLowerCase()
  if (host.startsWith('[')) host = host.slice(1, -1)
  const octets = ipv4Octets(host)
  if (octets !== undefined) {
    const [a, b] = octets
    if (a === 127 || a === 10 || a === 0) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 || a === 169 || a === 100) {
      if (a === 192) return b === 168
      if (a === 169) return b === 254
      return b >= 64 && b <= 127
    }
    return false
  }
  if (host.includes(':')) {
    if (host === '::1') return true
    const first = host.slice(0, host.indexOf(':'))
    if (first.startsWith('fc') || first.startsWith('fd')) return true
    return first.startsWith('fe') && '89ab'.includes(first.charAt(2))
  }
  const name = host.replace(/\.$/u, '')
  if (name === 'localhost' || name.endsWith('.localhost')) return true
  if (['.local', '.lan', '.home', '.internal', '.home.arpa'].some(suffix => name.endsWith(suffix))) return true
  // A single-label hostname names a machine on the local network, not a public DNS name.
  return !name.includes('.')
}

/** Case-insensitive probe headers with an optional bearer credential. */
function probeHeaders(
  configured: Readonly<Record<string, string>> | undefined,
  apiKey: string | undefined,
): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const [name, value] of Object.entries(configured ?? {})) headers[name.toLowerCase()] = value
  headers[LOCAL_CONTEXT_PROBE_HEADER] = LOCAL_CONTEXT_PROBE_VALUE
  if (apiKey !== undefined && apiKey.length > 0 && headers['authorization'] === undefined) {
    headers['authorization'] = `Bearer ${apiKey}`
  }
  return headers
}

/** Read one probe reply, treating every network and JSON failure as no capacity. */
async function readJson(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<unknown> {
  try {
    const response = await fetcher(url, { ...init, signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) })
    if (!response.ok) return undefined
    const body: unknown = await response.json()
    return body
  } catch (error: unknown) {
    void error /* an unreachable or non-JSON probe reports no capacity */
    return undefined
  }
}

/** Compare configured and reported model names, allowing Ollama's `:latest` suffix. */
function modelMatches(configured: string, candidate: string): boolean {
  if (configured === candidate) return true
  const stripLatest = (name: string): string => name.endsWith(':latest') ? name.slice(0, -':latest'.length) : name
  if (stripLatest(configured) === stripLatest(candidate)) return true
  return candidate.startsWith(`${configured}:`) || configured.startsWith(`${candidate}:`)
}

/** A numeric field on a record, in order of preference. */
function firstNumber(...values: readonly unknown[]): number | undefined {
  for (const value of values) {
    const number = positiveInteger(value)
    if (number !== undefined) return number
  }
  return undefined
}

/** Read a nested numeric field. */
function numberAt(record: unknown, path: readonly string[]): number | undefined {
  let current: unknown = record
  for (const key of path) {
    if (!isRecord(current)) return undefined
    current = current[key]
  }
  return positiveInteger(current)
}

/** Parse Ollama's `parameters` text for an explicit `num_ctx` load context. */
function ollamaNumCtx(parameters: unknown): number | undefined {
  if (typeof parameters !== 'string') return undefined
  const match = /(?:^|\n)\s*num_ctx\s+(\d+)\b/u.exec(parameters)
  return match?.[1] === undefined ? undefined : positiveInteger(match[1])
}

/** Probe `GET /api/ps` for the context window of an already loaded Ollama model. */
async function probeOllamaPs(
  root: string,
  model: string,
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Promise<number | undefined> {
  const body = await readJson(fetcher, `${root}/api/ps`, { headers })
  if (!isRecord(body) || !Array.isArray(body['models'])) return undefined
  for (const entry of body['models']) {
    if (!isRecord(entry)) continue
    let name: string | undefined
    if (typeof entry['name'] === 'string') name = entry['name']
    else if (typeof entry['model'] === 'string') name = entry['model']
    if (name === undefined || !modelMatches(model, name)) continue
    const context = positiveInteger(entry['context_length'])
    if (context !== undefined) return context
  }
  return undefined
}

/** Probe Ollama's `/api/show` for the configured or trained model context length. */
async function probeOllamaShow(
  root: string,
  model: string,
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Promise<number | undefined> {
  const body = await readJson(fetcher, `${root}/api/show`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ model }),
  })
  if (!isRecord(body)) return undefined
  const explicit = ollamaNumCtx(body['parameters'])
  if (explicit !== undefined) return explicit
  const info = body['model_info']
  if (!isRecord(info)) return undefined
  const lengths: number[] = []
  for (const [key, value] of Object.entries(info)) {
    if (!key.endsWith('context_length')) continue
    const length = positiveInteger(value)
    if (length !== undefined) lengths.push(length)
  }
  return lengths.length === 0 ? undefined : Math.min(...lengths)
}

/** Probe llama.cpp's `/props` for its loaded `n_ctx`. */
async function probeLlamaProps(
  root: string,
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Promise<number | undefined> {
  const body = await readJson(fetcher, `${root}/props`, { headers })
  return firstNumber(
    numberAt(body, ['default_generation_settings', 'n_ctx']),
    numberAt(body, ['n_ctx']),
    numberAt(body, ['default_generation_settings', 'n_ctx_train']),
  )
}

/** Probe LM Studio's native model listing for a model's loaded or maximum context length. */
async function probeLmStudio(
  root: string,
  model: string,
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Promise<number | undefined> {
  const body = await readJson(fetcher, `${root}/api/v0/models`, { headers })
  if (!isRecord(body) || !Array.isArray(body['data'])) return undefined
  for (const entry of body['data']) {
    if (!isRecord(entry)) continue
    const id = typeof entry['id'] === 'string' ? entry['id'] : undefined
    if (id === undefined || !modelMatches(model, id)) continue
    const context = firstNumber(
      entry['loaded_context_length'],
      entry['max_context_length'],
      entry['context_length'],
    )
    if (context !== undefined) return context
  }
  return undefined
}

/** Split one loaded context across the server's parallel request slots. */
function perRequestContext(context: number | undefined, parallel: number | undefined): number | undefined {
  if (context === undefined) return undefined
  if (parallel === undefined || parallel <= 1) return context
  return Math.max(1, Math.floor(context / parallel))
}

/**
 * Probe LM Studio's v1 model listing for the effective per-request context.
 * A shared context length is divided by the loaded instance's parallel slot count.
 */
async function probeLmStudioV1(
  root: string,
  model: string,
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Promise<number | undefined> {
  const body = await readJson(fetcher, `${root}/api/v1/models`, { headers })
  if (!isRecord(body) || !Array.isArray(body['models'])) return undefined
  let found: number | undefined
  for (const entry of body['models']) {
    if (!isRecord(entry)) continue
    let id: string | undefined
    if (typeof entry['key'] === 'string') id = entry['key']
    else if (typeof entry['id'] === 'string') id = entry['id']
    else if (typeof entry['name'] === 'string') id = entry['name']
    if (id === undefined || !modelMatches(model, id)) continue
    const instances = entry['loaded_instances']
    if (!Array.isArray(instances)) {
      const context = perRequestContext(
        firstNumber(entry['max_context_length'], entry['context_length']),
        firstNumber(entry['parallel']),
      )
      if (context !== undefined && (found === undefined || context < found)) found = context
      continue
    }
    for (const instance of instances) {
      if (!isRecord(instance)) continue
      const context = perRequestContext(
        firstNumber(
          numberAt(instance, ['config', 'context_length']),
          numberAt(instance, ['config', 'max_context_length']),
          instance['context_length'],
        ),
        firstNumber(numberAt(instance, ['config', 'parallel']), instance['parallel'], entry['parallel']),
      )
      if (context !== undefined && (found === undefined || context < found)) found = context
    }
  }
  return found
}

/** Probe the OpenAI-compatible model listing for capacity fields disclosed by gateways. */
async function probeOpenAiModels(
  base: string,
  root: string,
  model: string,
  headers: Record<string, string>,
  fetcher: typeof fetch,
): Promise<number | undefined> {
  const urls = [...new Set([`${base}/models`, `${root}/v1/models`])]
  for (const url of urls) {
    const body = await readJson(fetcher, url, { headers })
    if (!isRecord(body)) continue
    let entries: readonly unknown[] = []
    if (Array.isArray(body['data'])) entries = body['data']
    else if (Array.isArray(body['models'])) entries = body['models']
    for (const entry of entries) {
      if (!isRecord(entry)) continue
      let id: string | undefined
      if (typeof entry['id'] === 'string') id = entry['id']
      else if (typeof entry['name'] === 'string') id = entry['name']
      if (id === undefined || !modelMatches(model, id)) continue
      const context = firstNumber(
        entry['contextWindow'],
        entry['context_window'],
        entry['context_length'],
        entry['max_model_len'],
        entry['max_context_length'],
        entry['max_input_tokens'],
        numberAt(entry['limit'], ['context']),
        numberAt(entry['meta'], ['n_ctx_train']),
        numberAt(entry['meta'], ['n_ctx']),
      )
      if (context !== undefined) return context
    }
  }
  return undefined
}

/**
 * Probe a local model server for its context window.
 * @param options - route base URL, model, credential and fetch override.
 * @returns the smallest reported positive capacity, or undefined when no probe reports one.
 */
export async function probeLocalContextWindow(options: LocalContextProbeOptions): Promise<number | undefined> {
  let parsed: URL
  try {
    parsed = new URL(options.baseURL)
  } catch (error: unknown) {
    void error /* an unparseable route URL has no probe target */
    return undefined
  }
  void parsed
  const base = options.baseURL.replace(/\/+$/u, '')
  const root = base.endsWith('/v1') ? base.slice(0, -3) : base
  const fetcher = options.fetch ?? fetch
  const headers = probeHeaders(options.headers, options.apiKey)
  const found = (await Promise.all([
    probeOllamaPs(root, options.model, headers, fetcher),
    probeOllamaShow(root, options.model, headers, fetcher),
    probeLlamaProps(root, headers, fetcher),
    probeLmStudio(root, options.model, headers, fetcher),
    probeLmStudioV1(root, options.model, headers, fetcher),
    probeOpenAiModels(base, root, options.model, headers, fetcher),
  ])).filter((value): value is number => value !== undefined)
  return found.length === 0 ? undefined : Math.min(...found)
}
