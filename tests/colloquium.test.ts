import { expect, mock, test } from 'claude-code/testing'

const RUNNING = { tool_use_id: 't1', isRunning: true, isErrored: false, isInterrupted: false }
const DONE = { ...RUNNING, isRunning: false, output: { stdout: 'a\nb' } }
const BASH = { tool: 'Bash', input: { command: 'sleep 9;\n  echo hi', description: 'Wait and greet' } }

const site = (component: string, props: object, surface = 'terminal') =>
  ({ plugin: 'colloquium', component, requestId: 'r1', viewport: { columns: 80, rows: 30 }, surface, props }) as any

/** Every site that belongs to tool calls. */
const TOOL_SITES = [
  site('ToolUse', { ...BASH, ...RUNNING }),
  site('ToolUse', { ...BASH, ...DONE }),
  site('ToolResult', { tool_use_id: 't1', tool: 'Bash', output: { stdout: 'a' }, isErrored: false }),
  site('ToolGroup', { calls: [{ ...BASH, ...DONE }], isActive: false, isExpanded: false }),
  site('ToolProgress', { tool_use_id: 't1', kind: 'background_hint', hint: '(ctrl+b)' }),
  site('UserMessage', { text: 'Agent done', origin: { kind: 'task-notification' }, isExpanded: false }),
  site('UserMessage', { text: 'hello', origin: { kind: 'peer' }, from: { name: 'helper' }, isExpanded: false }),
  site('UserMessage', { text: 'hello', origin: { kind: 'unclassified' }, from: { name: 'mate' }, isExpanded: false }),
]

/** What is part of the conversation in every mode. */
const TALK_SITES = [
  site('ToolUse', { tool: 'AskUserQuestion', input: { questions: [] }, ...DONE }),
  site('ToolResult', { tool_use_id: 't1', tool: 'AskUserQuestion', output: {}, isErrored: false }),
  site('UserMessage', { text: 'hello', origin: { kind: 'composer' }, isExpanded: false }),
  site('UserMessage', { text: 'hello', origin: { kind: 'unclassified' }, isExpanded: false }),
  site('UserMessage', { text: 'hello', origin: { kind: 'channel', server: 's' }, from: { name: 'me' }, isExpanded: false }),
]

const setMode = ($: any, args: string) => $.command.run({ command: 'calls', args })

function stub(on: any, toasts: string[] = []) {
  mock.store(on, {})
  on('ui.toast', ($: any, e: any) => {
    toasts.push(e.text)
    return { value: undefined }
  })
}

async function keeps($: any, what: object) {
  const ui = await $.ui.mount(what)
  const kept = await ui.keepsBeneath()
  await ui.unmount()
  return kept
}

async function drawn($: any, what: object) {
  const ui = await $.ui.mount(what)
  const tree = await ui.drawn()
  await ui.unmount()
  return tree
}

test('silent draws nothing for tool calls and keeps the conversation', async ($, on) => {
  stub(on)
  await setMode($, 'silent')
  for (const what of TOOL_SITES) {
    expect(await keeps($, what)).toBe(false)
    expect((await drawn($, what)).children ?? []).toHaveLength(0)
  }
  for (const what of TALK_SITES) expect(await keeps($, what)).toBe(true)
})

test('quiet draws one line that cannot wrap for each call, and no result', async ($, on) => {
  stub(on)
  await setMode($, 'quiet')
  const lines = async (component: string, props: object) =>
    ((await drawn($, site(component, props))).children ?? []).map((text: any) => {
      expect(text.props.wrap).toBe('truncate-middle')
      return text.children.join('')
    })
  const file = { tool: 'Edit', input: { replace_all: false, file_path: '/a/b.txt', old_string: 'x', new_string: 'y' } }
  const find = { tool: 'mcp__shop__find', input: { shop: 'north', words: ['green tea'], limit: 1 } }

  expect(await lines('ToolUse', { ...BASH, ...RUNNING })).toEqual(['· Wait and greet'])
  expect(await lines('ToolUse', { ...BASH, ...DONE })).toEqual(['✓ Wait and greet'])
  expect(await lines('ToolUse', { ...BASH, ...DONE, isErrored: true })).toEqual(['✗ Wait and greet'])
  expect(await lines('ToolUse', { tool: 'Bash', input: { command: 'a;\n\tb' }, ...RUNNING })).toEqual(['· Bash a; b'])
  expect(await lines('ToolGroup', { calls: [{ ...file, ...DONE }, { ...find, ...RUNNING }] })).toEqual([
    '✓ Edit /a/b.txt',
    '· shop find north green tea',
  ])
  // Still being written by the model: Claude Code will replace this row
  expect(await lines('ToolUse', { tool: 'Write', input: {}, ...RUNNING, isRunning: false })).toEqual([])
  expect(await lines('ToolResult', { tool_use_id: 't1', tool: 'Bash', output: {}, isErrored: false })).toEqual([])
})

