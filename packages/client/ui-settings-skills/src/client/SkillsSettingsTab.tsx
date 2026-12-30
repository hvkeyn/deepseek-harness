/** Skills management tab: list local skills, import files, add, toggle, and remove. */

import { useCallback, useEffect, useState } from 'react'
import { Switch, SegmentedControl } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SkillAdminEntry } from './api.ts'
import { SkillCatalogSection, type CatalogSnapshot } from './SkillCatalogSection.tsx'
import css from './SkillsSettingsTab.module.css'

/** One file the import left alone, with the reason shown to the user. */
export interface SkillImportSkip {
  /** Path that was skipped. */
  readonly file: string
  /** Why it was skipped. */
  readonly reason: string
}

/** Result of importing local skill files. */
export interface SkillImportResult {
  /** Names written into the user skill folder. */
  readonly imported: readonly string[]
  /** Files left alone. */
  readonly skipped: readonly SkillImportSkip[]
}

/** Business face injected by the registrant: Remote calls, not React wiring. */
export interface SkillsSettingsTabInjected {
  /** Bound translator for this tab's copy. */
  readonly t: (key: string) => string
  /** Read the catalog, including skills withheld from the model. */
  readonly list: () => Promise<{ skills: readonly SkillAdminEntry[]; autoAttach: boolean }>
  /** Turn automatic attachment of enabled skills on or off. */
  readonly setAutoAttach: (enabled: boolean) => Promise<void>
  /** Withhold or restore one skill without deleting its file. */
  readonly setEnabled: (name: string, enabled: boolean) => Promise<void>
  /** Write a new user skill file. */
  readonly create: (name: string, content: string) => Promise<void>
  /** Delete a user skill file. */
  readonly remove: (name: string) => Promise<void>
  /** Import a local `.md` file or every `.md` file in a directory. */
  readonly importSkill: (path: string) => Promise<SkillImportResult>
  /** Read the published catalog. */
  readonly loadCatalog: () => Promise<CatalogSnapshot>
  /** Install or refresh one catalog skill. */
  readonly install: (name: string) => Promise<void>
}

/** Full component props: runtime share, locale seat, and the injected face. */
export type SkillsSettingsTabProps = SkillsSettingsTabInjected

/** Name accepted by the local skill contract. */
const NAME = /^[a-z][a-z0-9-]{1,39}$/u

/** One skill row with stable handlers for the row's own controls. */
function SkillRow({ skill, t, onToggle, onRemove }: {
  readonly skill: SkillAdminEntry
  readonly t: (key: string) => string
  readonly onToggle: (entry: SkillAdminEntry, enabled: boolean) => Promise<void>
  readonly onRemove: (entry: SkillAdminEntry) => Promise<void>
}) {
  const toggle = useCallback((next: boolean): void => { void onToggle(skill, next) }, [onToggle, skill])
  const remove = useCallback((): void => { void onRemove(skill) }, [onRemove, skill])
  return (
    <li className={css.row}>
      <span className={skill.enabled ? css.dotOn : css.dotOff} aria-hidden="true" />
      <div className={css.rowText}>
        <span className={css.name}>{skill.name}</span>
        <span className={css.summary}>{skill.description}</span>
        {skill.path === undefined ? null : <span className={css.path}>{skill.path}</span>}
      </div>
      <Switch checked={skill.enabled} label={t('enabled')} onChange={toggle} />
      <button type="button" className={css.remove} title={t('removeTitle')} onClick={remove}>
        {t('remove')}
      </button>
    </li>
  )
}

/**
 * Render the skills tab.
 * @param props - composed slot props and the Remote-backed actions.
 * @returns the tab element tree.
 */
