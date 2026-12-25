---
title: The botmaker command
description: Every botmaker command and its options, from the commands' own help.
---

`botmaker` has two nouns: `plugin` is what extends Studio, `bot` is what you build with it. Each can be created,
tried and published. Every command answers `--help`, which is where this page comes from.

Options every command takes:

| Option | |
|---|---|
| `-h`, `--help` | Show the command's help and exit. |
| `-V`, `--version` | Print the version and exit. |
| `--quiet` | No progress on stderr. |
| `--debug` | Print stack traces as well as the message. |

## botmaker bot

### bot new

```
botmaker bot new [--dir=<path>] [--from=<owner/repo>] [--tag=<tag>] [--package=<pkg>] <name>
```

Create a bot project. With no `--from` it writes a blank project: a pom and one `main()`. With `--from` it clones
that bot at its newest release, linked to its author by the git remote `upstream`.

| Option | |
|---|---|
| `<name>` | The project name. Becomes the folder; for a blank project, the artifactId and the entry class's name too. |
| `--dir` | Where to create it: the project lands in `<path>/<name>`. Default: the current folder. |
| `--from` | Start from a published bot instead of a blank project. |
| `--tag` | Which release of `--from` to start at. Default: its newest. |
| `--package` | The Java package of a blank project. Default: `com.<name>`, lowercased. |

### bot publish

```
botmaker bot publish [--dir=<directory>] [--repo=<owner/name>] [--tag=<tag>] [--dry-run] [patch|minor|major]
```

Run in the bot's folder. Bumps the newest `vX.Y.Z` tag (patch by default; `v0.1.0` first), checks that a catalog
plugin is declared, the bot compiles and a class holds `main`, then tags, releases and opens the pull request
listing it. The catalog's checks merge it when they pass. See [Publish a bot](/docs/how-to/publish-a-bot/).

| Option | |
|---|---|
| `patch`, `minor`, `major` | How the newest tag is bumped. Default: `patch`. |
| `--dir` | The bot project. Default: the current folder. |
| `--repo` | The bot's GitHub repository. Default: the folder's origin, or a new one named after the folder. |
| `--tag` | The version exactly, instead of a bump. One already released is listed as it is. |
| `--dry-run` | Check, print what would be listed, and create or tag nothing. |

### bot unpublish

```
botmaker bot unpublish --repo=<owner/name> [--release=<tag>]
```

Opens the pull request that removes the bot's catalog entry, or with `--release` only that release. Nothing else
changes.

### bot yank

```
botmaker bot yank --repo=<owner/name> --release=<tag> --reason=<text>
botmaker bot yank --repo=<owner/name> --release=<tag> --undo
```

Opens the pull request that marks one release of the bot as pulled, with the reason, or with `--undo` no longer
pulled. Nothing else changes.

| Option | |
|---|---|
| `--repo` | The bot's repository. |
| `--release` | The release to yank. |
| `--reason` | Why, in 1 to 300 characters, shown to whoever is on the release. |
| `--undo` | List the release again. It takes no `--reason`. |

### bot list

List the bots the catalog lists, with their rank.

### bot export

```
botmaker bot export [--dir=<directory>] [--out=<dir>]
```

Write the bot as a `.bmk` file, for people who only run bots. Run it in the bot's folder, at a tagged commit. The
file holds the pom, the icon, the sources and resources, and every jar the bot runs with that Maven Central does not
serve byte for byte; Central's jars are listed and fetched the first time the file opens. `bot publish` makes one
for each release already. See [Run a bot](/docs/how-to/run-a-bot/).

| Option | |
|---|---|
| `--dir` | The bot project. Default: the current folder. |
| `--out` | Where the file is written. Default: the bot's folder. |

### bot run

```
botmaker bot run [<folder>] [--entry=<title>]
botmaker bot run [<folder>] --runs=<N> [--pin=[<run>:]<pool>=<value>]… [--all-or-none] [--dry-run] [-y]
```

Run a bot from the terminal, with Studio open or closed. BotMaker's core opens the bot and runs its `main`, or the
run a plugin declares with that toolbar title. The bot's output is printed as it comes, and the end says how the run
ended and where its run log is. Ctrl+C stops the run. Studio must have been started once on this computer.

