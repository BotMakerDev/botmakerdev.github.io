---
title: Run a bot
description: Open a bot from Explore in BotMaker, or its .bmk file, and run it without editing anything.
---

A published bot comes as one file, `<name>-<version>.bmk`. Open it in BotMaker and the bot shows in **My bots**,
ready to run. You do not need to edit it, or to know Java.

<figure class="shot">
  <img class="only-light" src="/shots/home-light.webp" alt="Studio's bot list: two bots under My bots, each with Run and Edit in Studio, and a published bot under Get more bots." loading="lazy" />
  <img class="only-dark" src="/shots/home-dark.webp" alt="" loading="lazy" />
  <figcaption>Studio opens on its bot list: <b>My bots</b> above, <b>Get more bots</b> from the catalog below.</figcaption>
</figure>

## Before you start

[Download BotMaker](/download/) and install it. The `.bmk` holds the bot's sources and the libraries it runs with; the
parts that depend on your system (screen capture, reading text, mouse and keyboard) come from the installed BotMaker.
The same file opens on Linux and Windows.

A bot that plays an Android game also needs an emulator on your computer:
[Set up Android games](/docs/how-to/set-up-android-games/) says which one, and how to get it.

## Open it from Explore

In [Explore](/explore/), a bot whose author published a file has an **Open in Studio** button. It hands the bot
to BotMaker, which gets the file itself: nothing lands in your downloads. Your browser may ask first whether to open
BotMaker; allow it. If nothing opens, the card says "Didn't open? Install BotMaker Studio": BotMaker is not
installed, or, on Windows, it has not been started once since it was installed (its first start registers the
links).

On a phone, or from another computer, press **Send to my PC** instead and pick the PC: Studio there offers to open the
bot. Sign in to the same [account](/account/) in the browser and in that Studio first.

A bot without the button was released without a file: start a project from it in Studio instead (**＋ New bot**,
then the bot). When the author deleted the release, its card says "This release is no longer available."

## Or open the file

Beside the button, **Download .bmk** gets the file itself, to keep or to give to someone. BotMaker opens on the bot
list. Drop the `.bmk` anywhere on it, or start BotMaker with the file:

```bash
botmaker-studio --open=SwordXStaff-0.1.2.bmk
```

Before anything runs, the file is checked:

- **A bot the catalog lists**: the file must be the one the catalog approved for that release. The catalog rebuilt
  it from the author's commit and kept its fingerprint (a sha256); a file that differs is refused, with the reason.
  Each library inside is checked against the list the file carries.
- **A file the catalog does not list** (shared privately, or someone's unpublished bot) still opens, after a
  stronger warning: nobody checked it.

The first time you open a bot by an author, a sheet asks first: "“SwordXStaff” by its author (Community) runs code on
this computer." Choose **Run it** only for a bot you trust; a bot can do anything a program on your computer can.
For a bot the catalog lists, BotMaker remembers your answer for its later versions; an unlisted file asks each
time.

## Run it

The bot then shows in **My bots**. **▶ Run** opens its Run window: the settings its author offers, the bot's
status ("Ready — game window found"), and **▶ Start**. Press **Pause** to stop it. The values you
set are kept, and applied again when you open a newer version of the same bot.

To change the bot, choose **Edit in Studio** on its card. BotMaker gets the author's project at that version,
linked to them, so their later versions can still be merged in.

## Where it is kept

An opened bot is unpacked into BotMaker's data folder, for running only. Only its newest version is kept: once a
newer one opens and passes its check, the older one is deleted. **Remove from My bots** on its card deletes it; its settings stay,
and opening it again brings it back.

Next: [set up Android games](/docs/how-to/set-up-android-games/), when the bot plays one, or
[follow the bot from your phone](/docs/how-to/follow-from-your-phone/).
