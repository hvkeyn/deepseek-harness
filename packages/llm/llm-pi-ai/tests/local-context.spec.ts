import { describe, expect, it } from 'vitest'
import { isLocalEndpoint, probeLocalContextWindow } from '../src/local-context.ts'

interface ProbeRoute {
  readonly status?: number
  readonly body?: unknown
}

function fakeFetch(routes: Record<string, ProbeRoute>, calls: string[] = []): typeof fetch {
  return async (input, init) => {
    let url: string
    if (typeof input === 'string') url = input
    else if (input instanceof URL) url = input.toString()
    else url = input.url
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    const route = routes[url]
    if (route === undefined) return new Response('not found', { status: 404 })
    return new Response(JSON.stringify(route.body ?? {}), {
      status: route.status ?? 200,
      headers: { 'content-type': 'application/json' },
    })
  }
}

describe('isLocalEndpoint', () => {
  it.each([
    'http://localhost:11434/v1',
    'http://127.0.0.1:8080/v1',
    'http://[::1]:8080',
    'http://192.168.1.50:1234/v1',
    'http://10.0.0.5/v1',
    'http://172.16.0.1/v1',
    'http://172.31.255.255/v1',
    'http://169.254.1.2/v1',
    'http://100.64.0.1/v1',
    'http://myserver:11434/v1',
    'http://ollama.local:11434/v1',
    'http://[fd00::1]:8080/v1',
  ])('recognizes %s as a local endpoint', (baseURL) => {
    expect(isLocalEndpoint(baseURL)).toBe(true)
  })

  it.each([
    undefined,
    'not a url',
    'https://api.deepseek.com/v1',
    'https://openrouter.ai/api/v1',
    'https://8.8.8.8/v1',
    'http://172.32.0.1/v1',
    'http://example.com/v1',
  ])('leaves %s to the remote path', (baseURL) => {
    expect(isLocalEndpoint(baseURL)).toBe(false)
  })
})

describe('probeLocalContextWindow', () => {
  it('reads Ollama load parameters before the trained context length', async () => {
    const fetch = fakeFetch({
      'http://192.168.1.5:11434/api/show': {
        body: { parameters: 'num_ctx 8192', model_info: { 'llama.context_length': 131_072 } },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'llama3:8b',
      fetch,
    })).toBe(8192)
  })

  it('reads the trained context length when Ollama has no num_ctx parameter', async () => {
    const fetch = fakeFetch({
      'http://192.168.1.5:11434/api/show': {
        body: { model_info: { 'qwen2.context_length': 32_768 } },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'qwen2:7b',
      fetch,
    })).toBe(32_768)
  })

  it('prefers the smallest reported capacity, such as the loaded Ollama context', async () => {
    const fetch = fakeFetch({
      'http://192.168.1.5:11434/api/ps': {
        body: { models: [{ name: 'llama3:8b', context_length: 4096 }] },
      },
      'http://192.168.1.5:11434/api/show': {
        body: { parameters: 'num_ctx 8192', model_info: { 'llama.context_length': 131_072 } },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'llama3:8b',
      fetch,
    })).toBe(4096)
  })

  it('reads llama.cpp server props', async () => {
    const fetch = fakeFetch({
      'http://localhost:8080/props': { body: { default_generation_settings: { n_ctx: 4096 } } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8080/v1',
      model: 'local-model',
      fetch,
    })).toBe(4096)
  })

  it('reads LM Studio loaded and maximum context lengths', async () => {
    const loaded = fakeFetch({
      'http://localhost:1234/api/v0/models': {
        body: { data: [{ id: 'qwen2.5-7b', loaded_context_length: 8192, max_context_length: 32_768 }] },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch: loaded,
    })).toBe(8192)

    const maximum = fakeFetch({
      'http://localhost:1234/api/v0/models': {
        body: { data: [{ id: 'qwen2.5-7b', max_context_length: 32_768 }] },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch: maximum,
    })).toBe(32_768)
  })

  it('reads capacity fields from an OpenAI-compatible model listing', async () => {
    const fetch = fakeFetch({
      'http://localhost:8000/v1/models': { body: { data: [{ id: 'served-model', max_model_len: 16_384 }] } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8000/v1',
      model: 'served-model',
      fetch,
    })).toBe(16_384)
  })

  it('returns undefined when no endpoint reports capacity', async () => {
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:9000/v1',
      model: 'unknown',
      fetch: fakeFetch({}),
    })).toBeUndefined()
    expect(await probeLocalContextWindow({
      baseURL: 'not a url',
      model: 'unknown',
      fetch: fakeFetch({}),
    })).toBeUndefined()
  })

  it('sends the route credential and configured headers', async () => {
    let authorization: string | null = null
    const fetchImpl: typeof fetch = async (_input, init) => {
      const headers = init?.headers
      authorization = headers === undefined ? null : new Headers(headers).get('authorization')
      return new Response(JSON.stringify({ model_info: { 'llama.context_length': 8192 } }), { status: 200 })
    }
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:11434/v1',
      model: 'llama3',
      apiKey: 'local-key',
      headers: { 'X-Route': 'local' },
      fetch: fetchImpl,
    })).toBe(8192)
    expect(authorization).toBe('Bearer local-key')
  })
})
