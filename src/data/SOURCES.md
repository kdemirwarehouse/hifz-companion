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
