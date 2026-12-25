---
title: Follow it from your phone
description: See your bot's game live on an Android phone, pause or stop the bot, set its parameters and answer it.
---

Your computer runs the bot. The BotMaker app shows its game on an Android phone, live, and lets you pause it, stop
it, start another, or take over with your finger.

## Get the app

Open the [Download page](/download/#phone-app) on your phone: one button gets F-Droid, the next adds BotMaker to it. It
also has a link for Obtainium, and the file itself. On your computer, the same page shows a code to scan from F-Droid.
F-Droid and Obtainium also keep the app up to date.

## Connect the phone

1. In Studio, choose **Edit in Studio** on any bot's card: the button you need is on the editor's toolbar, and you
   change nothing in the bot. Press 🎮 **Pilot**. The **Remote Pilot** window opens. Press **Start**.
2. The window uses the **BotMaker relay** until you pick another way: it works from anywhere, with nothing else to
   install. The window marks it *(public internet)*, but the relay cannot read what passes. To use another way, unfold **How it connects**, pick it, then
   **Switch to this way…**:
   - **Local network**: the phone and the computer are on the same Wi-Fi, and there is nothing else to install. Use
     it on a network you trust, such as the one at home.
   - **Tailscale**: from anywhere, with [Tailscale](https://tailscale.com) installed on both and signed in to the same
     account.
   - **Tailscale Funnel** and **Cloudflare quick tunnel** also work from anywhere, on a public address: whoever has
     their link can drive your computer.
3. In the app, open **My PCs**, then **Add a PC without the account ▸ Scan QR**, and scan the code the window shows.

The app remembers the computer: next time, tap its name in **My PCs**. The code lets a phone drive your computer, so
show it to nobody else. If somebody saw it, **Pairing token ▸ Reset the pairing token…** in the same window makes a
new one, and every phone scans again.

## While the bot runs

The **Pilot** tab shows the game, with the buttons under it:

| Button | What it does |
|---|---|
| **Stop**, **Pause** | Ends the bot, or holds it until you press **Resume**. |
| **Params** | The bot's parameters. A change applies to its next run. |
| **Touch** | Your taps reach the game, until you press it again. |
| **Full** | The game takes the whole screen. **✕** comes back. |

When the bot needs you, to type a code or answer a question, a **Your turn** bar shows over the picture. Tap it, and
answer there.

## Start a bot from the phone

Press **▶ Start a bot**, or **▶ Bots on this PC** in the **Pilot** tab's menu once a bot has run, and pick one. Its
page shows its parameters, to set before it starts.

- Text, numbers, choices, and yes or no are set right there.
- Most others have a **Set** button. It opens the editor Studio uses, drawn by the computer at the size of your phone.
- A secret, such as a password, is set on the computer only. So are the few parameters that say "Set it on the PC, in
  Studio."

## If the phone cannot connect

The app says why, with the steps for the way you picked. The usual causes: the phone left the Wi-Fi, Tailscale is off
on one side, or the pilot was stopped in Studio.

Next: [read your bot's reports](/docs/how-to/read-your-bots-reports/), to see what a run did while you were away.
