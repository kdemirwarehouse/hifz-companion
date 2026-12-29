# Data sources

## quran.json
- Tanzil Quran Text (Simple), Copyright (C) 2007-2021 Tanzil Project, <https://tanzil.net>
- License: Creative Commons Attribution 3.0. Verbatim copies only: **the text must not be changed.**
- Obtained from `data/tanzil/simple.json` in <https://github.com/risan/quran-json>
  (commit `039f8c0c5b11efb2a0b7a8de24a54606ee80794f`,
  sha256 `703246a73a0a3d57f721b02e3edad9a2ee6831b79f49ffb9513ddfe99a65b801`).
- Only the JSON container was compacted to `string[surah][ayah]`; every ayah string is verbatim.
- As in the Tanzil source, the basmala is part of the first ayah string of every surah except
  1 and 9. The app separates it at display time (`src/lib/quran.ts`).
- This edition uses modern spelling, with the long alifs written out (مَالِكِ, not مَٰلِكِ).
- Checked on import: the consonants of all 6,236 ayahs were compared with the Tanzil Uthmani text. They
  differ in 81 ayahs, all by spelling convention: 77 write a double lam (الليل, اللاتي), and 2:245, 7:69,
  21:88 and 72:16 spell one word differently (for example يبسط for يبصط). A test locks the file's
  checksum.

## surahs.json
Surah names and ayah counts, from npm `quran-json@3.1.2`. Two Turkish spellings were corrected.

## daily.json
Short ayahs and hadiths for the home page, picked by hand. Every text is copied verbatim: **do not
edit it.** Only the verse and hadith selection and its order are ours.

- Turkish ayah translation: Ali Özek and others, QuranEnc.com `turkish_shahin` v1.0.1
  (<https://quranenc.com/en/browse/turkish_shahin>).
- English ayah translation: Saheeh International (Noor International Center), QuranEnc.com
  `english_saheeh` v1.1.2 (<https://quranenc.com/en/browse/english_saheeh>).
- Ayahs with footnotes in either translation were left out, so no note is lost. The Arabic is the same
  as in quran.json; a test compares them.
- Hadiths in Arabic, Turkish and English: HadeethEnc.com API, fetched 2026-12-29. All are graded
  authentic (صحيح) there. `id` is the hadith's number on the site.
- Terms, read on 2026-12-29: <https://hadeethenc.com/en/api-docs> allows storing the content in apps
  for offline use with credit, unmodified, without unsuitable ads and never behind a paywall.
  QuranEnc.com asks for credit, the version number and unmodified text, and to keep up with new versions.

## Diyanet's daily texts (not stored here)
The Turkish ayah and hadith of the day can come from Diyanet's service at
<https://awqatsalah.diyanet.gov.tr> (`server/diyanet.js`). Read on 2026-12-29: using it takes an account,
given on a signed form. Diyanet states on <https://acikkaynakkuran-dev.diyanet.gov.tr> that it does not
allow bulk copying or republishing of its contents, so **do not add its texts to this repository**
without its written permission.
