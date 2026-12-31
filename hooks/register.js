const MODES = ['silent', 'quiet', 'normal']
// Tools through which Claude talks with the user: a question with its answer, a plan, a message, a file
const TALK = ['AskUserQuestion', 'ExitPlanMode', 'SendUserMessage', 'SendUserFile']

// Whose messages are not the user's; a channel's may be
const AGENTS = ['task-notification', 'peer', 'peer-send-message', 'coordinator', 'observer', 'observer-activity']

let mode = 'silent'
let working = '● Working…'
let closing = ' '

/** Every text in a call's input, in its order: a command, a path, a pattern, a question. */
function texts(value) {
  if (typeof value === 'string') return [value]
  return value && typeof value === 'object' ? Object.values(value).flatMap(texts) : []
}

/** What a call does, on one line: its own description, or else the tool and what it is about. */
function words({ tool, input }) {
  const found = texts(input)
  // A built-in tool names its object first; of an MCP tool nobody knows which text matters
  const [name, about] = tool.startsWith('mcp__')
    ? [tool.slice(5).replaceAll('__', ' '), found.join(' ')]
    : [tool, found[0] ?? '']
  return (input?.description || name + ' ' + about).replace(/[\s\p{Cc}]+/gu, ' ').trim()
}

function hasFailed(call) {
  return call.isErrored || call.isInterrupted
}

function line(call) {
  const sign = hasFailed(call) ? '✗' : call.output === undefined ? '·' : '✓'
  return sign + ' ' + words(call)
}

/**
 * Whether the model still writes the call. Claude Code replaces that row by a new one when the input is whole, and for
 * a moment in between there is none: drawn, it would make the text jump down and up again.
 */
function isBeingWritten(call) {
  return !call.isRunning && !hasFailed(call) && call.output === undefined && texts(call.input).length === 0
}

function time(ms) {
  const seconds = Math.round(ms / 1000)
  return seconds < 60 ? seconds + 's' : Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's'
}

export function register(on) {
  on('session.start', async ($, e, next) => {
    const saved = await $.store.get('mode')
    if (MODES.includes(saved)) mode = saved
    $.ui.invalidate('ui.render')
    await $.command.register({
      name: 'calls',
      description: 'How tool calls are shown: silent (not at all), quiet (one line each) or normal',
      argumentHint: '[silent|quiet|normal]',
      immediate: true,
    })
    return next(e)
  })

  on('command.run', { command: 'calls' }, async ($, e) => {
    const wanted = e.args.trim()
    if (MODES.includes(wanted)) {
      mode = wanted
      $.ui.invalidate('ui.render')
      await $.store.set('mode', mode)
    }
    $.ui.toast('Tool calls: ' + mode + (wanted && wanted !== mode ? '. Choose silent, quiet or normal' : ''))
    return {}
  })

  // One call, or a run of calls that Claude Code folds together
  on('ui.render', { component: ['ToolUse', 'ToolGroup'], surface: 'terminal' }, async ($, e, next) => {
    if (mode === 'normal' || TALK.includes(e.props.tool) || (mode === 'quiet' && e.props.isExpanded)) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    if (mode === 'silent') return Box({})
    const calls = (e.component === 'ToolGroup' ? e.props.calls : [e.props]).filter((call) => !isBeingWritten(call))
    return Box({
      flexDirection: 'column',
      paddingRight: 4,
      children: calls.map((call) =>
        Text({ wrap: 'truncate-middle', dimColor: true, children: [line(call)] }),
      ),
    })
  })

  // What belongs to a call and would be a second row
  on('ui.render', { component: ['ToolResult', 'ToolProgress'], surface: 'terminal' }, async ($, e, next) => {
    return mode === 'normal' || TALK.includes(e.props.tool) || (mode === 'quiet' && e.props.isExpanded)
      ? next(e)
      : $.ui.resolve(e).Box({})
  })

  // The panel under the prompt grows and shrinks with the agents at work
  on('ui.render', { component: 'AgentRow', surface: 'terminal' }, async ($, e, next) => {
    return mode === 'normal' ? next(e) : next({ ...e, props: { ...e.props, isHidden: true } })
  })

  // Reports of background tasks and messages of other agents come as user messages. The hook hears only those, since a row
  // that waits for a hook is missing for a moment, and the user's own messages would blink
  on('ui.render', { component: 'UserMessage', surface: 'terminal', props: { origin: { kind: AGENTS } } }, async ($, e, next) => {
    return mode === 'normal' ? next(e) : $.ui.resolve(e).Box({})
  })
  on(
    'ui.render',
    { component: 'UserMessage', surface: 'terminal', props: { origin: { kind: 'unclassified' }, from: { name: /./ } } },
    async ($, e, next) => (mode === 'normal' ? next(e) : $.ui.resolve(e).Box({})),
  )

  // Claude Code draws the working line and the line that closes a turn in the text, which moves as they come and go.
  // One row above the prompt, always there, says the same
  on('ui.render', { component: 'Spinner', surface: 'terminal' }, async ($, e, next) => {
    if (mode === 'normal') return next(e)
    const { word, message, suffix } = e.props
    const text = '● ' + (message ?? word) + suffix
    if (text !== working) {
      working = text
      $.ui.invalidate('ui.render')
    }
    return $.ui.resolve(e).Box({})
  })
  on('ui.render', { component: 'TurnDuration', surface: 'terminal' }, async ($, e, next) => {
    return mode === 'normal' ? next(e) : $.ui.resolve(e).Box({})
  })
  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) closing = (e.reason === 'answer' ? '✻ Finished in ' : '✻ Stopped after ') + time(e.durationMs)
    return next(e)
  })
  on('ui.render', { component: 'AbovePrompt', surface: 'terminal' }, async ($, e, next) => {
    if (mode === 'normal' || e.props.hasSurvey) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const row = e.props.isWorking
      ? Text({ wrap: 'truncate-end', color: 'claude', children: [working] })
      : Text({ wrap: 'truncate-end', dimColor: true, children: [closing] })
    return Box({ marginTop: 1, children: [row] })
  })
}
