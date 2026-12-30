// Remote skill catalog: list published skills, show what is installed, install or
// refresh one file, and update everything outdated in one pass. The section loads
// itself when the tab opens, so the list is never an empty placeholder.

import { useEffect, useMemo, useState } from 'react'
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots/client'
import css from './SkillCatalogSection.module.css'

/** One skill as the catalog section shows it. */
export interface CatalogSkill {
  /** Kebab-case identifier. */
  readonly name: string
  /** Published version. */
  readonly version: string
  /** SHA-256 of the published file. */
  readonly sha256: string
  /** Published file size in bytes, when known. */
  readonly bytes?: number
  /** Localized summary resolved for the current language. */
  readonly description: string
}

/** Catalog snapshot plus the hashes of the installed files. */
export interface CatalogSnapshot {
  /** Published skills. */
  readonly skills: readonly CatalogSkill[]
  /** Installed names with their file hash. */
  readonly installed: readonly { readonly name: string; readonly sha256: string }[]
}

/** Catalog section actions and copy. */
export interface SkillCatalogSectionProps {
  /** Read the published catalog. */
  readonly loadCatalog: () => Promise<CatalogSnapshot>
  /** Install or refresh one skill. */
  readonly install: (name: string) => Promise<void>
  /** Called after a successful install so the local list can refresh. */
  readonly onInstalled?: () => void
  /** Translate one key of the `settings.skills` namespace. */
  readonly t: TranslateNS<'settings.skills'>
}

/**
 * Render the catalog rows with their install state and live progress.
 * @param props - catalog actions and copy.
 * @returns the catalog section.
 */