export function SkillsSettingsTab({
  t, list, setAutoAttach, setEnabled, create, remove, importSkill, loadCatalog, install,
}: SkillsSettingsTabProps) {
  const [skills, setSkills] = useState<readonly SkillAdminEntry[] | undefined>(undefined)
  const [autoAttach, setAutoAttachState] = useState(false)
  const [name, setName] = useState('')
  const [content, setContent] = useState('')
  const [importPath, setImportPath] = useState('')
  const [importing, setImporting] = useState(false)
  const [imported, setImported] = useState<SkillImportResult | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const value = await list()
      setSkills(value.skills)
      setAutoAttachState(value.autoAttach)
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : String(failure))
    }
  }, [list])

  // Loading the catalog is the tab's one effect; toggles and adds refresh on demand.
  useEffect(() => {
    let active = true
    void list()
      .then((value) => { if (active) { setSkills(value.skills); setAutoAttachState(value.autoAttach) } })
      .catch((failure: unknown) => {
        if (active) setError(failure instanceof Error ? failure.message : String(failure))
      })
    return () => { active = false }
  }, [list])

  const toggleAuto = useCallback(async (enabled: boolean): Promise<void> => {
    setError('')
    const previous = autoAttach
    setAutoAttachState(enabled)
    try {
      await setAutoAttach(enabled)
    } catch (failure: unknown) {
      setAutoAttachState(previous)
      setError(failure instanceof Error ? failure.message : t('toggleFailed'))
    }
  }, [autoAttach, setAutoAttach, t])

  const handleModeChange = useCallback((next: string): void => { void toggleAuto(next === 'auto') }, [toggleAuto])

  const toggle = useCallback(async (entry: SkillAdminEntry, enabled: boolean): Promise<void> => {
    setError('')
    setStatus('')
    try {
      await setEnabled(entry.name, enabled)
      await refresh()
      setStatus(t(enabled ? 'status.enabled' : 'status.disabled').replace('{name}', entry.name))
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : t('toggleFailed'))
    }
  }, [refresh, setEnabled, t])

  const submitImport = async (): Promise<void> => {
    setError('')
    setStatus('')
    setImported(undefined)
    if (importPath.trim() === '') {
      setError(t('import.empty'))
      return
    }
    setImporting(true)
    try {
      const result = await importSkill(importPath.trim())
      setImported(result)
      setStatus(t('import.done').replace('{count}', String(result.imported.length)))
      await refresh()
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : t('import.failed'))
    } finally {
      setImporting(false)
    }
  }

  const submit = async (): Promise<void> => {
    setError('')
    if (!NAME.test(name) || content.trim() === '') {
      setError(t('invalidName'))
      return
    }
    setBusy(true)
    try {
      await create(name, content)
      setName('')
      setContent('')
      await refresh()
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : t('saveFailed'))
    } finally {
      setBusy(false)
    }
  }

  const drop = useCallback(async (entry: SkillAdminEntry): Promise<void> => {
    setError('')
    setStatus('')
    try {
      await remove(entry.name)
      await refresh()
      setStatus(t('status.removed').replace('{name}', entry.name))
    } catch (failure: unknown) {
      setError(failure instanceof Error ? failure.message : t('removeFailed'))
    }
  }, [refresh, remove, t])

  const handleInstalled = useCallback((): void => { void refresh() }, [refresh])

  const enabled = skills?.filter(skill => skill.enabled).length ?? 0

  return (
    <section className={css.tab} aria-label={t('title')}>
      <header className={css.header}>
        <div>
          <h2 className={css.title}>{t('title')}</h2>
          <p className={css.description}>{t('description')}</p>
        </div>
        <div className={css.stats}>
          <span className={css.badgeOn}>{t('stats.enabled').replace('{count}', String(enabled))}</span>
          <span className={css.badge}>{t('stats.total').replace('{count}', String(skills?.length ?? 0))}</span>
        </div>
      </header>
      {error === '' ? null : <p className={css.error} role="alert">{error}</p>}
      {status === '' ? null : <p className={css.status} role="status">{status}</p>}

      <section className={css.card}>
        <h3 className={css.formTitle}>{t('mode.title')}</h3>
        <SegmentedControl
          id="skill-mode"
          label={t('mode.title')}
          value={autoAttach ? 'auto' : 'onDemand'}
          options={[
            { value: 'onDemand', label: t('mode.onDemand') },
            { value: 'auto', label: t('mode.auto') },
          ]}
          onChange={handleModeChange}
        />
        <p className={css.summary}>{autoAttach ? t('mode.autoHint') : t('mode.onDemandHint')}</p>
      </section>

      <section className={css.card}>
        <h3 className={css.formTitle}>{t('connected.title')}</h3>
        {(() => {
          if (skills === undefined) return <p className={css.empty}>{t('adding')}</p>
          if (skills.length === 0) return <p className={css.empty}>{t('noSkills')}</p>
          return (
            <ul className={css.list}>
              {skills.map(skill => <SkillRow key={skill.name} skill={skill} t={t} onToggle={toggle} onRemove={drop} />)}
            </ul>
          )
        })()}
      </section>

      <section className={css.card}>
        <h3 className={css.formTitle}>{t('import.title')}</h3>
        <p className={css.hint}>{t('import.description')}</p>
        <div className={css.inline}>
          <input className={css.input} value={importPath} placeholder={t('import.placeholder')}
            aria-label={t('import.placeholder')} onChange={(event) => { setImportPath(event.target.value) }} />
          <button type="button" className={css.add} disabled={importing} onClick={() => { void submitImport() }}>
            {importing ? t('import.working') : t('import.action')}
          </button>
        </div>
        {(() => {
          if (imported === undefined) return null
          return (
            <div className={css.report}>
              {imported.imported.length === 0
                ? <p className={css.empty}>{t('import.none')}</p>
                : (
                  <ul className={css.chips}>
                    {imported.imported.map(skillName => <li key={skillName} className={css.chip}>{skillName}</li>)}
                  </ul>
                )}
              {imported.skipped.length === 0 ? null : (
                <ul className={css.skipped}>
                  {imported.skipped.map(entry => (
                    <li key={entry.file} className={css.skippedRow}>
                      <span className={css.path}>{entry.file}</span>
                      <span className={css.summary}>{entry.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })()}
      </section>

      <form className={css.card} onSubmit={(event) => { event.preventDefault(); void submit() }}>
        <h3 className={css.formTitle}>{t('addTitle')}</h3>
        <div className={css.inline}>
          <input className={css.input} value={name} placeholder={t('addName')} aria-label={t('addName')}
            onChange={(event) => { setName(event.target.value) }} />
          <button type="submit" className={css.add} disabled={busy}>
            {busy ? t('adding') : t('add')}
          </button>
        </div>
        <textarea className={css.textarea} value={content} placeholder={t('addContent')} aria-label={t('addContent')}
          rows={5} onChange={(event) => { setContent(event.target.value) }} />
      </form>

      <SkillCatalogSection loadCatalog={loadCatalog} install={install} onInstalled={handleInstalled} t={t} />
    </section>
  )
}
