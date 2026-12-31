# Colloquium

[![Windows x64 tests on main](https://github.com/debuggin/colloquium/actions/workflows/windows.yml/badge.svg?branch=main)](https://github.com/debuggin/colloquium/actions/workflows/windows.yml)
[![Linux x64 tests on main](https://github.com/debuggin/colloquium/actions/workflows/linux-x64.yml/badge.svg?branch=main)](https://github.com/debuggin/colloquium/actions/workflows/linux-x64.yml)
[![Linux arm64 tests on main](https://github.com/debuggin/colloquium/actions/workflows/linux-arm64.yml/badge.svg?branch=main)](https://github.com/debuggin/colloquium/actions/workflows/linux-arm64.yml)
[![macOS Intel tests on main](https://github.com/debuggin/colloquium/actions/workflows/macos.yml/badge.svg?branch=main)](https://github.com/debuggin/colloquium/actions/workflows/macos.yml)
[![Release and its tests](https://github.com/debuggin/colloquium/actions/workflows/release.yml/badge.svg?event=push)](https://github.com/debuggin/colloquium/actions/workflows/release.yml)
[![Latest version](https://img.shields.io/github/v/release/debuggin/colloquium)](https://github.com/debuggin/colloquium/releases/latest)
[![Apache 2.0 licence](https://img.shields.io/github/license/debuggin/colloquium)](LICENSE)

Colloquium lets you read what [Claude Code](https://code.claude.com/docs/en/overview) writes while it goes on working. In
the terminal, the rows of its tool calls grow, shrink and change, and the text you're reading jumps up and down with them.

This is Claude Code without the plugin. Try to read the numbered list at the top:

![Without the plugin: commands of different length and diffs come and go under the list, and push it up and down until it's gone](images/normal.gif)

If you don't care about commands, diffs and their output and just want a conversation, this plugin hides them, or shows each
one on a single line.

A *colloquium* was a talk between two people, which is what's left when the machinery is out of sight.

## Three modes

Type `/calls` and the name of a mode. It works at once, even while Claude is working, and also changes what's already on the
screen. New sessions start in the mode you chose last, and the first time it's `silent`. `/calls` alone tells you which one is on.

The recordings show the same request as the one above, in a small invented ferry shop.

**`/calls silent`** shows only the conversation: what you write, what Claude writes, and the questions it asks you.

![Silent: the list stays where it is while Claude works, and moves only when Claude writes something](images/silent.gif)

**`/calls quiet`** adds one line for each call. `·` is at work, `✓` went well and `✗` failed. The line says what the call does
in Claude's own words where it gave some, or else names the tool and what it's about. It's cut before the edge of the window,
so it never takes a second row.

![Quiet: each command, search and edit adds one line, and the list moves up by one row](images/quiet.gif)

**`/calls normal`** is Claude Code as you know it, as in [the first recording](#colloquium).

In `silent` and `quiet`, one row above the prompt tells you whether Claude is working or how long it took. Reports of
background tasks, messages from other agents and the list of agents under the prompt are hidden too.

In `quiet`, a click on a row opens it as Claude Code shows it, with its links (set `FORCE_HYPERLINK=1` if your terminal lacks
`WT_SESSION`), and a click closes it again.

## Install it

You need Claude Code. We tried version 2.1.358, in fullscreen rendering (`/tui fullscreen`).

Download the zip from the [latest release](https://github.com/debuggin/colloquium/releases/latest) and compare its SHA-256
hash with the entry in `SHA256SUMS`. Extract it, open a shell in the folder `colloquium` that was in it and run the script. The
same zip works on Windows, Linux and macOS. On Windows, use Git Bash.

```sh
sh install.sh
```

It copies the few files of the plugin into `~/.claude/skills/colloquium`, from where Claude Code loads your own plugins, and
it writes nothing else. If you've set `CLAUDE_CONFIG_DIR`, it takes that folder in place of `~/.claude`. You can delete the
download afterwards. New sessions have Colloquium, and in one that's already open, type `/reload-plugins`.

There's nothing to build, so `sh install.sh` works in a clone of this repository as well. We don't test on a Mac with Apple
silicon.

## Update it, or take it out

For a newer version, install it in the same way. It replaces the old one, and the mode you chose stays.

To take it out, run

```sh
sh ~/.claude/skills/colloquium/install.sh uninstall
```

and type `/reload-plugins` in sessions that are still open. This deletes that one folder. Claude Code keeps the mode you chose
in a small file in `~/.claude/plugins/store`.

## What it doesn't do

- It changes only what your terminal draws. Claude runs the same tools and gets the same results, and no permission or setting
  is touched. Nothing is sent or logged. If the plugin fails, Claude Code draws as usual.
- It never hides a request for permission. Claude Code doesn't let a plugin do that.
- The text still moves up when Claude writes something new and when you send a message. In `quiet`, it also moves by one row for
  each new call. If you send a message while Claude works, Claude Code itself takes the message off the screen for an instant
  before it puts it into the conversation, and we can't change that.
- Claude Code marks the row above the prompt with `[-]`, and a click there folds the row away. The number of agents and background
  shells stays in the line under the prompt.
- In `quiet`, a call gets its line when Claude has finished writing the call. A long file can take a few seconds until then.
- In `silent`, the detailed transcript (`ctrl+o`) hides tool calls too. To look something up, type `/calls quiet` or `/calls normal`.
- Other places that show the session, such as the desktop app, look as before.

## Work on it

The plugin is [`hooks/register.js`](hooks/register.js). To try a change, start `claude --plugin-dir .` in your clone; Claude Code
loads the file again when you save it. What such a plugin can do is in Claude Code's
[documentation on mods](https://code.claude.com/docs/en/plugins/mods/overview.md).

```sh
claude plugin validate .
claude plugin test
sh tests/install.sh .
```

The workflows run these on each push to `main`, on every system that has a badge above. Then a fresh machine for each installs the
packed plugin beside another one, has Claude Code load it and takes it out again. None of this needs an account.

The version in [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json) follows [Semantic Versioning](https://semver.org/).
Before tagging a release, update [`RELEASE.md`](RELEASE.md) and try the matching `vMAJOR.MINOR.PATCH` tag with the **Release**
workflow on `main`. A manual run tests and packs the files. Only pushing the tag publishes them.

## License

[Apache License 2.0](LICENSE)
