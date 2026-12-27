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
  entry moves to Memorized. The text can be blurred to test yourself.
- **Spaced review:** memorized entries come back for review. *Easy* doubles the wait (up to 60 days),
  *Hard* halves it and *Forgot* brings the entry back tomorrow.
- **Motivation:** a daily goal, a streak, milestones, badges and a 114-tile mosaic that fills with
  colour as surahs are memorized.
- **Complete the ayah:** rounds of 10 multiple-choice questions: the missing word, the ending, or the
  next ayah. A wrong answer on a memorized entry brings its review forward to today.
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
account, sync or backup yet, so clearing the browser's site data erases them. On iPhone, add the app to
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

The Arabic text is the **Tanzil** Uthmani text, included verbatim (CC BY 3.0,
© Tanzil Project, [tanzil.net](https://tanzil.net)). It must not be modified; a test checks its
checksum. This edition has no pause (waqf) marks. See [SOURCES.md](src/data/SOURCES.md) for origin and
verification.

Fonts: [Amiri Quran](https://github.com/aliftype/amiri) and
[Figtree](https://github.com/erikdkennedy/figtree), both under the SIL Open Font License.
