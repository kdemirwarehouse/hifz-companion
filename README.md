# Hifz Companion

A phone-first web app for tracking Quran memorization: what you know, what you are learning and what
comes next. In Turkish the app is called **Ezber Yoldaşı**.

**Live app:** <https://hifz-companion-theta.vercel.app>

| Today | Study | Game (dark) |
| --- | --- | --- |
| ![Today screen](docs/today.png) | ![Study screen](docs/study.png) | ![Game screen](docs/game-dark.png) |

## Features

- **Three lists:** Memorized, Learning and To memorize. Add a whole surah, a single ayah or any range.
  Shortcuts cover common picks such as the short prayer surahs and Ayat al-Kursi.
- **Ayah-by-ayah progress:** tap an ayah's number once you know it. When the last one is marked, the
  entry moves to Memorized. Long surahs offer a jump to where you left off, and marking many ayahs at
  once can be undone.
- **Listening:** play one ayah or the whole range, repeat each ayah 1, 3, 5 or 10 times, slow it down
  and choose between three reciters. Pause, resume and skip in the app, on the
  lock screen or from the notification.
- **Gradual hiding:** hide some, half or all of the words, and tap a word's place to reveal it.
- **Spaced review:** memorized entries come back for review. Recite, reveal the text to check, then grade
  yourself; a mistaken grade can be undone. *Easy* doubles the wait (up to 60 days),
  *Hard* halves it and *Forgot* brings the entry back tomorrow.
- **Weak ayahs:** misses in the game and ayahs flagged in a review gather on one page, with a game round
  of their own. Right answers clear them.
- **Motivation:** a daily goal, a streak, milestones, badges and a 114-tile mosaic that fills with
  colour as surahs are memorized. Tap a tile to see the surah's name and progress.
- **Complete the ayah:** rounds of 10 multiple-choice questions: the missing word, the ending, or the
  next ayah. A wrong answer on a memorized entry brings its review forward to today.
- **Backup:** save the lists and progress to a file and restore them on any device.
- **Ayah and hadith of the day:** a new one every day, in Arabic with the Turkish or English translation
  of the chosen language. They are part of the app, so they need no connection of their own.
- **Turkish and English** interface, **light and dark** themes. Ayahs are shown in Arabic only.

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

`dist/` is a static site. Vercel builds and publishes it on every push to `main`. Open the live app on a
phone and use "Add to Home Screen" to launch it like an app.

## Where your data lives

Lists and progress are stored only in the browser (`localStorage`) of the device you use. There is no
account or sync, so clearing the browser's site data erases them. Make a backup from **My lists →
Backup** now and then. On iPhone, add the app to
the Home Screen: Safari can clear the data of sites left unused for a while.

There is no offline mode yet either; opening the app needs a connection.

## Project structure

```
src/
  data/      Quran text, surah names and their sources
  lib/       Logic without UI: lists, reviews, progress, quiz, translations (with tests)
  pages/     One file per screen
  ui/        Shared components
```

Built with React, TypeScript and Vite.

## Quran text

The Arabic text is the **Tanzil** text in modern (Simple) spelling, included verbatim (CC BY 3.0,
© Tanzil Project, [tanzil.net](https://tanzil.net)). It must not be modified; a test checks its
checksum. This edition has no pause (waqf) marks. See [SOURCES.md](src/data/SOURCES.md) for origin and
verification.

## Ayah and hadith of the day

The ayah translations are from [QuranEnc.com](https://quranenc.com) (Ali Özek and others in Turkish,
Saheeh International in English) and the hadiths from [HadeethEnc.com](https://hadeethenc.com), all
unmodified. Everywhere else the app shows ayahs in Arabic only.

## Recitations

Audio is streamed from the [Islamic Network](https://alquran.cloud) CDN and is not copied into this
project. Its [terms](https://alquran.cloud/terms-and-conditions) allow streaming for personal and
educational use; the copyright stays with the reciters.

## Fonts

[Scheherazade New](https://github.com/silnrsi/font-scheherazade) 4.500, set to place every kasra under
its letter, and
[Figtree](https://github.com/erikdkennedy/figtree), both under the SIL Open Font License.
