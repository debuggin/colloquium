# Colloquium

A mod for [Claude Code](https://code.claude.com/docs/en/plugins/mods/overview.md) that lets you read the conversation in
peace. While Claude works, the rows of its tool calls grow, shrink and change, and the text you are reading jumps with
them. Colloquium shows tool calls in one of three modes:

| Command | What you see of tool calls |
| :- | :- |
| `/calls silent` | Nothing. Only the conversation, and one line that says Claude is working |
| `/calls quiet` | One line for each call, cut before the edge of the window: `·` at work, `✓` done, `✗` failed |
| `/calls normal` | Claude Code's own drawing |

`/calls` alone tells you the present mode. A change works at once, also while Claude is working and for what is on the
screen already, and is kept for later sessions. The first time, the mode is `silent`.

It changes only what the terminal draws. No call, prompt, result, permission or setting is touched, and nothing is sent
or logged. If the mod fails, Claude Code draws as usual.

## Install

It was tried with Claude Code 2.1.358 on Windows, in fullscreen rendering (`/tui fullscreen`). Nothing in it depends on
the system, but Linux and macOS are untried. Clone the repository into the folder from which Claude Code loads your own plugins in every session.

Linux, macOS and Git Bash:

```sh
git clone <this repository> ~/.claude/skills/colloquium
```

PowerShell:

```powershell
git clone <this repository> "$HOME\.claude\skills\colloquium"
```

New sessions have it. In a session that is already running, type `/reload-plugins`.

To take it out, delete the folder `colloquium` there and type `/reload-plugins` in running sessions. To try it for one
session without installing it: `claude --plugin-dir <folder of this repository>`.

## What stays visible

- Your messages, everything Claude writes, its questions with your answers, plans, and files it sends you.
- Requests for permission. A mod can't hide them, and this one draws nothing over them.
- The line that closes a turn, such as `Baked for 30s` or `Waiting for 1 background agent to finish`. It takes the place
  of the working line, so the text stays where it is when a turn ends.
- The output of commands you type yourself, and the count of agents in the hint line under the prompt.

In `silent` and `quiet`, reports of background tasks, messages from other agents and the agent panel under the prompt are
hidden too. The transcript of ctrl+o follows the mode as well: `/calls normal` shows all of it.

The text still moves up when Claude writes something new, when a turn begins, and in `quiet` by one row for each new
call. A call gets its line when Claude has finished writing it: Claude Code replaces the row at that moment, and a line
drawn earlier would vanish and come back.

## Tests

```sh
claude plugin validate .
claude plugin test
```
