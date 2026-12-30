import { afterEach, describe, expect, it, vi } from 'vitest'
import { isLocalEndpoint, probeLocalContextWindow } from '../src/local-context.ts'

interface ProbeRoute {
  readonly status?: number
  readonly body?: unknown
}

function fakeFetch(routes: Record<string, ProbeRoute>, headersSeen: Headers[] = []): typeof fetch {
  return async (input, init) => {
    let url: string
    if (typeof input === 'string') url = input
    else if (input instanceof URL) url = input.toString()
    else url = input.url
    headersSeen.push(new Headers(init?.headers))
    const route = routes[url]
    if (route === undefined) return new Response('not found', { status: 404 })
    return new Response(JSON.stringify(route.body ?? {}), {
      status: route.status ?? 200,
      headers: { 'content-type': 'application/json' },
    })
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('isLocalEndpoint', () => {
  it.each([
    'http://localhost:11434/v1',
    'http://api.localhost/v1',
    'http://127.0.0.1:8080/v1',
    'http://[::1]:8080',
    'http://192.168.1.50:1234/v1',
    'http://10.0.0.5/v1',
    'http://0.0.0.0:8080/v1',
    'http://172.16.0.1/v1',
    'http://172.31.255.255/v1',
    'http://169.254.1.2/v1',
    'http://100.64.0.1/v1',
    'http://100.127.255.255/v1',
    'http://myserver:11434/v1',
    'http://myserver./v1',
    'http://ollama.local:11434/v1',
    'http://ollama.internal:11434/v1',
    'http://[fc00::1]:8080/v1',
    'http://[fd00::1]:8080/v1',
    'http://[fe80::1]:8080/v1',
  ])('recognizes %s as a local endpoint', (baseURL) => {
    expect(isLocalEndpoint(baseURL)).toBe(true)
  })

  it.each([
    undefined,
    'not a url',
    'https://api.deepseek.com/v1',
    'https://openrouter.ai/api/v1',
    'https://8.8.8.8/v1',
    'http://172.15.0.1/v1',
    'http://172.32.0.1/v1',
    'http://192.169.0.1/v1',
    'http://169.1.2.3/v1',
    'http://100.63.0.1/v1',
    'http://100.128.0.1/v1',
    'http://foo.1.2.3/v1',
    'http://example.com/v1',
    'http://[fec0::1]:8080/v1',
    'http://[2001:db8::1]:8080/v1',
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

  it('reads a newline-delimited Ollama num_ctx parameter', async () => {
    const fetch = fakeFetch({
      'http://192.168.1.5:11434/api/show': { body: { parameters: 'temperature 0.7\nnum_ctx 4096' } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'llama3:8b',
      fetch,
    })).toBe(4096)
  })

  it('reads the trained context length when Ollama has no num_ctx parameter', async () => {
    const fetch = fakeFetch({
      'http://192.168.1.5:11434/api/show': {
        body: {
          parameters: 'temperature 0.7',
          model_info: {
            'general.architecture': 'llama',
            'llama.context_length': '32768',
            'other.context_length': 16_384,
          },
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'qwen2:7b',
      fetch,
    })).toBe(16_384)
  })

  it('returns undefined for Ollama model_info without a usable context length', async () => {
    const fetch = fakeFetch({
      'http://192.168.1.5:11434/api/show': {
        body: { parameters: 42, model_info: { 'llama.context_length': 'none' } },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'qwen2:7b',
      fetch,
    })).toBeUndefined()
  })

  it('returns undefined when Ollama show has no model_info or a non-record body', async () => {
    const withoutInfo = fakeFetch({
      'http://192.168.1.5:11434/api/show': { body: { parameters: 'temperature 0.7' } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'qwen2:7b',
      fetch: withoutInfo,
    })).toBeUndefined()

    const nullBody = fakeFetch({
      'http://192.168.1.5:11434/api/show': { body: null },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'qwen2:7b',
      fetch: nullBody,
    })).toBeUndefined()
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

  it('matches Ollama process names by model field and skips unusable entries', async () => {
    const named = fakeFetch({
      'http://192.168.1.5:11434/api/ps': {
        body: {
          models: [
            'not-a-record',
            { context_length: 4096 },
            { name: 'llama3:8b', context_length: 0 },
            { model: 'llama3:8b', context_length: 2048 },
          ],
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'llama3',
      fetch: named,
    })).toBe(2048)

    const unmatched = fakeFetch({
      'http://192.168.1.5:11434/api/ps': {
        body: { models: [{ name: 'other-model', context_length: 4096 }] },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'llama3',
      fetch: unmatched,
    })).toBeUndefined()
  })

  it('ignores malformed Ollama process listings', async () => {
    const notArray = fakeFetch({
      'http://192.168.1.5:11434/api/ps': { body: { models: { name: 'llama3' } } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'llama3',
      fetch: notArray,
    })).toBeUndefined()

    const arrayBody = fakeFetch({
      'http://192.168.1.5:11434/api/ps': { body: [] },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://192.168.1.5:11434/v1',
      model: 'llama3',
      fetch: arrayBody,
    })).toBeUndefined()
  })

  it('reads llama.cpp server props from nested and top-level fields', async () => {
    const nested = fakeFetch({
      'http://localhost:8080/props': { body: { default_generation_settings: { n_ctx: 4096 } } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8080/v1',
      model: 'local-model',
      fetch: nested,
    })).toBe(4096)

    const topLevel = fakeFetch({
      'http://localhost:8080/props': { body: { n_ctx: 8192 } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8080/v1',
      model: 'local-model',
      fetch: topLevel,
    })).toBe(8192)

    const trained = fakeFetch({
      'http://localhost:8080/props': { body: { default_generation_settings: { n_ctx_train: 16_384 } } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8080/v1',
      model: 'local-model',
      fetch: trained,
    })).toBe(16_384)

    const empty = fakeFetch({ 'http://localhost:8080/props': { body: {} } })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8080/v1',
      model: 'local-model',
      fetch: empty,
    })).toBeUndefined()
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

  it('skips malformed LM Studio entries and reads the plain context_length field', async () => {
    const fetch = fakeFetch({
      'http://localhost:1234/api/v0/models': {
        body: {
          data: [
            null,
            { max_context_length: 4096 },
            { id: 'other', max_context_length: 1 },
            { id: 'qwen2.5-7b', context_length: 8192 },
          ],
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch,
    })).toBe(8192)

    const noCapacity = fakeFetch({
      'http://localhost:1234/api/v0/models': { body: { data: [{ id: 'qwen2.5-7b' }] } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch: noCapacity,
    })).toBeUndefined()

    const notArray = fakeFetch({
      'http://localhost:1234/api/v0/models': { body: { data: { id: 'qwen2.5-7b' } } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch: notArray,
    })).toBeUndefined()
  })

  it('splits an LM Studio v1 context across parallel request slots', async () => {
    const fetch = fakeFetch({
      'http://localhost:1234/api/v1/models': {
        body: {
          models: [{
            key: 'qwen2.5-7b',
            loaded_instances: [{ config: { context_length: 65_536, parallel: 2 } }],
          }],
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch,
    })).toBe(32_768)
  })

  it('uses the smallest valid LM Studio v1 instance and ignores malformed entries', async () => {
    const fetch = fakeFetch({
      'http://localhost:1234/api/v1/models': {
        body: {
          models: [
            null,
            {},
            { key: 'other', loaded_instances: [{ config: { context_length: 4096 } }] },
            {
              id: 'qwen2.5-7b',
              loaded_instances: [
                null,
                { config: {} },
                { config: { context_length: 16_384, parallel: 1 } },
                { config: { max_context_length: 8192, parallel: 4 } },
                { context_length: 20_000 },
              ],
            },
            { name: 'qwen2.5-7b', loaded_instances: 'broken', parallel: 3 },
            { name: 'qwen2.5-7b', loaded_instances: 'broken', max_context_length: 12_288, parallel: 3 },
            { name: 'qwen2.5-7b', max_context_length: 65_536 },
            { name: 'qwen2.5-7b', context_length: 9000, parallel: 0 },
          ],
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch,
    })).toBe(2048)
  })

  it('ignores malformed LM Studio v1 listings', async () => {
    const notArray = fakeFetch({
      'http://localhost:1234/api/v1/models': { body: { models: { key: 'qwen2.5-7b' } } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch: notArray,
    })).toBeUndefined()
  })

  it('reads a top-level LM Studio v1 context when the entry has no loaded instances', async () => {
    const fetch = fakeFetch({
      'http://localhost:1234/api/v1/models': {
        body: {
          models: [{ key: 'qwen2.5-7b', loaded_instances: null, max_context_length: 8192 }],
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch,
    })).toBe(8192)
  })

  it('matches model names with latest and tag suffixes', async () => {
    const latestCandidate = fakeFetch({
      'http://localhost:1234/api/v0/models': { body: { data: [{ id: 'qwen2.5-7b:latest', max_context_length: 4096 }] } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch: latestCandidate,
    })).toBe(4096)

    const latestConfigured = fakeFetch({
      'http://localhost:1234/api/v0/models': { body: { data: [{ id: 'qwen2.5-7b', max_context_length: 8192 }] } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b:latest',
      fetch: latestConfigured,
    })).toBe(8192)

    const taggedCandidate = fakeFetch({
      'http://localhost:1234/api/v0/models': { body: { data: [{ id: 'qwen2.5-7b:q4', max_context_length: 16_384 }] } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b',
      fetch: taggedCandidate,
    })).toBe(16_384)

    const taggedConfigured = fakeFetch({
      'http://localhost:1234/api/v0/models': { body: { data: [{ id: 'qwen2.5-7b', max_context_length: 32_768 }] } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:1234/v1',
      model: 'qwen2.5-7b:q4',
      fetch: taggedConfigured,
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

  it('tries both OpenAI-compatible listing URLs for a base URL without /v1', async () => {
    const fetch = fakeFetch({
      'http://localhost:8000/v1/models': {
        body: { models: [{ name: 'served-model', context_window: 32_768 }] },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8000',
      model: 'served-model',
      fetch,
    })).toBe(32_768)
  })

  it('parses OpenAI-compatible entries by name, nested limits, and trained context', async () => {
    const nestedLimit = fakeFetch({
      'http://localhost:8000/v1/models': {
        body: {
          data: [
            null,
            { context_length: 4096 },
            { id: 'other', context_length: 1 },
            { id: 'served-model', limit: { context: 8192 } },
          ],
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8000/v1',
      model: 'served-model',
      fetch: nestedLimit,
    })).toBe(8192)

    const byName = fakeFetch({
      'http://localhost:8000/v1/models': {
        body: {
          data: [
            { id: 'served-model' },
            { name: 'served-model', meta: { n_ctx_train: 16_384 } },
          ],
        },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8000/v1',
      model: 'served-model',
      fetch: byName,
    })).toBe(16_384)

    const byMeta = fakeFetch({
      'http://localhost:8000/v1/models': {
        body: { data: [{ id: 'served-model', meta: { n_ctx: 8192 } }] },
      },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8000/v1',
      model: 'served-model',
      fetch: byMeta,
    })).toBe(8192)
  })

  it('returns undefined for OpenAI-compatible listings without a usable entry', async () => {
    const noCapacity = fakeFetch({
      'http://localhost:8000/v1/models': { body: { data: [{ id: 'served-model' }] } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8000/v1',
      model: 'served-model',
      fetch: noCapacity,
    })).toBeUndefined()

    const notArray = fakeFetch({
      'http://localhost:8000/v1/models': { body: { data: { id: 'served-model' } } },
    })
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:8000/v1',
      model: 'served-model',
      fetch: notArray,
    })).toBeUndefined()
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

  it('treats a rejected probe request as no capacity', async () => {
    const fetchImpl: typeof fetch = () => Promise.reject(new Error('offline'))
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:9000/v1',
      model: 'unknown',
      fetch: fetchImpl,
    })).toBeUndefined()
  })

  it('uses the global fetch when no probe fetch override is supplied', async () => {
    vi.stubGlobal('fetch', fakeFetch({}))
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:9000/v1',
      model: 'unknown',
    })).toBeUndefined()
  })

  it('sends the route credential and configured headers', async () => {
    const headersSeen: Headers[] = []
    const fetchImpl = fakeFetch({
      'http://localhost:11434/api/show': { body: { model_info: { 'llama.context_length': 8192 } } },
    }, headersSeen)
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:11434/v1',
      model: 'llama3',
      apiKey: 'local-key',
      headers: { 'X-Route': 'local' },
      fetch: fetchImpl,
    })).toBe(8192)
    expect(headersSeen.some(headers => headers.get('authorization') === 'Bearer local-key')).toBe(true)
    expect(headersSeen.some(headers => headers.get('x-route') === 'local')).toBe(true)
  })

  it('keeps an explicit authorization header and skips an empty credential', async () => {
    const headersSeen: Headers[] = []
    const fetchImpl = fakeFetch({
      'http://localhost:11434/api/show': { body: { model_info: { 'llama.context_length': 8192 } } },
    }, headersSeen)
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:11434/v1',
      model: 'llama3',
      apiKey: 'local-key',
      headers: { Authorization: 'Custom token' },
      fetch: fetchImpl,
    })).toBe(8192)
    expect(headersSeen.some(headers => headers.get('authorization') === 'Custom token')).toBe(true)

    const secondSeen: Headers[] = []
    const second = fakeFetch({
      'http://localhost:11434/api/show': { body: { model_info: { 'llama.context_length': 4096 } } },
    }, secondSeen)
    expect(await probeLocalContextWindow({
      baseURL: 'http://localhost:11434/v1',
      model: 'llama3',
      apiKey: '',
      fetch: second,
    })).toBe(4096)
    expect(secondSeen.some(headers => headers.get('authorization') !== null)).toBe(false)
  })
})
