import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useApp } from '../app-context.tsx';
import { angleOf, DAY, STEP, turn, type Hand } from '../lib/clock.ts';

/** Lengths on a face that is 200 wide. */
const HANDS = { hour: 44, minute: 63 };
const NUMERALS = 84;

const place = (angle: number, radius: number) => {
  const a = (angle * Math.PI) / 180;
  return { x: 100 + Math.sin(a) * radius, y: 100 - Math.cos(a) * radius };
};

/** How far a point is from a hand. */
function distance(point: { x: number; y: number }, angle: number, length: number) {
  const tip = place(angle, length);
  const [dx, dy] = [(tip.x - 100) / length, (tip.y - 100) / length];
  const along = Math.min(length, Math.max(0, (point.x - 100) * dx + (point.y - 100) * dy));
  return Math.hypot(point.x - 100 - dx * along, point.y - 100 - dy * along);
}

interface Props {
  time: number;
  onChange: (time: number) => void;
  /** The hand was let go. */
  onDone: (time: number) => void;
}

/** A clock whose hands are set by dragging them. */
export function Clock({ time, onChange, onDone }: Props) {
  const { t } = useApp();
  const face = useRef<SVGSVGElement>(null);
  const held = useRef<Hand | null>(null);
  // Several moves can arrive before the next render.
  const latest = useRef(time);
  latest.current = time;
  const afternoon = time >= DAY / 2;

  const pointAt = (e: PointerEvent) => {
    const box = face.current!.getBoundingClientRect();
    const scale = 200 / box.width;
    return { x: (e.clientX - box.left) * scale, y: (e.clientY - box.top) * scale };
  };
  const change = (next: number) => {
    if (next === latest.current) return;
    latest.current = next;
    navigator.vibrate?.(4);
    onChange(next);
  };
  const follow = (e: PointerEvent) => {
    if (!held.current) return;
    const { x, y } = pointAt(e);
    change(turn(latest.current, held.current, (Math.atan2(x - 100, 100 - y) * 180) / Math.PI));
  };
  const release = () => {
    if (!held.current) return;
    held.current = null;
    onDone(latest.current);
  };
  const onKey = (hand: Hand) => (e: KeyboardEvent) => {
    const way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    change((latest.current + way * (hand === 'hour' ? 60 : STEP) + DAY) % DAY);
    onDone(latest.current);
  };

  return (
    <svg
      ref={face}
      className="clock"
      viewBox="0 0 200 200"
      onPointerDown={(e) => {
        const point = pointAt(e);
        const [hour, minute] = (['hour', 'minute'] as const).map((hand) =>
          distance(point, angleOf(latest.current, hand), HANDS[hand]),
        ) as [number, number];
        held.current = hour <= minute ? 'hour' : 'minute';
        e.currentTarget.setPointerCapture(e.pointerId);
        follow(e);
      }}
      onPointerMove={follow}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <circle className="clock-face" cx="100" cy="100" r="98" />
      {Array.from({ length: 12 }, (_, i) => {
        const { x, y } = place(i * 30, NUMERALS);
        return (
          <text key={i} x={x} y={y} aria-hidden="true">
            {i + (afternoon ? 12 : 0)}
          </text>
        );
      })}
      {(['hour', 'minute'] as const).map((hand) => (
        <g
          key={hand}
          className={`hand ${hand}`}
          transform={`rotate(${angleOf(time, hand)} 100 100)`}
          role="slider"
          tabIndex={0}
          aria-label={hand === 'hour' ? t.clockHour : t.clockMinute}
          aria-valuemin={0}
          aria-valuemax={hand === 'hour' ? 23 : 59}
          aria-valuenow={hand === 'hour' ? Math.floor(time / 60) : time % 60}
          onKeyDown={onKey(hand)}
        >
          <line x1="100" y1="100" x2="100" y2={100 - HANDS[hand]} />
          <circle cx="100" cy={100 - HANDS[hand]} r={hand === 'hour' ? 7 : 9} />
        </g>
      ))}
      {/* The app's star holds the hands. */}
      <path className="clock-pin" d="M93 93h14v14h-14zM100 90.1l9.9 9.9-9.9 9.9-9.9-9.9z" />
    </svg>
  );
}
