'use client';

import { useState } from 'react';
import s from '@/components/fourklive/fourklive.module.css';
import type { UsageDay } from '@/lib/fourklive/api';
import { fmtDay, fmtDuration, type Strings } from '@/lib/fourklive/i18n';
import { isActive, usageCalendar, usageTotals } from '@/lib/fourklive/usage';

const FIRST_ROWS = 14;

/**
 * A TV's last 90 days for the admin: totals, one bar per day (time open, the watched part
 * in gold) and the list of days it was used. Built by the Worker from the calls the TV
 * already makes; no titles, no session times.
 */
export default function UsageHistory({ t, days, reportsWatching, now }: {
  t: Strings;
  days: UsageDay[];
  /** The TV sends health reports (app 1.3.1+), so watching time is measured. */
  reportsWatching: boolean;
  now: number;
}) {
  const A = t.admin;
  const [showAll, setShowAll] = useState(false);
  // Opened, but closed again before any time was accounted: "< 1 min", not "—".
  const openTime = (secs: number, opens: number) => (secs > 0 ? fmtDuration(t, secs) : opens > 0 ? A.lessThanMin : '—');

  if (!days.some(isActive)) return <p className={s.empty}>{A.usageNone}</p>;

  const cal = usageCalendar(days, now);
  const totals = usageTotals(cal.flatMap((c) => (c.day ? [c.day] : [])));
  const max = Math.max(1, ...cal.map((c) => c.day?.openS ?? 0));
  const used = cal.filter((c) => c.day && isActive(c.day)).reverse();
  const rows = showAll ? used : used.slice(0, FIRST_ROWS);

  return (
    <>
      <dl className={s.facts}>
        <dt>{A.activeDaysLabel}</dt>
        <dd>{A.activeDays(totals.activeDays)}</dd>
        <dt>{A.opensLabel}</dt>
        <dd>{totals.opens}</dd>
        <dt>{A.openLabel}</dt>
        <dd>{openTime(totals.openS, totals.opens)}</dd>
        {reportsWatching && (
          <>
            <dt>{A.watchLabel}</dt>
            <dd>{fmtDuration(t, totals.watchS)}</dd>
          </>
        )}
      </dl>

      <div className={s.usageChart} role="img" aria-label={A.chartLabel(totals.activeDays)}>
        {cal.map(({ d, day }) => {
          const on = !!day && isActive(day);
          const height = on ? Math.max(day!.openS / max, 0.05) : 0;
          const watched = on && day!.openS > 0 ? Math.min(1, day!.watchS / day!.openS) : 0;
          const tip = on
            ? A.dayTip(fmtDay(t, d), day!.opens, openTime(day!.openS, day!.opens), reportsWatching ? fmtDuration(t, day!.watchS) : null)
            : A.noUseTip(fmtDay(t, d));
          return (
            <div key={d} className={s.usageCol} title={tip}>
              {on && (
                <div className={s.usageBar} style={{ height: `${height * 100}%` }}>
                  <div className={s.usageWatch} style={{ height: `${watched * 100}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className={s.usageAxis}>
        <span>{fmtDay(t, cal[0].d)}</span>
        <span>{A.today}</span>
      </div>
      <div className={s.usageLegend}>
        <span><i className={s.usageKeyOpen} />{A.openLabel}</span>
        {reportsWatching && <span><i className={s.usageKeyWatch} />{A.watchLabel}</span>}
      </div>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>{A.dayLabel}</th>
              <th>{A.opensLabel}</th>
              <th>{A.openLabel}</th>
              {reportsWatching && <th>{A.watchLabel}</th>}
              {reportsWatching && <th>{A.kindsLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ d, day }) => (
              <tr key={d}>
                <td>{fmtDay(t, d)}</td>
                <td>{day!.opens || '—'}</td>
                <td>{openTime(day!.openS, day!.opens)}</td>
                {reportsWatching && <td>{fmtDuration(t, day!.watchS)}</td>}
                {reportsWatching && <td>{day!.kinds.map((k) => A.playKind(k)).join(', ') || '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {used.length > rows.length && (
        <p style={{ marginTop: '0.7rem' }}>
          <button type="button" className={`${s.btn} ${s.btnGhost} ${s.btnSmall}`} onClick={() => setShowAll(true)}>
            {A.showAllDays(used.length)}
          </button>
        </p>
      )}
      <p className={s.hint} style={{ marginTop: '0.7rem' }}>
        {reportsWatching ? A.usageApprox : `${A.usageNoWatch} ${A.usageApprox}`}
      </p>
    </>
  );
}
