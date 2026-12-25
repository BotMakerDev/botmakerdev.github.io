---
title: Launch a game for a bot
description: Tell an SDK bot which game to start and where it runs.
---

A bot made with the [SDK](/plugins/BotMakerDev/botmaker-sdk/) starts its game before it plays. It starts it the way you
already do, through the launcher that has it: BotMaker adds no launch settings of its own. This guide picks the
game, says which window the bot watches, and chooses where the game runs.

## 1. Pick the game

Press the toolbar's 🎮 game button (**Choose game** until a game is picked; then it shows the game's name). The
window shows the games this computer's launchers and app menu already list, as covers. The row of choices at the
top narrows them: **All**, **Recent**, one per launcher (Steam, Epic, Heroic, Faugus, Lutris, GOG…), one per
Android emulator instance, Waydroid's apps and the menu's games.

Pick the game. It joins the list of games the bot supports, shown as pills above the covers; the first one is the
one you prefer, and **✕** removes one. **▶ Launch game** starts it without running the bot, to check it starts.

Some games need one more step:

- **A Windows game with no launcher** (Linux): **Add a game in Lutris…** opens Lutris. Add the game there, from a
  store's tab, an installer or its `.exe`, and it is listed here; Lutris starts it from then on. A program in a [Bottles](https://usebottles.com/) bottle is
  started with Bottles.
- **An Android game not installed yet:** search Google Play for it, or **Install from file…** for an APK, and pick
  the instance to install it on. Studio starts the instance first if it is stopped.
- **A game on a phone:** connect the phone over `adb`. Phones are listed in ⌖ **Point bot at…**, tab
  **Emulators & phones**, under **Phones**.

Before a launch, Studio checks that the game can start: it waits out a download the launcher is running, offers
to open a launcher that is signed out, and offers to install a game that is not installed.

### Install or update the game

Under the picked game, a line says whether it is installed, with **Install** and **Update**:

- **Steam** opens its own install dialog; an update Steam has pending is started.
- **Lutris** opens its installer for the game. Lutris has no update command: update the game in Lutris.
- **Heroic**: an Epic game is installed and updated by Heroic's own `legendary` (restart Heroic to see it); a GOG or
  Amazon game opens in Heroic, where you press Install.
- **Android**: BotMaker keeps the game's `.apk`/`.xapk` files in its APK library (`~/.local/share/botmaker/apps`
  on Linux, the two newest versions of each game; a file you install from also goes there). It installs from the
  library first, then Google Play's own files through [goopdl](https://github.com/Villoh/goopdl) (Aurora Store's
  anonymous accounts: no Google account, and no Google Play needed on the emulator; splits, asset packs and OBB
  files included), then Google Play on the emulator when it has it, then APKPure, then the game's store page in
  your browser: download the file there and BotMaker picks it up from your Downloads folder. An update installs
  only a newer version, and the result says which of these served it. goopdl needs Python 3.11 or newer; BotMaker
  installs it in a folder of its own the first time, every package pinned by its digest.

**Download from APKPure** is off until you tick it. APKPure is a third-party copy of Google Play that has been
found serving modified apps ([apkeep's warning](https://github.com/EFForg/apkeep/blob/master/USAGE-apkpure.md));
BotMaker asks once and remembers, and you can untick it. **Get Google Play…** shows how to add Google Play to the
emulator: on Waydroid, re-initialising it with its Google Play image and registering it with Google; on an Android
Studio emulator, a device made from a Google Play system image.

The assistant does the same through `setup`: `readiness`, `install_game` (or a file you name in the chat) and
`update_game`. It never allows APKPure itself.

### Emulator checks

For a game on Waydroid or an Android Studio emulator, **Emulator checks** under the picked game lists what the
emulator needs: Waydroid set up and running, Android started, internet inside it, Google Play, the ARM translator, the
screen size. A failed check says what was found. **Fix** repairs it when BotMaker can, and only when you press it;
if the fix changes the system, your desktop's password window opens. **Undo** puts back the translator a fix replaced.
A failure BotMaker can't repair shows the commands to run. BotMaker does not install Waydroid.

The assistant reads the same list with `setup`'s `emulator_checks` and runs a fix with `fix`; the password window still
opens on your desktop, so you decide. `launch_game` refuses an emulator it cannot start and names the check.

### Emulators on Windows

On Windows, use **LDPlayer 14** (recommended) or **MuMu Player 12**; BlueStacks 5, MSI App Player and MEmu 9 work too.
GameLoop is not supported. The same **Emulator checks** cover them: installed and at the tested version, the instance,
its ADB port and switch, memory, Android started, Google Play, a Google account, the ARM translator and the screen
size, with **Fix** and **Undo** where BotMaker can repair it. LDPlayer, BlueStacks and MSI share one ADB port, so only
one of them runs at a time.

The toolbar's **📱 Emulators** window manages them all: each instance's configuration (screen, FPS, memory, accounts,
games) and **Apply** to make it so, clone, rename and delete for LDPlayer, MuMu and MEmu, the running instances with
their live screens, and Google sign-in on an instance: you type the password once, in BotMaker's own dialog. A 2-step
code or a captcha is yours to answer there. On a signed-in instance BotMaker installs a game by pressing **Install** in
Google Play, and never presses a price, **Buy** or **Pre-register**.

## 2. Point the bot at the game's window

A new bot is on **Automatic**: it reads the window, the emulator or the phone its game is launched in. To choose
yourself, press ⌖ **Point bot at…**. Pick the game's window from **Windows**, a device from **Emulators & phones**, or
a monitor or the whole desktop from **Screens**, then press **Select**. If the game is not open yet,
**▶ Launch and pick…** starts it and recommends the window it opens. Everything the bot looks for is looked for there.

## 3. Choose where the game runs

Open **Project ▸ Parameters…** and find `gameRunsIn` in the SDK's group `Settings`:

- **A private display** (Linux, and the default there): the game runs on a display of the bot's own and never
  appears on your desktop, so you keep using your computer. Steam, Heroic and Faugus run one copy per user, so if
  one is already open on your desktop, Studio offers to close it before the launch.
- **My desktop:** you watch the bot work, and share the screen with it. Events go to the game's window; if a game
  ignores them, turn on `takeOver` in the same group, and the pointer moves to each click and back.
- **A virtual machine** (Windows): the game runs in a virtual machine Studio set up, and you keep using your computer.

## Who picks, the author or the runner

The games the bot supports are its author's list. Somebody who only runs the bot picks one of them in the bot's
**Runner** window (to see it as they do, press **👁 Preview**). With no pick, a run starts the first game on the
list that this computer can launch. Both are plain Java under the bot's package (`src/main/java/<your package>/`).

The author's list is the bot's own data, committed with it, in
`plugins/com_github_botmakerdev_botmaker_sdk/sdk_plugin/Sdk.java`:

```java
@SdkValue(SdkValue.Id.LAUNCH_TARGETS)
public static List<Launcher> launchTargets() {
    return List.of(/* the games you picked */);
}
```

The pick is a parameter, in the SDK's group `Game`. The method below, in
`params/com_github_botmakerdev_botmaker_sdk/sdk_plugin/Game.java`, holds the bot's default and is published with it;
what each person picks stays on their computer:

```java
@SdkValue(SdkValue.Id.LAUNCH_TARGET)
@Param.Shown(description = "Which of the bot's games this computer launches")
public LaunchChoice launchTarget() {
    return LaunchChoice.of("");
}
```
