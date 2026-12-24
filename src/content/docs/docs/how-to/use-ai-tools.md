---
title: Claude Code and other AI tools
description: Let Claude Code, Codex, opencode or Gemini CLI build and run your bots through BotMaker's own tools.
---

An AI tool works on your bots through BotMaker's MCP tools: it reads files freely, and changes a bot through those
tools only. They work with or without Studio open.

## The Claude Code plugin

BotMaker's MCP tools are also a Claude Code plugin. They give you your bots and their runs, plus the Android
emulators on your computer (list, start, install a game, screenshot, tap):

```sh
claude plugin marketplace add BotMakerDev/botmaker-claude-plugin
claude plugin install botmaker@botmaker
```

The plugin needs Java 25 or newer: `$BOTMAKER_JAVA`, `$JAVA_HOME` or `java` on your `PATH`. On first use it fetches
the `botmaker` command's jar and checks its sha256.

## Start any tool on a bot

Every AI tool gets the same MCP tools from [the `botmaker` command](/docs/reference/cli/). Studio's 🤖 Assistant
window starts each tool that way; outside Studio, start it from the bot's folder with `botmaker ai`:

```sh
cd MyBot
botmaker ai codex          # or opencode, claude, gemini
```

<figure class="shot">
  <img class="only-light" src="/shots/assistant-light.webp" alt="Studio's Assistant window: the AI tool picked, every tool call of the session listed with how often it was used, and one edit_code call with its arguments and reply." loading="lazy" />
  <img class="only-dark" src="/shots/assistant-dark.webp" alt="" loading="lazy" />
  <figcaption>The <b>🤖 Assistant</b> window lists every call an AI tool made, with its arguments and what Studio answered.</figcaption>
</figure>

`botmaker ai` points the tool at BotMaker, with or without Studio open, and turns off its own file edits; it says
which before handing you the terminal. `--allow-shell` lets the tool run shell commands too. To give it one task
and get the answer, pass the tool's own arguments after `--`, on one line:

```sh
botmaker ai codex -- exec "open this bot and add a print of hello at the end of main"
botmaker ai opencode -- run "list my projects"
```

On Windows, where npm installs the tool as a `.cmd`, such an argument may not hold a line break, a `"` or a `%`:
`botmaker ai` refuses it rather than let Windows change it.

### Codex

Install it with `npm install -g @openai/codex` and log in with `codex login`. Under `botmaker ai codex` it runs in
its read-only sandbox: it can read and run commands, not write files. Started by hand in the bot's folder, Codex
reads the folder's `.codex/config.toml`, which asks for that sandbox too, only once you trust the folder in Codex.

### opencode

Install it (`curl -fsSL https://opencode.ai/install | bash`, or `npm install -g opencode-ai` on Windows) and log in
with `opencode auth login`; it runs any model, a local one too.
Under `botmaker ai opencode` its edits and shell commands are denied (shell asks first with `--allow-shell`).
Started by hand, it reads the folder's `opencode.json`: edits denied, shell asks first.

### Claude Code

The plugin above, or `botmaker ai claude`: Edit and Write are denied, and shell commands unless `--allow-shell`.
Started by hand, it reads the folder's `.claude/settings.json`, which denies edits under `src`.

### Gemini CLI

`botmaker ai gemini` excludes its `write_file` and `replace` tools (and its shell unless `--allow-shell`). This has
not yet been tried against an installed Gemini CLI.

## Have the tools in every session

To have the tools in every session of a tool you start yourself, register them once:

```sh
botmaker mcp install codex   # or opencode, claude, gemini; --print shows the entry instead
```

This changes only BotMaker's entry in the tool's own settings; run it again after you move or upgrade the
`botmaker` command, whose path the entry holds. It turns nothing off. In a bot's folder, Studio leaves `AGENTS.md`
and each tool's file saying to work through the tools: those keep a tool from slips, not from a determined one.
`botmaker ai` is the guarded way.
