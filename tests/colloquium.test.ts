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
]

/** What is part of the conversation in every mode. */
const TALK_SITES = [
  site('ToolUse', { tool: 'AskUserQuestion', input: { questions: [] }, ...DONE }),
  site('ToolResult', { tool_use_id: 't1', tool: 'AskUserQuestion', output: {}, isErrored: false }),
  site('UserMessage', { text: 'hello', origin: { kind: 'composer' }, isExpanded: false }),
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

test('the working line is one row and says what Claude Code says', async ($, on) => {
  stub(on)
  await setMode($, 'silent')
  const text = async (message: string | null) => {
    const tree: any = await drawn($, site('Spinner', { word: 'Brewing', message, suffix: '…', mode: 'tool-use' }))
    expect(tree.children[0].props.wrap).toBe('truncate-end')
    return tree.children[0].children.join('')
  }
  expect(await text(null)).toBe('● Brewing…')
  expect(await text('Compacting conversation')).toBe('● Compacting conversation…')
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
