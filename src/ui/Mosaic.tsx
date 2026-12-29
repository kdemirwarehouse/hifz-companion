import { useRef, useState, type KeyboardEvent } from 'react';
import { useApp } from '../app-context.tsx';
import { surahName } from '../lib/i18n.ts';
import { SURAHS } from '../lib/quran.ts';
import { Bar, Icon } from './parts.tsx';

const COLUMNS = 10;
const MOVES: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -COLUMNS,
  ArrowDown: COLUMNS,
};

/** One tile per surah. Tapping a tile shows its name and progress below the tiles. */
export function Mosaic({ perSurah }: { perSurah: number[] }) {
  const { state, t } = useApp();
  const [selected, setSelected] = useState<number | null>(null);
  const [focused, setFocused] = useState(1);
  const tiles = useRef<HTMLUListElement>(null);
  const surah = selected ? SURAHS[selected - 1]! : null;
  const item = surah && state.items.find((i) => i.surah === surah.id);

  // One stop for the Tab key instead of 114; the arrows move between tiles.
  const onKeyDown = (e: KeyboardEvent) => {
    const to = focused + (MOVES[e.key] ?? 0);
    if (!(e.key in MOVES) || to < 1 || to > SURAHS.length) return;
    e.preventDefault();
    setFocused(to);
    tiles.current?.querySelectorAll('button')[to - 1]?.focus();
  };

  return (
    <>
      <ul className="mosaic" ref={tiles} onKeyDown={onKeyDown}>
        {SURAHS.map((s, i) => {
          const share = perSurah[i]! / s.ayahs;
          return (
            <li key={s.id}>
              <button
                aria-label={`${s.id}. ${surahName(s, state.lang)}: ${t.ofAyahs(perSurah[i]!, s.ayahs)}`}
                aria-pressed={selected === s.id}
                tabIndex={focused === s.id ? 0 : -1}
                className={share === 1 ? 'done' : undefined}
                // A started surah shows at least a sliver, even one ayah of Al-Baqarah.
                style={{ '--fill': `${share && Math.max(14, share * 100)}%` } as React.CSSProperties}
                onClick={() => {
                  setFocused(s.id);
                  setSelected(selected === s.id ? null : s.id);
                }}
              >
                {s.id}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="tile-info" role="status">
        {surah ? (
          <>
            <div className="grow">
              <strong>
                {surah.id}. {surahName(surah, state.lang)}
              </strong>
              <Bar
                value={perSurah[surah.id - 1]!}
                max={surah.ayahs}
                label={surahName(surah, state.lang)}
              />
              <small>{t.ofAyahs(perSurah[surah.id - 1]!, surah.ayahs)}</small>
            </div>
            <a className="btn small quiet" href={item ? `#/item/${item.id}` : '#/add'}>
              {item ? t.open : t.add} <Icon name="next" />
            </a>
          </>
        ) : (
          <p className="hint">{t.mosaicHelp}</p>
        )}
      </div>
    </>
  );
}