test('quiet opens and closes a call and its result with isExpanded, while silent stays empty', async ($, on) => {
  stub(on)
  const read = { tool: 'Read', input: { file_path: '/a/pic.png' }, ...DONE }
  const expanded = [
    site('ToolUse', { ...read, isExpanded: true }),
    site('ToolGroup', { calls: [read], isActive: false, isExpanded: true }),
    site('ToolResult', { tool_use_id: 't1', tool: 'Read', output: {}, isErrored: false, isExpanded: true }),
    site('ToolProgress', { tool_use_id: 't1', kind: 'background_hint', hint: '(ctrl+b)', isExpanded: true }),
  ]
  const collapsed = [
    site('ToolUse', { ...read, isExpanded: false }),
    site('ToolGroup', { calls: [read], isActive: false, isExpanded: false }),
    site('ToolResult', { tool_use_id: 't1', tool: 'Read', output: {}, isErrored: false, isExpanded: false }),
    site('ToolProgress', { tool_use_id: 't1', kind: 'background_hint', hint: '(ctrl+b)', isExpanded: false }),
  ]

  await setMode($, 'quiet')
  for (const what of expanded) expect(await keeps($, what)).toBe(true)
  for (const what of collapsed) expect(await keeps($, what)).toBe(false)

  await setMode($, 'silent')
  for (const what of expanded) {
    expect(await keeps($, what)).toBe(false)
    expect((await drawn($, what)).children ?? []).toHaveLength(0)
  }
})

test('normal leaves every part to Claude Code, and so does another surface', async ($, on) => {
  stub(on)
  await setMode($, 'normal')
  for (const what of [...TOOL_SITES, ...TALK_SITES]) expect(await keeps($, what)).toBe(true)
  await setMode($, 'silent')
  for (const what of TOOL_SITES) expect(await keeps($, { ...what, surface: 'desktop' })).toBe(true)
})

test('the agent panel is empty unless the mode is normal', async ($, on) => {
  stub(on)
  let isHidden: boolean | undefined
  on('ui.render', ($: any, e: any) => {
    isHidden = e.props.isHidden
    return { type: 'Text', props: {}, children: ['row'] }
  })
  for (const [mode, expected] of [['silent', true], ['quiet', true], ['normal', false]] as const) {
    await setMode($, mode)
    await drawn($, site('AgentRow', { id: 'a1', status: 'running', rowIds: ['a1'], isHidden: false }))
    expect(isHidden).toBe(expected)
  }
})

test('one row above the prompt says whether Claude works, and the text has no such line', async ($, on) => {
  stub(on)
  on('turn.complete', () => ({ text: '' }))
  const row = async (isWorking: boolean) => {
    const tree: any = await drawn($, site('AbovePrompt', { hasSurvey: false, isCollapsed: false, isWorking }))
    expect(tree.children[0].props.wrap).toBe('truncate-end')
    return tree.children[0].children.join('')
  }
  const spinner = (message: string | null) => site('Spinner', { word: 'Brewing', message, suffix: '…', mode: 'tool-use' })
  const closed = site('TurnDuration', { word: 'Brewed', durationMs: 64000 })
  const end = { turnId: 't', reason: 'answer', answer: '', durationMs: 64000, isAborted: false }

  await setMode($, 'silent')
  // Never empty, so the row is there before the first turn too
  expect(await row(false)).toBe(' ')
  expect((await drawn($, spinner(null))).children ?? []).toHaveLength(0)
  expect(await row(true)).toBe('● Brewing…')
  await drawn($, spinner('Compacting conversation'))
  expect(await row(true)).toBe('● Compacting conversation…')
  await $.turn.complete(end)
  expect(await row(false)).toBe('✻ Finished in 1m 4s')
  await $.turn.complete({ ...end, agentId: 'a1', durationMs: 1000 })
  expect(await row(false)).toBe('✻ Finished in 1m 4s')
  await $.turn.complete({ ...end, reason: 'aborted', isAborted: true, durationMs: 3000 })
  expect(await row(false)).toBe('✻ Stopped after 3s')
  expect((await drawn($, closed)).children ?? []).toHaveLength(0)

  await setMode($, 'normal')
  for (const what of [spinner(null), closed]) expect(await keeps($, what)).toBe(true)
  expect(await keeps($, site('AbovePrompt', { hasSurvey: false, isCollapsed: false, isWorking: true }))).toBe(true)
})

test('the mode is kept for the next session, and a wrong name changes nothing', async ($, on) => {
  const saved = new Map<string, unknown>([['mode', 'quiet']])
  const toasts: string[] = []
  on('store.get', ($, e) => ({ value: saved.get(e.key) }))
  on('store.set', ($, e) => {
    saved.set(e.key, e.value)
    return { value: undefined }
  })
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('command.register', () => ({ value: undefined }))
  on('session.start', () => ({ cwd: '/work' }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await setMode($, '')
  await setMode($, 'loud')
  expect(saved.get('mode')).toBe('quiet')
  await setMode($, 'normal')
  expect(saved.get('mode')).toBe('normal')
  expect(toasts).toEqual([
    'Tool calls: quiet',
    'Tool calls: quiet. Choose silent, quiet or normal',
    'Tool calls: normal',
  ])
})
