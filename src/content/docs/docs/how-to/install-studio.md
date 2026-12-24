---
title: Install Studio
description: Where to get Studio for Linux, Windows or macOS.
---

The [install page](/install/) has the steps for your system, with the current version and the exact command or
download. It picks your system for you; the others are a tab away.

- **Linux:** one command for Fedora, RHEL, Debian and Ubuntu, which adds BotMaker's `dnf` or `apt` repositories and
  installs Studio with the `botmaker` command it needs:

  ```sh
  curl -fsSL https://botmakerdev.github.io/botmaker-studio/install.sh | sudo bash
  ```

  Studio then updates with your system (`sudo dnf upgrade`, `sudo apt upgrade`). On Arch, the install page shows
  the AUR command once the AUR lists Studio. Any other distribution takes the AppImage, which needs no root and
  updates itself from inside Studio.
- **Windows:** the installer from Studio's latest release.
- **macOS:** Studio is not built for macOS for now; the install page links the last release that was.

However it was installed, Studio updates itself: *Help ▸ Check for Updates*, or `botmaker studio update` with Studio
closed (`--check` only says where it stands). It updates the way Studio was installed — the package from its
repository, the AppImage in place, the MSI, the `.app` from the dmg — and checks each download against the release's
checksums first.

Studio bundles its own Java and JavaFX, so there is nothing else to install. The same page lists the other tools:
the `botmaker` command and the phone app.

Next: [run a bot](/docs/how-to/run-a-bot/) someone made, or build your own with
[your first program](/docs/tutorials/first-program/). To work with Claude Code or another AI tool, see
[Claude Code and other AI tools](/docs/how-to/use-ai-tools/).
