---
title: What does Reeltinee do on its own?
answer: "A few things happen without you asking: the app reconnects a channel that drops, picks the best picture your connection can take, saves data on a slow or metered connection, asks whether you're still watching after a long stretch, and keeps your place in films and shows on every device."
topic: live-tv
order: 30
versions: Reeltinee server and web 1.18, the Apple TV and iPhone app 1.0.1, and the Android app 0.17.0
updated: 2026-12-12
---

## While you watch live TV

- **Reconnects a dropped channel.** If the picture freezes, the app keeps the last frame on screen, shows **Reconnecting…**, and tries again for up to five minutes. See [A channel won't play](/help/channel-wont-play/).
- **Catches up with live.** If playback falls too far behind, the app jumps back to live. **Jump to Live** (Google TV, web: **Jump to live**) does the same when you've paused or started a program over.
- **Shares one connection.** When two people in your household watch the same channel, the server sends both from one connection to the source.
- **Gets the next channel ready.** The server may get the channels next to the one you're watching ready, so changing channels is quicker.
- **Restarts a stream that breaks.** If a channel's source jumps or stops sending, the server restarts it, usually before you notice.

## Picture and data

- **Quality** starts on **Automatic**: the best your connection allows.
- **Converts when it has to.** If a device can't play a video as it is, the server converts it, and the player says so.
- **Save data** caps the picture at 720p. On iPhone and iPad it turns on by itself on mobile data and in Low Data Mode.

## Films and shows

- **Remembers where you stopped**, on every device: see [resuming](/help/resume/).
- **Plays the next episode** when one ends: see [next episode](/help/next-episode/).
- **Asks "Are you still watching?"** after three episodes in a row that played on their own, or four hours with no button pressed. If nobody answers within 60 seconds, playback stops.
- **Skips intros** if your server or your settings say so, with **Undo** for a few seconds after.

## What it never does

It never switches you to another channel or a different source for a channel on its own, and it never sends anything about you to Reeltinee's developers. See [privacy](/help/privacy/).

> **Coming soon:** pausing and rewinding live TV further back, restarting a stream from the player's options, and choosing to watch live slightly behind the live edge. These pages will change as each one ships.
