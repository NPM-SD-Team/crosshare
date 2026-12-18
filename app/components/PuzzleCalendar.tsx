import { Trans } from '@lingui/react/macro';
import { useRouter } from 'next/router';
import { ReactNode, useEffect, useState } from 'react';

/*
 * Puzzle calendar widget (display only).
 *
 * For devs wiring up real data: pass `days`, one entry per day that has a
 * puzzle, with the user's solve status for it. Days without an entry are
 * drawn as plain numbers. Until `days` is passed, the widget shows
 * SAMPLE data built around today's date so the design can be reviewed.
 */

export type PuzzleCalendarStatus = 'not-started' | 'in-progress' | 'solved';

export interface PuzzleCalendarDay {
  /** Local calendar date, formatted YYYY-MM-DD */
  date: string;
  title: string;
  status: PuzzleCalendarStatus;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const toCalendarDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** PLACEHOLDER: remove once real data is passed in. */
function sampleDays(today: Date): PuzzleCalendarDay[] {
  const daysAgo = (n: number) =>
    toCalendarDate(
      new Date(today.getFullYear(), today.getMonth(), today.getDate() - n)
    );
  return [
    { date: daysAgo(4), title: 'Sample Puzzle', status: 'not-started' },
    { date: daysAgo(3), title: 'Sample Puzzle', status: 'in-progress' },
    { date: daysAgo(2), title: 'Sample Puzzle', status: 'solved' },
    { date: daysAgo(1), title: 'Sample Puzzle', status: 'solved' },
    { date: daysAgo(0), title: 'In My Reptile Era', status: 'not-started' },
  ];
}

const StatusText = ({ status }: { status: PuzzleCalendarStatus }) => {
  switch (status) {
    case 'solved':
      return <Trans>Solved</Trans>;
    case 'in-progress':
      return <Trans>Unfinished</Trans>;
    default:
      return <Trans>Not started</Trans>;
  }
};

/** Scalloped "sticker" drawn behind solved days */
const SolvedBadge = () => {
  const bumps = 14;
  const outer = 17;
  const inner = 14.5;
  const points: string[] = [];
  for (let i = 0; i < bumps * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / bumps - Math.PI / 2;
    points.push(
      `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`
    );
  }
  return (
    <svg
      className="np_cal__badge"
      viewBox="-19 -19 38 38"
      aria-hidden="true"
      focusable="false"
    >
      <polygon
        points={points.join(' ')}
        fill="var(--np-yellow)"
        stroke="#9a6a1f"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
};

//the arrow that goes left or right
const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path
      d={dir === 'left' ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const PuzzleCalendar = (props: { days?: PuzzleCalendarDay[] }) => {
  const { locale } = useRouter();

  // "Today" depends on the viewer's clock/timezone, so it's only known after
  // mounting in the browser (avoids a server/client mismatch).
  const [today, setToday] = useState<Date | null>(null);
  //what month and year you are currently looking at
  const [view, setView] = useState<{ year: number; month: number } | null>(
    null
  );

  //runs after first vdom is made
  useEffect(() => {
    const now = new Date();
    setToday(now);
    setView({ year: now.getFullYear(), month: now.getMonth() });
  }, []);

  if (!today || !view) {
    return <div className="np_cal np_cal__loading" />;
  }

  const days = props.days ?? sampleDays(today);
  const byDate = new Map(days.map((d) => [d.date, d]));
  const todayKey = toCalendarDate(today);
  const todayEntry = byDate.get(todayKey);

  const first = new Date(view.year, view.month, 1);
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat(locale ?? 'en', {
    month: 'long',
    year: 'numeric',
  }).format(first);
  const weekdayFormat = new Intl.DateTimeFormat(locale ?? 'en', {
    weekday: 'narrow',
  });

  // Jan 4 2026 was a Sunday
  const weekdays = [...Array(7).keys()].map((i) =>
    weekdayFormat.format(new Date(2026, 0, 4 + i))
  );

  const shiftMonth = (delta: number) => {
    const day = new Date(view.year, view.month + delta, 1);
    setView({ year: day.getFullYear(), month: day.getMonth() });
  };

  const cells: ReactNode[] = [];
  for (let i = 0; i < first.getDay(); i++) {
    cells.push(<span key={`blank-${i}`} />);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(view.year, view.month, day);
    const key = toCalendarDate(date);
    const entry = byDate.get(key);
    const isToday = key === todayKey;
    const isFuture = date > today && !isToday;
    cells.push(
      <span
        key={key}
        className="np_cal__day"
        data-status={entry?.status}
        data-today={isToday}
        data-future={isFuture}
        title={entry ? entry.title : undefined}
      >
        {entry?.status === 'solved' ? <SolvedBadge /> : ''}
        <span className="np_cal__num">{day}</span>
      </span>
    );
  }

  return (
    <div className="np_cal">
      <div className="np_cal__header">
        <button
          type="button"
          className="np_cal__nav"
          onClick={() => {
            shiftMonth(-1);
          }}
          aria-label="Previous month"
        >
          <Chevron dir="left" />
        </button>
        <span className="np_cal__month">{monthLabel}</span>
        <button
          type="button"
          className="np_cal__nav"
          onClick={() => {
            shiftMonth(1);
          }}
          aria-label="Next month"
        >
          <Chevron dir="right" />
        </button>
      </div>

      <div className="np_cal__grid">
        {weekdays.map((w, i) => (
          <span key={i} className="np_cal__weekday">
            {w}
          </span>
        ))}
        {cells}
      </div>

      <div className="np_cal__today">
        <div className="np_cal__todayLabel">
          <Trans>Today</Trans>
        </div>
        {todayEntry ? (
          <div>
            {todayEntry.title} ·{' '}
            <b>
              <StatusText status={todayEntry.status} />
            </b>
          </div>
        ) : (
          <div>
            <Trans>No puzzle today</Trans>
          </div>
        )}
      </div>

      <ul className="np_cal__legend">
        <li>
          <span className="np_cal__swatch np_cal__swatchToday" />
          <Trans>Today</Trans>
        </li>
        <li>
          <span className="np_cal__swatch np_cal__swatchNotStarted" />
          <Trans>Not started</Trans>
        </li>
        <li>
          <span className="np_cal__swatch np_cal__swatchInProgress" />
          <Trans>Unfinished</Trans>
        </li>
        <li>
          <span className="np_cal__swatchSolved">
            <SolvedBadge />
          </span>
          <Trans>Solved</Trans>
        </li>
      </ul>
    </div>
  );
};