With `--runs`, it starts several runs of the bot's `main` at once, each dealt its own row of the bot's pools. It shows
what can run and asks before it starts; the runs go on after the command ends.

| Option | |
|---|---|
| `<folder>` | The bot's folder. Default: the current folder. |
| `--entry` | A run a plugin declares, by its toolbar title. Default: the bot's `main`. |
| `--runs` | How many runs to start at once. |
| `--pin` | With `--runs`: fix a pick, the pool and the value as `--dry-run` writes them; run 1 when no run is given. Repeatable. |
| `--all-or-none` | With `--runs`: start none unless all of them can run. |
| `--dry-run` | With `--runs`: only show how many can run and what each is dealt. |
| `-y`, `--yes` | With `--runs`: start what can run without asking. |

| Exit code | |
|---|---|
| `0` | The run ended. With `--runs`: they started, or the dry run counted them. |
| `1` | The bot did not start: its compile failed, or the start was refused. |
| `2` | The bot could not be opened, or BotMaker's core did not answer. |
| `3` | `--all-or-none`, and fewer can run than asked. |
| `130` | Stopped by Ctrl+C. |

## botmaker plugin

### plugin new

```
botmaker plugin new [--dir=<directory>] [--owner=<account>] [--package=<pkg>]
                    [--class-prefix=<Prefix>] [--minimal]
                    [--plugin-name=<name>] [--plugin-version=<version>] [--parent=<version>]
                    <artifact-id>
```

Create a plugin project from the example plugin. Every value has a default derived from the artifact id, so the id
alone is a working command line.

| Option | |
|---|---|
| `<artifact-id>` | The repository's name, its pom's artifact id and the folder's name, e.g. `discord-notifier`. The modules are `<name>` (the library) and `<name>-plugin` (the plugin), `<name>` being the id less a trailing `-plugin`. |
| `--dir` | Where to generate. Default: the current folder. |
| `--owner` | The GitHub account the repository goes under; the `groupId` is `com.github.<owner>`. Default: the account `gh` is signed in to. |
| `--package` | The Java package. Default: `com.github.<owner>.<name with no punctuation>`. |
| `--class-prefix` | What the classes are named after: `<Prefix>Plugin`, `<Prefix>Types`, … Default: the artifact id in CamelCase, less a trailing `-plugin`. |
| `--minimal` | A plugin class that declares nothing, its one test, the pom, a changelog and an icon; no example. |
| `--plugin-name` | The name a user reads, the pom's `<name>`. Default: the artifact id, titled. |
| `--plugin-version` | The new project's own version. Default: `0.1.0-SNAPSHOT`. |
| `--parent` | The `botmaker-plugin-parent` version its pom names, which pins the contract and the toolkit together. Default: the release this `botmaker` was built with. |

It also writes `jitpack.yml` and `.jitpack/build.sh`, how JitPack builds the plugin; `plugin publish` refreshes them.

### plugin declare

```
botmaker plugin declare [--dir=<directory>] [--no-build] [<class>]
```

Set the pom's `botmaker.plugin` to the plugin class: the one class extending `DeclaredPlugin` directly, or the one
named when there are several. `plugin validate` suggests it when the property is missing or names another class.

### plugin upgrade

```
botmaker plugin upgrade [--dir=<directory>] [--to=<tag>]
```

Move the pom's `botmaker-plugin-parent` to its newest release (or `--to`'s), then compile and run the checks of
`plugin validate`. The parent pins the contract, the toolkit and JavaFX together.

### plugin validate

```
botmaker plugin validate [--no-build] [--coordinate=<G:A:V>] [<dir>]
```

Run the checks the catalog runs on a plugin. A local pass is not a promise the pull request passes: the catalog
also checks that the published pom declares the coordinate JitPack serves for the repository.

| Option | |
|---|---|
| `<dir>`, `--dir` | The plugin project. Default: the current folder. |
| `--no-build` | Trust the existing `target/classes`. |
| `--coordinate` | Check a published artifact instead of a working copy: catches a plugin that builds on your machine but publishes a pom nobody else can resolve. |

It also compares the library with the one your last release pinned: a public member removed or reshaped needs a
`@Migrate` rule in the plugin, or its name in the pom's `<botmaker.removed>`. A member that is still there but was
made static, is no longer static, or went from public to protected counts as changed, and is reported too.

