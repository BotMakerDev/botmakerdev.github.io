---
title: Set up Android games
description: What to install on your computer so a bot can play an Android game, on Linux and on Windows.
---

A bot plays an Android game in an emulator: an Android phone that runs in a window of your computer. Which one you
need depends on the bot.

- **The bot names a reference device.** BotMaker builds that emulator for you from a fixed recipe, so the game looks
  the same to the bot on every computer. Follow the steps below.
- **The bot plays in an emulator you installed.** On Windows, go to [Emulators for Windows](#emulators-for-windows). On
  Linux, that is Waydroid or an Android Studio emulator: [Emulator checks](/docs/how-to/launch-a-game/#emulator-checks)
  say what it still needs, and repair what they can.

## Build a reference device

BotMaker downloads the emulator itself. What you install first is Google's Android SDK command-line tools.

### 1. Get the command-line tools

Download *Command line tools only* from
[Android Studio's download page](https://developer.android.com/studio#command-line-tools-only). Unzip it so that its
`bin` folder is `cmdline-tools/latest/bin` inside your Android SDK folder:

| System | Android SDK folder |
|---|---|
| Linux | `~/Android/Sdk` |
| Windows | `%LOCALAPPDATA%\Android\Sdk` |
| Either, when you set it | `$ANDROID_HOME` |

If you already have Android Studio, add *Android SDK Command-line Tools (latest)* in its SDK Manager instead.

### 2. Install platform-tools and accept the licences

Run these yourself, from the Android SDK folder: BotMaker never accepts a licence for you.

```sh
cmdline-tools/latest/bin/sdkmanager platform-tools
cmdline-tools/latest/bin/sdkmanager --licenses
```

The second command shows each licence, including the Android system image's, and asks you to accept it. If you skip
it, the first build of a reference device stops and shows you the licence it needs.

### 3. Build the device

In Studio, open **📱 Emulators ▸ Reference devices** and press **Build…** on the version your bot names. Or start the
bot: its first run builds the device.

The build installs the system image, sets every value of the recipe and saves a snapshot that each run starts from.
It takes a few minutes and a few GB of disk. On Linux, the emulator needs KVM (`/dev/kvm`).

## Emulators for Windows

**LDPlayer 14** is the one we recommend, and **MuMu Player 12** the second choice: BotMaker sets them up, manages
their instances and signs them in to Google for you. BlueStacks 5 and MEmu 9 work too. A game's emulator checks offer
the version we tested.

Next: [follow the bot from your phone](/docs/how-to/follow-from-your-phone/).
