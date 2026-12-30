import { describe, expect, it } from 'vitest'
import { modelSelectionSetupAgent, setup, updateSubagentSettings } from './harness.ts'

describe('Subagent enable setting', () => {
  it('hides delegation tools when Subagents are disabled at load', async () => {
    const ctx = await setup({ provider: 'mock', subagentEnabled: false })
    expect(ctx.tools.get('subagent')).toBeUndefined()
    expect(ctx.tools.getAll().some(tool => tool.name === 'subagent')).toBe(false)
  })

  it('removes and restores delegation tools when the setting changes live', async () => {
    const ctx = await setup({ provider: 'mock', liveSubagentSettings: true })
    expect(ctx.tools.get('subagent')).toBeDefined()
    await updateSubagentSettings(ctx, { enabled: false })
    expect(ctx.tools.get('subagent')).toBeUndefined()
    await updateSubagentSettings(ctx, { enabled: true })
    expect(ctx.tools.get('subagent')).toBeDefined()
    await updateSubagentSettings(ctx, { enabled: true })
    expect(ctx.tools.get('subagent')).toBeDefined()
  })

  it('removes and restores model discovery with the delegation tool', async () => {
    const ctx = await setup({ provider: 'mock', withModelSelection: true, liveSubagentSettings: true })
    const agent = modelSelectionSetupAgent(ctx)
    expect(ctx.tools.get('subagent', agent)).toBeDefined()
    expect(ctx.tools.get('list_subagent_models', agent)).toBeDefined()
    await updateSubagentSettings(ctx, { enabled: false })
    expect(ctx.tools.get('subagent', agent)).toBeUndefined()
    expect(ctx.tools.get('list_subagent_models', agent)).toBeUndefined()
    await updateSubagentSettings(ctx, { enabled: false })
    expect(ctx.tools.get('list_subagent_models', agent)).toBeUndefined()
    await updateSubagentSettings(ctx, { enabled: true })
    expect(ctx.tools.get('subagent', agent)).toBeDefined()
    expect(ctx.tools.get('list_subagent_models', agent)).toBeDefined()
    await updateSubagentSettings(ctx, { enabled: true })
    expect(ctx.tools.get('list_subagent_models', agent)).toBeDefined()
  })
})
