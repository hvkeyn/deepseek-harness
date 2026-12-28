// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SkillsSettingsTab, type SkillsSettingsTabInjected, type SkillsSettingsTabProps } from '../src/client/SkillsSettingsTab.tsx'
import { en } from '../src/client/locales.ts'

const t: SkillsSettingsTabInjected['t'] = key => (en as Record<string, string>)[key] ?? key

afterEach(cleanup)

function renderTab(overrides: Partial<SkillsSettingsTabInjected> = {}) {
  const setAutoAttach = vi.fn(async () => {})
  const list = vi.fn(async () => ({
    autoAttach: false,
    skills: [
      { name: 'review', description: 'Check a change before claiming it works', path: 'C:/home/.dsh/skills/review.md', enabled: true },
      { name: 'learn', description: 'Teach a subject', enabled: false },
    ],
  }))
  const loadCatalog = vi.fn(async () => ({ skills: [], installed: [] }))
  const install = vi.fn(async () => {})
  const setEnabled = vi.fn(async () => {})
  const create = vi.fn(async () => {})
  const remove = vi.fn(async () => {})
  const importSkill = vi.fn(async () => ({ imported: ['blender'], skipped: [] }))
  const props: SkillsSettingsTabProps = {
    t, list, setAutoAttach, setEnabled, create, remove, importSkill, loadCatalog, install, ...overrides,
  }
  render(<SkillsSettingsTab {...props} />)
  return { list, setAutoAttach, setEnabled, create, remove, importSkill }
}

describe('SkillsSettingsTab', () => {
  it('lists the catalog with enablement and the file path', async () => {
    renderTab()
    await waitFor(() => { expect(screen.getByText('review')).toBeDefined() })
    expect(screen.getByText('learn')).toBeDefined()
    expect(screen.getByText('C:/home/.dsh/skills/review.md')).toBeDefined()
    expect(screen.getAllByRole('switch', { name: en.enabled })).toHaveLength(2)
  })

  it('imports a local file and reports the written name', async () => {
    const { importSkill } = renderTab()
    fireEvent.change(screen.getByPlaceholderText(en['import.placeholder']), { target: { value: 'C:/tmp/blender.md' } })
    fireEvent.click(screen.getByRole('button', { name: en['import.action'] }))
    await waitFor(() => { expect(screen.getByText('blender')).toBeDefined() })
    expect(importSkill).toHaveBeenCalledWith('C:/tmp/blender.md')
  })

  it('switches to attaching every enabled skill at once', async () => {
    const { setAutoAttach } = renderTab()
    await waitFor(() => { expect(screen.getByText('review')).toBeDefined() })
    fireEvent.click(screen.getByRole('tab', { name: en['mode.auto'] }))
    await waitFor(() => { expect(setAutoAttach).toHaveBeenCalledWith(true) })
  })

  it('toggles a skill and reloads the catalog', async () => {
    const { setEnabled, list } = renderTab()
    await waitFor(() => { expect(screen.getByText('review')).toBeDefined() })
    list.mockClear()
    const [first] = screen.getAllByRole('switch', { name: en.enabled })
    fireEvent.click(first!)
    await waitFor(() => { expect(setEnabled).toHaveBeenCalledWith('review', false) })
    await waitFor(() => { expect(list).toHaveBeenCalledTimes(1) })
  })

  it('adds a skill and rejects a malformed name', async () => {
    const { create } = renderTab()
    await waitFor(() => { expect(screen.getByText('review')).toBeDefined() })
    const name = screen.getByLabelText(en.addName)
    const content = screen.getByLabelText(en.addContent)
    fireEvent.change(name, { target: { value: 'Bad Name' } })
    fireEvent.change(content, { target: { value: '# X' } })
    fireEvent.click(screen.getByRole('button', { name: en.add }))
    expect(create).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe(en.invalidName)

    fireEvent.change(name, { target: { value: 'plan' } })
    fireEvent.click(screen.getByRole('button', { name: en.add }))
    await waitFor(() => { expect(create).toHaveBeenCalledWith('plan', '# X') })
  })

  it('removes a skill file', async () => {
    const { remove } = renderTab()
    await waitFor(() => { expect(screen.getByText('review')).toBeDefined() })
    fireEvent.click(screen.getAllByRole('button', { name: en.remove })[1]!)
    await waitFor(() => { expect(remove).toHaveBeenCalledWith('learn') })
  })
})
