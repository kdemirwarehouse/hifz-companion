# Data sources

## quran.json
- Tanzil Quran Text (Uthmani), Copyright (C) 2007-2021 Tanzil Project, <https://tanzil.net>
- License: Creative Commons Attribution 3.0. Verbatim copies only: **the text must not be changed.**
- Obtained from `data/tanzil/uthmani.json` in <https://github.com/risan/quran-json>
  (commit `039f8c0c5b11efb2a0b7a8de24a54606ee80794f`,
  sha256 `adaebb377c60eba1bab6ef652959c7a0b4ccb4d0ca42145945c14ecdbeb4b761`).
- Only the JSON container was compacted to `string[surah][ayah]`; every ayah string is verbatim.
- As in the Tanzil source, the basmala is part of the first ayah string of every surah except
  1 and 9. The app separates it at display time (`src/lib/quran.ts`).
- Checked on import: the letters of all 6,236 ayahs match the independent Uthmani text published by
  the Noble Qur'an Encyclopedia (npm `quran-json@3.1.2`). A test locks the file's checksum.

## surahs.json
Surah names and ayah counts, from npm `quran-json@3.1.2`. Two Turkish spellings were corrected.
