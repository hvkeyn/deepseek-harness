/** Header chip that reports whether internet access is reachable, slow, or down. */

import { useEffect, useState } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './ConnectionStatus.module.css'

/** One measurement outcome. */
type Mode = 'checking' | 'online' | 'slow' | 'offline'

/** Round-trip above this threshold counts as a slow link. */
const SLOW_MS = 1500

/** How often the chip re-measures the link. */
const INTERVAL_MS = 30_000

/** Per-probe deadline; a stalled endpoint counts as unreachable. */
const PROBE_TIMEOUT_MS = 3500

/** Public connectivity checks whose answer proves internet reachability. */
const PROBE_URLS = [
  'https://api.deepseek.com/',
  'https://connectivitycheck.gstatic.com/generate_204',
  'https://www.cloudflare.com/cdn-cgi/trace',
]

/** Composed props: only the locale seat. */
export type ConnectionStatusProps = PropsLocale<'connectionStatus'>

/**
 * Measure one endpoint.
 * @param url - public connectivity endpoint.
 * @returns latency in milliseconds, or undefined when the endpoint is unreachable.
 */
async function probe(url: string): Promise<number | undefined> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => { controller.abort() }, PROBE_TIMEOUT_MS)
  const started = performance.now()
  try {
    await fetch(url, { method: 'GET', mode: 'no-cors', cache: 'no-store', redirect: 'follow', signal: controller.signal })
    return performance.now() - started
  } catch (error: unknown) {
    void error /* a failed or timed-out probe proves this endpoint is unreachable */
    return undefined
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * Probe every endpoint in parallel.
 * @returns the fastest successful latency in milliseconds, or undefined when all probes fail.
 */
async function probeInternet(): Promise<number | undefined> {
  const latencies = (await Promise.all(PROBE_URLS.map(probe))).filter((value): value is number => value !== undefined)
  if (latencies.length === 0) return undefined
  return Math.min(...latencies)
}

/**
 * Render the connection chip.
 * @param props - locale seat.
 * @returns the chip element.
 */
export function ConnectionStatus({ t }: ConnectionStatusProps) {
  const [mode, setMode] = useState<Mode>('checking')

  useEffect(() => {
    let active = true
    const measure = async (): Promise<void> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (active) setMode('offline')
        return
      }
      const elapsed = await probeInternet()
      if (!active) return
      if (elapsed === undefined) setMode('offline')
      else if (elapsed > SLOW_MS) setMode('slow')
      else setMode('online')
    }
    void measure()
    const timer = window.setInterval(() => { void measure() }, INTERVAL_MS)
    const onChange = (): void => { void measure() }
    window.addEventListener('online', onChange)
    window.addEventListener('offline', onChange)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('online', onChange)
      window.removeEventListener('offline', onChange)
    }
  }, [])

  return (
    <span className={css.chip} title={t(`tip.${mode}`)} data-mode={mode}>
      <span className={css.dot} aria-hidden="true" />
      <span className={css.label}>{t(`label.${mode}`)}</span>
    </span>
  )
}
