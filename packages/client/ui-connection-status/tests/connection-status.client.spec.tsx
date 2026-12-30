// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {} from '../src/client/index.ts'
import { ConnectionStatus, type ConnectionStatusProps } from '../src/client/ConnectionStatus.tsx'
import { en } from '../src/client/locales.ts'

const t: ConnectionStatusProps['t'] = key => (en as Record<string, string>)[key] ?? key

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('ConnectionStatus', () => {
  it('reports online when a public endpoint answers quickly', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 200 })))
    render(<ConnectionStatus t={t} />)
    await waitFor(() => { expect(screen.getByText(en['label.online'])).toBeDefined() })
  })

  it('reports offline when every public endpoint is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down') }))
    render(<ConnectionStatus t={t} />)
    await waitFor(() => { expect(screen.getByText(en['label.offline'])).toBeDefined() })
  })

  it('reports offline when the browser is offline', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<ConnectionStatus t={t} />)
    await waitFor(() => { expect(screen.getByText(en['label.offline'])).toBeDefined() })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports a slow link above the threshold', async () => {
    let call = 0
    vi.stubGlobal('performance', { now: vi.fn(() => (call++ < 3 ? 0 : 5000)) })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 200 })))
    render(<ConnectionStatus t={t} />)
    await waitFor(() => { expect(screen.getByText(en['label.slow'])).toBeDefined() })
  })
})
