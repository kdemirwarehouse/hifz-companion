import type { ReactNode } from 'react';
import { ayahText, basmala, type QuranText } from '../lib/quran.ts';
import { rangeAyahs, type Range } from '../lib/state.ts';
import { WithQuran } from './parts.tsx';

interface Props {
  range: Range;
  hidden?: boolean;
  /** The numbered control beside each ayah. */
  mark: (ayah: number) => ReactNode;
}

/** The ayahs of a range, as shown on the study and review screens. */
export function Mushaf(props: Props) {
  return <WithQuran>{(text) => <Page text={text} {...props} />}</WithQuran>;
}

function Page({ text, range, hidden, mark }: Props & { text: QuranText }) {
  const opening = range.from === 1 ? basmala(text, range.surah) : null;
  return (
    <div className={hidden ? 'mushaf veiled' : 'mushaf'} dir="rtl" lang="ar">
      {opening && <p className="basmala">{opening}</p>}
      {rangeAyahs(range).map((n) => (
        <div className="ayah" key={n}>
          {mark(n)}
          <p>{ayahText(text, range.surah, n)}</p>
        </div>
      ))}
    </div>
  );
}
