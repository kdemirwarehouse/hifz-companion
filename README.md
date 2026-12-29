# Hifz Companion

A phone-first web app for tracking Quran memorization: what you know, what you are learning and what
comes next. In Turkish the app is called **Ezber Yoldaşı**.

**Live app:** <https://hifz-companion-theta.vercel.app>

| Today | Study, with the player | Game (dark) |
| --- | --- | --- |
| ![Today screen](docs/today.png) | ![Study screen with the player bar](docs/study.png) | ![Game screen](docs/game-dark.png) |

## Features

- **Three lists:** Memorized, Learning and To memorize. Add a whole surah, a single ayah or any range.
  Shortcuts cover common picks such as the short prayer surahs and Ayat al-Kursi.
- **Ayah-by-ayah progress:** tap an ayah's number once you know it. When the last one is marked, the
  entry moves to Memorized. Long surahs offer a jump to where you left off, and marking many ayahs at
  once can be undone.
- **Listening:** play one ayah or the whole range, repeat each ayah 1, 3, 5 or 10 times, slow it down
  and choose between three reciters.
- **Player:** a bar above the tabs pauses, skips to the previous or next ayah and seeks within one. The
  recitation goes on while you move between pages, and the lock screen and notification have controls
  too.
- **Gradual hiding:** hide some, half or all of the words, and tap a word's place to reveal it.
- **Spaced review:** memorized entries come back for review. Recite, reveal the text to check, then grade
  yourself; a mistaken grade can be undone. *Easy* doubles the wait (up to 30 days),
  *Hard* halves it and *Forgot* brings the entry back tomorrow.
- **Weak ayahs:** misses in the game and ayahs flagged in a review gather on one page, with a game round
  of their own. Right answers clear them.
- **Motivation:** a daily goal, a streak, milestones, badges and a 114-tile mosaic that fills with
  colour as surahs are memorized. Tap a tile to see the surah's name and progress.
- **Complete the ayah:** rounds of 10 multiple-choice questions: the missing word, the ending, or the
  next ayah. A wrong answer on a memorized entry brings its review forward to today.
- **Account (optional):** sign in with a 6-digit code sent by email; there is no password. Lists,
  progress and weak ayahs are then saved to the account and shared between devices. The app works fully
  without one.
- **Reminders:** a notification at the time you set on a clock by dragging its hands, only on days that have reviews. On an iPhone the
  app must first be added to the home screen.
- **Works offline:** after the first visit the whole app is on the device, except the recitations and the
  account. It updates itself when there is a connection.
- **Backup:** save the lists and progress to a file and restore them on any device.
- **Ayah and hadith of the day:** a new one every day, in Arabic with the Turkish or English translation
  of the chosen language. They are part of the app, so they need no connection of their own.
- **Turkish and English** interface, **light and dark** themes.
- **Translation:** under every ayah, in the chosen language, with the translator's notes. One button hides it.
  The game stays in Arabic.

## Recent changes

- **Translation under every ayah**, with a button to hide it.
- **Reminders** on days with reviews.
- **Works offline**, except recitations and accounts.
- **Every entry comes back within 30 days**; it was 60.
- **Accounts** with email code sign-in, and lists that follow you from device to device.
- **Player bar** that stays on screen while you use the rest of the app.
- **Lock screen and notification controls**, also for ayahs shorter than 5 seconds.
- **Reworked review and game:** reveal before grading, undo, and clearer right and wrong answers.
- **Shorter way to the text**, larger touch targets, better contrast and a soft press on buttons.
- **Ayah and hadith of the day** on the home page.
- **Guided tour** for newcomers: a story that shows what each button does. It can be opened again from
  **My lists**.
- **Opening animation:** a mushaf opens when the app starts. A tap skips it.

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run the tests |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the build locally |

Vercel builds and publishes every push to `main`: `dist/` as a static site, and `api/` as server
functions. Open the live app on a
phone and use "Add to Home Screen" to launch it like an app.

## Where your data lives

Lists and progress are stored in the browser (`localStorage`) of the device you use.

- **Signed in:** a copy is also kept in your account. It is saved shortly after each change and when you
  leave the app. Changes made without a connection wait on the device and are saved once it is back.
  Changes made on two devices are brought together rather than overwritten. Signing out removes the
  lists from the device, not from the account. Language, theme and sound settings stay on each device.
- **Without an account:** clearing the browser's site data erases the lists, so make a backup from
  **My lists → Backup** now and then. On iPhone, add the app to the Home Screen: Safari can clear the
  data of sites left unused for a while.

There is no offline mode yet; opening the app needs a connection.

## No controls on the lock screen?

The browser and the phone decide whether to show them. Open the app in the browser itself rather than
inside a chat app. On Android, also allow the browser's notifications and notifications on the lock
screen.

## Setting up accounts

Until these are in place, the app hides everything about accounts. In the Vercel project:

1. **Storage → Create Database → Upstash for Redis** (free plan), connected to this project. This adds
   `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. **Settings → Environment Variables:** add `GMAIL_USER`, the Gmail address that sends the codes, and
   `GMAIL_APP_PASSWORD`, an [app password](https://myaccount.google.com/apppasswords) of that account.
3. Redeploy.

Never put these values in the repository. Codes last 10 minutes and allow 5 guesses. Codes and session
cookies are stored only as hashes. `npm run dev` serves the app without the functions in `api/`.

## Reminders

They use the same setup as accounts, but no sign-in. `vercel.json` starts `/api/remind` every 15 minutes, the
most the free plan allows, and each start can be up to 15 minutes late. The key pair that signs the notifications is made on first use
and stays in the database. The server knows only the device's push address, its language and time zone, the
time, and how many reviews fall on each day. It forgets a device after 30 days without a visit.

## Project structure

```
api/         Entry point of the server functions
server/      Sign-in codes, sessions, saved lists and reminders (with tests)
src/
  data/      Quran text, surah names and their sources
  lib/       Logic without UI: lists, reviews, progress, quiz, merging, translations (with tests)
  pages/     One file per screen
  ui/        Shared components
```

Built with React, TypeScript and Vite. Accounts run on Vercel Functions, with Upstash Redis for storage and
Nodemailer for the emails; `web-push` sends the reminders.

## Quran text

The Arabic text is the **Tanzil** text in modern (Simple) spelling, included verbatim (CC BY 3.0,
© Tanzil Project, [tanzil.net](https://tanzil.net)). It must not be modified; a test checks its
checksum. This edition has no pause (waqf) marks. See [SOURCES.md](src/data/SOURCES.md) for origin and
verification.

## Translations and hadiths

The translations under the ayahs and of the ayah of the day are from [QuranEnc.com](https://quranenc.com) (Ali Özek and others in Turkish,
Saheeh International in English) and the hadiths from [HadeethEnc.com](https://hadeethenc.com), all
unmodified. The home page names the surah and the hadith collections; the credits are under **Sources**
at the end of My lists.

## Recitations

Audio is streamed from the [Islamic Network](https://alquran.cloud) CDN and is not copied into this
project. Its [terms](https://alquran.cloud/terms-and-conditions) allow streaming for personal and
educational use; the copyright stays with the reciters.

## Fonts

[Scheherazade New](https://github.com/silnrsi/font-scheherazade) 4.500, set to place every kasra under
its letter, and
[Figtree](https://github.com/erikdkennedy/figtree), both under the SIL Open Font License.
