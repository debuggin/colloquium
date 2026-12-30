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

## Install it

You need [Claude Code](https://code.claude.com/docs/en/quickstart). We tried version 2.1.358, in fullscreen rendering
(`/tui fullscreen`).

Download the zip from the [latest release](https://github.com/debuggin/colloquium/releases/latest) and compare its SHA-256
hash with the entry in `SHA256SUMS`. Extract it, open a shell in the extracted folder and run this. On Windows, use Git Bash.

```sh
sh install.sh
```

It copies the few files of the plugin into `~/.claude/skills/colloquium`, from where Claude Code loads your own plugins, and
it writes nothing else. If you've set `CLAUDE_CONFIG_DIR`, it takes that folder in place of `~/.claude`. You can delete the
download afterwards. New sessions have Colloquium, and in one that's already open, type `/reload-plugins`.

For a newer version, do the same again. The mode you chose stays.

To take it out:

```sh
sh ~/.claude/skills/colloquium/install.sh uninstall
```

Then type `/reload-plugins` in sessions that are still open. The mode you chose stays in a small file of Claude Code's, in
`~/.claude/plugins/store`.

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