Managed values are judged as BotMaker writes them. One with no starting value is refused when BotMaker has nothing to
start it with, such as an enum, or a type that no plugin declares.

### plugin check

```
botmaker plugin check [--json] [<dir>]
```

Build the plugin, then list what its glue leaves out of the library: a factory with no shape, a type a bot builds
that Studio cannot read back, an overload with no reference, a class the palette neither offers nor hides. Dismiss
one in `src/main/botmaker/check.txt`, `<member> <reason>` per line; a line naming a member that is gone is reported.
Exit 1 while a gap or a stale line is left, or when the plugin's library is not among its dependencies. A plugin meant
to have no library says `<botmaker.library>none</botmaker.library>` in its pom: it passes, and the answer says nothing
was compared.

| Option | |
|---|---|
| `<dir>` | The plugin module, or the repository holding it. Default: the current folder. |
| `--json` | Print the gaps and the stale lines as JSON, for an agent. |

### plugin fix

```
botmaker plugin fix [<dir>] [--gap=<member>]… [--point <kind> <type> <call>…]
```

Write the fix of each gap `plugin check` lists: a part for a factory, a `Ref` constant in `LibraryRefs` for a member
named nowhere, an offer in the palette. `--point` writes a fact about a type's calls as a step of its `CallSchema`
(kinds `exclusive`, `after`, `implies`, `converts`, `cleared-on`). The plugin is built again after; if it no longer
compiles, every file written is put back. Exit 1 while a gap is left.

| Option | |
|---|---|
| `<dir>` | The plugin module, or the repository holding it. Default: the current folder. Before `--point`. |
| `--gap` | Fix only this gap, its member as `plugin check` prints it. Repeatable. Default: every gap. |
| `--point` | One fact per run, last on the line: its words run to the end. A call is `Type::name` or the member as `plugin check` prints it. |

### plugin migrate

```
botmaker plugin migrate [--list] [<dir>]
```

Build the plugin, then list what it owes the bots built on it: each member deprecated for removal, gone or changed
since the last release, with how it stands. On a terminal it offers, for each open one, to write its `@Migrate` rule's
skeleton, to drop it with `@Migrate.Dropped`, or to put back a member removed too early. Exit 1 while one stays open.
See [Plugin migrations](/docs/reference/plugin-migrations/).

| Option | |
|---|---|
| `<dir>` | The plugin project. Default: the current folder. |
| `--list` | Only list, even on a terminal. |

### plugin run

```
botmaker plugin run [--dir=<directory>] [--no-build] [--project=<name>] [--studio=<command>] [--umbrella=<dir>]
```

Build the plugin, add it to a bot project, and open Studio on it. Nothing is tagged or released: `mvn install` puts
the build on your computer, where Maven looks first.

| Option | |
|---|---|
| `--dir` | The plugin project. Default: the current folder. |
| `--no-build` | Skip `mvn install`. |
| `--project` | A project under `~/BotMakerProjects` to add the plugin to. |
| `--studio` | How to launch Studio. Or set `$BOTMAKER_STUDIO`. |
| `--umbrella` | A BotMaker source checkout, whose Studio is started with `javafx:run`. Or `$BOTMAKER_UMBRELLA`. |

### plugin publish

```
botmaker plugin publish [--dir=<directory>] [--repo=<owner/name>] [--tag=<tag>] [--dry-run] [patch|minor|major]
```

Run in the plugin's folder. Bumps the newest `vX.Y.Z` tag (patch by default), checks the plugin, tags and releases
it, waits for JitPack, checks the jar and opens the pull request listing it. The catalog's checks merge it when they
pass. Before tagging it refuses a `-SNAPSHOT` parent, and commits `jitpack.yml` and `.jitpack/` when they differ from
the ones this `botmaker` carries. The options are those of `bot publish`, except that `--repo` must agree with the
folder's origin. See
[Make and publish a plugin](/docs/how-to/make-a-plugin/).

### plugin unpublish

```
botmaker plugin unpublish --repo=<owner/name> [--release=<tag>]
```

Opens the pull request that removes the plugin's catalog entry, or with `--release` only that release.

### plugin yank

```
botmaker plugin yank --repo=<owner/name> --release=<tag> --reason=<text>
botmaker plugin yank --repo=<owner/name> --release=<tag> --undo
```

