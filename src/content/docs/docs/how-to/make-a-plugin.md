---
title: Make and publish a plugin
description: Start a plugin from the example, try it in Studio before releasing it, and list it in the catalog.
---

A plugin teaches Studio new tricks: blocks, value editors, windows of its own, overlays while a program runs,
assistant tools. [What a plugin can add](/docs/how-to/add-a-plugin/#what-a-plugin-can-add) says what each kind is. This
guide gets one from nothing to listed. You need Java (JDK 25 or newer), Maven and `gh`; `botmaker doctor` checks all three.

## 1. Start from the example

```bash
botmaker plugin new discord-notifier
cd discord-notifier
```

That creates a working plugin project from the example plugin. Every value has a default derived from the name;
the ones you are likely to change:

| Option | What it sets | Default |
|---|---|---|
| `--owner` | the GitHub account the repository goes under; the `groupId` is `com.github.<owner>` | the account `gh` is signed in to |
| `--package` | the Java package | `com.github.<owner>.<name without punctuation>` |
| `--plugin-name` | the name a user reads (the pom's `<name>`) | the name, titled |
| `--class-prefix` | the start of each class name: `DiscordNotifierPlugin`, `DiscordNotifierTypes`, … | the name in CamelCase, less a trailing `-plugin` |
| `--minimal` | a plugin class that declares nothing yet and its one test, instead of the Greeter example | off |

Next to the sources sit `CHANGELOG.md` and `icon.png`. Studio shows the icon in **Plugins & Libraries** and the
changelog's new sections when a user upgrades your plugin, so keep both current; replace the default puzzle piece
with your own 64-pixel PNG. `DECLARE.md` walks through each kind of thing a plugin can declare;
[Declare a plugin's values](/docs/how-to/declare-values/) covers value types in full.

Every plugin has the same two modules, under the repository's `pom.xml`, which holds the version:

```
discord-notifier/
  pom.xml                   the repository: version, parent, the two modules
  discord-notifier/         the library: what a bot uses (api)
  discord-notifier-plugin/  the plugin: what Studio loads (plugin, its tests)
```

The plugin's identity is the plugin module's `groupId:artifactId`,
`com.github.<owner>.<name>:<name>-plugin`: what JitPack serves that module of the repository `<owner>/<name>` as, so
it never changes when you publish. There is no separate id. A plugin's artifactId ends in `-plugin`;
`botmaker plugin validate` refuses one that does not. If you rename a published plugin, set
`<botmaker.plugin.formerly>` in its pom to the coordinate it had, and bots that use it follow the rename. The plugin
module's pom also says which class is the plugin, in one property:

```xml
<properties>
    <botmaker.plugin>com.github.somedev.discordnotifier.plugin.DiscordNotifierPlugin</botmaker.plugin>
</properties>
```

Rename or move that class and run `botmaker plugin declare` (or edit the property), or nothing loads; the
project's own test fails `mvn verify` until you do. Put the project in its own GitHub repository named like the folder: the catalog lists plugins by
repository. The project also holds `jitpack.yml` and `.jitpack/`, how JitPack builds it; `plugin publish` keeps
them current, so leave them as they are.

To build against a newer Studio later, `botmaker plugin upgrade` moves the pom's `botmaker-plugin-parent`, which
pins the contract, the toolkit and JavaFX together, to its newest release and checks the plugin again.

## 2. Check it

```bash
botmaker plugin validate
```

This runs the checks the catalog runs on a plugin, among them building every holder class your plugin names, as
Studio does. A missing changelog or icon is a warning, never a failure. A local pass is not a promise: the catalog also checks that the
published pom declares the coordinate JitPack serves for your repository, which only a release can show.

The library is plain Java and names no BotMaker type: the plugin module says what Studio offers of it (its palette
step) and how each value is written back. To see what that glue leaves out of the library, and to write it:

```bash
botmaker plugin check    # each gap: a factory with no shape, an overload with no reference, a class not offered
botmaker plugin fix      # writes the fix of every gap, builds again, and puts the files back if that fails
```

A gap you leave on purpose goes in `src/main/botmaker/check.txt`, one member and its reason per line. An agent does
the same through the core's `plugin_engine` tool.

### Or open it in Studio

Studio opens a plugin as a project of its own. On the home screen, **My plugins** lists the plugins in your projects
folder; **＋ New plugin** creates one as `botmaker plugin new` does, and **Open folder…** opens one that lives
elsewhere. The plugin window shows the library's types, each with a red dot while its glue has a gap, and switches
between a page per type and a tab per kind of glue (palette, references, call facts, values, windows). Each gap has
**Fix** and **Dismiss…**; the **Overview** fixes every easy one at once. Hiding or labelling a member, offering a
class, adding a shape or a call fact are buttons too: Studio writes the Java, builds, and puts every file back if the
build fails.

**Try in a bot…** picks one of your bots that uses this plugin, switches it to your local build and reloads it after
each change, so you see the new blocks at once; **Leave the try** puts the bot back as it was. **Versions…** saves
and publishes the plugin as the Versions tab does for a bot, and **Assistant…** opens your AI tool (Claude Code,
Codex, opencode or Gemini CLI) in the plugin's folder, where it may edit the files itself.

## 3. Try it in Studio

Either let the command do it:

```bash
botmaker plugin run --project MyBot   # builds, adds it to ~/BotMakerProjects/MyBot, opens Studio
```

or do it by hand: run `mvn install`, open a project in Studio, and in **Project ▸ Plugins & Libraries…** tick
**Dev mode**. Studio then loads development builds from your computer's Maven repository and offers yours as
*(local build)*. After each rebuild, press **Reload plugins** to pick it up. Dev mode is per project and on this computer
only; nothing is released.

## 4. Publish it

In the plugin's folder, with everything committed and pushed:

```bash
botmaker plugin publish           # the next patch release
botmaker plugin publish minor     # or minor, or major
botmaker plugin publish --dry-run # the checks and the entry, nothing tagged
```

It checks the plugin, tags and releases the next version, waits for JitPack to build it, checks the jar, and opens
the pull request that lists it in the [catalog](/docs/explanation/catalog/). The catalog merges it when the same
checks pass there. Studio users can then add it in **Plugins & Libraries**; until your account is ranked, Studio
asks each of them before it first loads your plugin.

To stop listing it: `botmaker plugin unpublish --repo <owner/name>`, or `--release <tag>` for one release only.