export function SkillCatalogSection({ loadCatalog, install, onInstalled, t }: SkillCatalogSectionProps) {
  const [catalog, setCatalog] = useState<CatalogSnapshot | undefined>(undefined)
  const [busy, setBusy] = useState<string | undefined>(undefined)
  const [queue, setQueue] = useState<{ done: number; total: number } | undefined>(undefined)
  const [failure, setFailure] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')

  const refresh = async (): Promise<CatalogSnapshot | undefined> => {
    setBusy('load')
    setFailure('')
    try {
      const value = await loadCatalog()
      setCatalog(value)
      return value
    } catch (error: unknown) {
      setFailure(error instanceof Error ? error.message : t('catalog.failed'))
      return undefined
    } finally { setBusy(undefined) }
  }

  // The tab shows a live catalog by default; a manual refresh still re-reads it.
  useEffect(() => {
    let active = true
    void loadCatalog()
      .then((value) => { if (active) setCatalog(value) })
      .catch((error: unknown) => {
        if (active) setFailure(error instanceof Error ? error.message : t('catalog.failed'))
      })
    return () => { active = false }
  }, [loadCatalog, t])

  const stateOf = (skill: CatalogSkill): 'new' | 'current' | 'update' => {
    const installed = catalog?.installed.find(entry => entry.name === skill.name)
    if (installed === undefined) return 'new'
    return installed.sha256 === skill.sha256 ? 'current' : 'update'
  }

  const installOne = async (name: string): Promise<boolean> => {
    setBusy(name)
    setFailure('')
    setNotice(t('catalog.installing').replace('{name}', name))
    try {
      await install(name)
      await refresh()
      onInstalled?.()
      setNotice(t('catalog.done').replace('{name}', name))
      return true
    } catch (error: unknown) {
      setNotice('')
      setFailure(error instanceof Error ? error.message : t('catalog.failed'))
      return false
    } finally { setBusy(undefined) }
  }

  const outdated = useMemo(() => (catalog?.skills ?? []).filter(skill => stateOf(skill) === 'update'), [catalog])

  const updateAll = async (): Promise<void> => {
    const targets = outdated.map(skill => skill.name)
    if (targets.length === 0) return
    setQueue({ done: 0, total: targets.length })
    for (const [index, name] of targets.entries()) {
      const ok = await installOne(name)
      setQueue({ done: index + 1, total: targets.length })
      if (!ok) break
    }
    setQueue(undefined)
  }

  const rows = useMemo(() => {
    const all = catalog?.skills ?? []
    const needle = query.trim().toLowerCase()
    const filtered = needle === ''
      ? all
      : all.filter(skill => skill.name.includes(needle) || skill.description.toLowerCase().includes(needle))
    const rank = (skill: CatalogSkill): number => ({ update: 0, new: 1, current: 2 })[stateOf(skill)]
    return [...filtered].sort((left, right) => rank(left) - rank(right) || left.name.localeCompare(right.name))
  }, [catalog, query])

  const installedCount = catalog?.installed.length ?? 0
  const total = catalog?.skills.length ?? 0

  let countsText = t('catalog.loading')
  if (catalog !== undefined) {
    const base = t('catalog.counts').replace('{installed}', String(installedCount)).replace('{total}', String(total))
    countsText = outdated.length === 0
      ? base
      : `${base} · ${t('catalog.updates').replace('{count}', String(outdated.length))}`
  }
  let updateAllText = t('catalog.updateAll')
  if (queue !== undefined) {
    updateAllText = t('catalog.updatingAll').replace('{done}', String(queue.done)).replace('{total}', String(queue.total))
  }
  const reloadText = busy === 'load' ? t('catalog.loading') : t('catalog.reload')

  const body = (() => {
    if (catalog === undefined) return <p className={css.hint}>{t('catalog.hint')}</p>
    if (total === 0) return <p className={css.hint}>{t('catalog.empty')}</p>
    return (
      <>
        <input className={css.search} value={query} placeholder={t('catalog.search')} aria-label={t('catalog.search')}
          onChange={(event) => { setQuery(event.target.value) }} />
        {rows.length === 0 ? <p className={css.hint}>{t('catalog.noMatch')}</p> : (
          <ul className={css.list}>
            {rows.map((skill) => {
              const state = stateOf(skill)
              const installing = busy === skill.name
              let stateClass = css.stateNew
              let stateLabel = t('catalog.notInstalled')
              let buttonClass = css.action
              let buttonLabel = t('catalog.install')
              if (state === 'update') {
                stateClass = css.stateUpdate
                stateLabel = t('catalog.updateAvailable')
                buttonLabel = t('catalog.update')
              } else if (state === 'current') {
                stateClass = css.stateCurrent
                stateLabel = t('catalog.installed')
                buttonClass = css.installed
                buttonLabel = t('catalog.installed')
              }
              if (installing) buttonLabel = t('catalog.loading')
              return (
                <li key={skill.name} className={css.card}>
                  <div className={css.text}>
                    <div className={css.line}>
                      <span className={css.name}>{skill.name}</span>
                      {skill.version === '' ? null : <span className={css.version}>{skill.version}</span>}
                      {skill.bytes === undefined ? null : <span className={css.size}>{`${String(Math.max(1, Math.round(skill.bytes / 1024)))} KB`}</span>}
                    </div>
                    <span className={css.description}>{skill.description}</span>
                    <span className={stateClass}>{stateLabel}</span>
                  </div>
                  <button type="button"
                    className={buttonClass}
                    disabled={busy !== undefined || state === 'current'}
                    onClick={() => { void installOne(skill.name) }}>
                    {buttonLabel}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </>
    )
  })()

  return (
    <section className={css.section} aria-label={t('catalog.title')}>
      <div className={css.header}>
        <div className={css.heading}>
          <h3 className={css.title}>{t('catalog.title')}</h3>
          <span className={css.counts}>{countsText}</span>
        </div>
        <div className={css.actions}>
          {outdated.length === 0 ? null : (
            <button type="button" className={css.primary} disabled={busy !== undefined} onClick={() => { void updateAll() }}>
              {updateAllText}
            </button>
          )}
          <button type="button" className={css.action} disabled={busy !== undefined} onClick={() => { void refresh() }}>
            {reloadText}
          </button>
        </div>
      </div>

      {queue === undefined ? null : (
        <div className={css.bar} role="progressbar" aria-valuemin={0} aria-valuemax={queue.total} aria-valuenow={queue.done}
          aria-label={t('catalog.updateAll')}>
          <span className={css.barFill} style={{ width: `${String(Math.round((queue.done / queue.total) * 100))}%` }} />
        </div>
      )}
      {busy === undefined || queue !== undefined ? null : (
        <div className={css.bar} role="progressbar" aria-label={t('catalog.loading')}><span className={css.barSweep} /></div>
      )}

      {failure === '' ? null : <p className={css.error} role="alert">{failure}</p>}
      {notice === '' ? null : <p className={css.notice} role="status">{notice}</p>}

      {body}
    </section>
  )
}