Opens the pull request that marks one release of the plugin as pulled, with the reason, or with `--undo` no longer
pulled. The options are those of `bot yank`.

### plugin list

List the plugins the catalog lists, with their rank.

## botmaker core

BotMaker's core is the process that holds the open bots, runs them and serves the assistant's tools; Studio is one of
its clients. Only `start`, `restart` and `open` start a core when none runs.

| Command | |
|---|---|
| `core status [--json]` | What the core holds now. |
| `core watch [--kind=<kind>,…]` | Follow what the core hears, one line per event, until it ends or Ctrl+C. |
| `core dashboard [--print]` | Open the core's dashboard in the browser, or print its link, which is good once and for a minute. |
| `core start` | Start the core unless one runs. |
| `core quit [--force]` | End the core. Refused while a bot runs, and, unless `--force`, while Studio or an assistant uses it. |
| `core restart [--force]` | End the core and start a fresh one. |
| `core open <dir>` | Open a project in the core. |
| `core close [--force] [--keep-run]` | Close the open project. Refused while Studio holds it. `--keep-run` lets a bot running now finish first. |
| `core reload` | Read the open project's libraries and plugins again, as after a change of its pom. |
| `core stop [<run_id>\|all]` | Stop the run, or the one named, or all of this bot's. |
| `core pilot [<act>]` | The Remote Pilot; see below. |

| Exit code | |
|---|---|
| `0` | Done. |
| `1` | The core refused. |
| `2` | No core runs on this computer, or it could not be reached. |

### core pilot

```
botmaker core pilot [--transport=<transport>] [status|start|stop|reset]
```

Show the open bot's game in the BotMaker phone app. `start` prints the code to scan, in a terminal only, since whoever
holds it controls the game; `reset` makes a new one. With no word it says the pilot's status. See
[Follow it from your phone](/docs/how-to/follow-from-your-phone/).

`--transport` is for `start`, and is remembered: `relay` (until you pick another), `tailnet`, `funnel`, `quick-tunnel`
or `lan`. `funnel` and `quick-tunnel` are on the public internet.

## Other commands

### reports

```
botmaker reports [--repo=<owner/repo> | --run=<folder>] [--group-by=<dimension>]
                 [--level=warn|error] [--since=<yyyy-mm-dd>] [--json]
```

Count a bot's reported problems. It reads the issues BotMaker opened on the bot's repository, or run logs with `--run`.
See [Read your bot's reports](/docs/how-to/read-your-bots-reports/).

| Option | |
|---|---|
| `--repo` | The bot's GitHub repository. Default: the folder's `upstream` remote, else its `origin`. |
| `--run` | A `run.jsonl`, a run's folder, or a folder of runs (`target/botmaker-runs`). |
| `--group-by` | What to count by, a dimension the reports list. Default: the first one. |
| `--level` | Only this level. |
| `--since` | Only problems met from this day on (UTC). |
| `--json` | Answer in JSON. |

### tool

```
botmaker tool [--project=<dir>] [<plugin>] [<operation>]
```

Run a plugin's operation: one of its assistant tools, or one of its runs. With no plugin it lists the plugins that have
some; with a plugin (`sdk`, or `groupId:artifactId`), its operations. The bot is `--project`, or this folder when it
holds one. A tool that needs values is called from Studio or the assistant.

| Exit code | |
|---|---|
| `0` | Done. |
| `1` | The tool refused, or the run did not start. |
| `2` | The command line named nothing that exists, or BotMaker could not be reached. |
| `130` | Stopped by Ctrl+C. |

### advisory

```
botmaker advisory new --repo=<owner/name> --release=<tag>[,<tag>…] --severity=<low|medium|high|critical>
                      --summary=<text> [--url=<https link>]
botmaker advisory extend --release=<tag>[,<tag>…] <id>
botmaker advisory withdraw --reason=<text> <id>
```

For the catalog's admins: open the pull request that files a security advisory against releases of one entry, names
more releases in it, or withdraws it. An advisory is never deleted. `<id>` is `BMA-<year>-<number>`; the summary and
the reason hold 1 to 300 characters.

### doctor

Check the tools the other commands need — Java, Maven, `gh` and Studio — all at once, instead of one at a time
halfway through a build. It reaches no network.

### completion

Print the shell completion script: verbs, options and their values. The rpm and the deb install it already. For a
jar, or to try it in one shell:

```bash
source <(botmaker completion)
```

zsh runs the same script through `bashcompinit`:

```bash
autoload -U +X compinit bashcompinit && compinit && bashcompinit
source <(botmaker completion)
```

### mcp-bridge

```
botmaker mcp-bridge [--studio=<command>] [--umbrella=<dir>]
```

Serve BotMaker's MCP tools over stdio, for an assistant such as Claude Code. In the MCP client's configuration:
`{"type":"stdio","command":"botmaker","args":["mcp-bridge"]}`. It forwards to BotMaker's core on this computer and
starts the core when none is running, so an assistant can open, edit and run a bot with Studio closed. Studio's own
tools appear while Studio is open, and the `start_studio` tool starts it the way `--studio` or `--umbrella` says.
Studio must have been started once on this computer.

### ai

```
botmaker ai <tool> [-C <folder>] [--allow-shell] [-- <tool args>]
```

Start Claude Code (`claude`), Codex (`codex`), Gemini CLI (`gemini`) or opencode (`opencode`) in a bot's folder,
this one unless `-C` names it, with BotMaker's MCP tools through this command's own `mcp-bridge` and the tool's own
file edits turned off, as Studio's Assistant window starts it. `--allow-shell` lets it run shell commands (Codex
always may, in its read-only sandbox). Arguments after `--` go to the tool: `botmaker ai codex -- exec "…"`. The
terminal is the tool's until it exits, and its exit code is this command's, so a script tells this command's own
refusals from the tool's failures by the message on stderr. Before the tool starts, exit 2: not a bot's folder (a plugin's
included), no such tool, or, on Windows with a `.cmd` tool, an argument holding a line break, `"` or `%`; exit 1:
the tool is not installed.

### mcp install

```
botmaker mcp install <claude|codex|opencode|gemini> [--print] [--dev [--umbrella <dir>]]
```

Register BotMaker's MCP server, named `botmaker`, in the tool's user settings, so every session of it has
the tools: Claude Code through `claude mcp add --scope user`, Codex's `~/.codex/config.toml`, opencode's
`~/.config/opencode/opencode.json`, Gemini CLI's `~/.gemini/settings.json`. Only that entry changes; a file it
cannot safely rewrite is left alone, and the entry printed for you to add. `--print` only prints it. The entry
holds this command's path: run it again after an upgrade. `--dev`, for BotMaker's own developers, registers a
checkout's built jar with `--umbrella`; `--umbrella <dir>` implies `--dev`. It turns off no edit: use `botmaker ai`
for that. Both `ai` and `mcp install` come after cli 0.12.0.

### update

```sh
botmaker update
```

Replace this `botmaker` with its latest release. The download is checked against the release's
`checksums_sha256.txt` first. A copy from a package manager, JBang or the Claude plugin is left to them.

## botmaker studio

```sh
botmaker studio [<project>] [--studio=<command>]
```

Start the released Studio on its own, optionally on a project of `~/BotMakerProjects`. What it prints goes to a log
in BotMaker's cache folder, whose path is said.

### studio set

```sh
botmaker studio set [--command=<command>] [--umbrella=<dir>] [--forget-command] [--forget-umbrella]
```

Say once where Studio is, if not where its installer puts it: a released Studio's command, a BotMaker source checkout,
or both. With no option it says what is saved.

### studio dev

```sh
botmaker studio dev [--no-build] [--no-ui] [--umbrella=<dir>] [<project>]
```

For BotMaker's own developers: build the Studio of a BotMaker source checkout and start it. `--no-build` starts what was
built last; `--no-ui` keeps the assistant from pressing or reading Studio's windows.

### studio update

```sh
botmaker studio update [--check] [--studio=<path>]
```

Update the installed Studio to its latest release, the way it was installed: the rpm or deb from its `dnf` or
`apt` repository (or the release's package when there is none), the AppImage replaced in place, or the MSI
run. Each download is checked against the release's `checksums_sha256.txt`. Root is
asked by `sudo` at a terminal, else `pkexec`. It refuses while Studio runs. `--check` says the installed and latest
versions and how it would update, and installs nothing. Studio's *Help ▸ Check for Updates* does the same.
