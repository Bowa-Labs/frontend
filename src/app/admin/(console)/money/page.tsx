'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useAdmin } from '@/components/admin/AdminProvider';
import { ApiError, getAdminUsage } from '@/lib/apiClient';
import { adminMessage } from '@/lib/adminError';
import { periodLabel, plural, recentPeriods, usd } from '@/lib/adminShops';
import { formatMoney } from '@/lib/format';
import { PLAN_NAME } from '@/lib/labels';
import type { AdminUsageReport } from '@/lib/types';

const money = (minor: number) => formatMoney(minor).replace('GH₵ ', 'GH₵');
const longMonth = (period: string) => new Date(`${period}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function PaidChart({ daily }: { daily: AdminUsageReport['daily'] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(10, ...daily.map((d) => d.orders));
  const top = Math.ceil(max / 30) * 30;
  const W = 800;
  const H = 200;
  const pad = { l: 32, b: 24, t: 8 };
  const bw = (W - pad.l) / Math.max(daily.length, 1);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / top);
  const ticks = [0, top / 3, (2 * top) / 3, top];
  const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const cur = active !== null ? daily[active] : null;
  const tipLeft = active !== null ? ((pad.l + active * bw + bw / 2) / W) * 100 : 0;

  return (
    <div className="ad-chart-wrap" onMouseLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Paid orders per day">
        {ticks.map((t) => (
          <g key={t}>
            <line className="ad-grid" x1={pad.l} x2={W} y1={y(t)} y2={y(t)} />
            <text className="ad-axis" x={pad.l - 6} y={y(t) + 4} textAnchor="end">
              {Math.round(t)}
            </text>
          </g>
        ))}
        <g className="ad-bars">
          {daily.map((d, i) => (
            <g key={d.date}>
              <rect className="ad-hit" x={pad.l + i * bw} width={bw} y={pad.t} height={H - pad.t - pad.b} onMouseEnter={() => setActive(i)} />
              <rect
                className={active === i ? 'ad-bar-on' : active !== null ? 'ad-bar-dim' : undefined}
                x={pad.l + i * bw + bw * 0.2}
                width={bw * 0.6}
                y={y(d.orders)}
                height={Math.max(0, y(0) - y(d.orders))}
                rx={2}
                tabIndex={0}
                aria-label={`${dayLabel(d.date)}: ${d.orders} paid ${d.orders === 1 ? 'order' : 'orders'}`}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
            </g>
          ))}
        </g>
        {daily.map((d, i) =>
          [0, 6, 13, 20, 27].includes(i) ? (
            <text key={d.date} className="ad-axis" x={pad.l + i * bw + bw / 2} y={H - 6} textAnchor="middle">
              {new Date(d.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}
            </text>
          ) : null,
        )}
      </svg>
      {cur && (
        <div className="ad-tip" style={{ left: `${tipLeft}%` }} role="status">
          <b>{cur.orders}</b> paid {cur.orders === 1 ? 'order' : 'orders'}
          <span>{dayLabel(cur.date)}</span>
        </div>
      )}
    </div>
  );
}

export default function MoneyPage() {
  const { token, signOut } = useAdmin();
  const periods = recentPeriods(12);
  const [period, setPeriod] = useState(periods[0]!);
  const [report, setReport] = useState<AdminUsageReport | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    try {
      setReport(await getAdminUsage(token, period));
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return signOut();
      setError(err);
    }
  }, [token, period, signOut]);

  useEffect(() => {
    function run() {
      setReport(null);
      void load();
    }
    run();
  }, [load]);

  function exportCsv() {
    if (!report) return;
    const lines = [['Shop', 'Plan', 'Chats', 'Orders', 'Model cost (USD)', 'Per order (USD)', 'Overage (GHS)'].join(',')];
    for (const r of report.sellers) {
      lines.push([`"${r.shopName.replace(/"/g, '""')}"`, r.plan ? PLAN_NAME[r.plan] : 'Free trial', r.chats, r.orders, r.llmCostUsd.toFixed(2), r.costPerOrderUsd === null ? '' : r.costPerOrderUsd.toFixed(2), r.plan ? (r.overageMinor / 100).toFixed(2) : ''].join(','));
    }
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `bowa-money-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const owing = report?.sellers.filter((r) => r.overageMinor > 0).length ?? 0;

  return (
    <div className="ad-page">
      <header className="ad-head">
        <div>
          <h1 className="ad-title">Money</h1>
          <p className="ad-sub">What shops paid and what the model cost.</p>
        </div>
        <div className="ad-flex" role="group" aria-label="Month">
          <button type="button" className="ad-btn ad-step" aria-label="Previous month" disabled={periods.indexOf(period) >= periods.length - 1} onClick={() => setPeriod(periods[periods.indexOf(period) + 1]!)}>
            ‹
          </button>
          <strong>{longMonth(period)}</strong>
          <button type="button" className="ad-btn ad-step" aria-label="Next month" disabled={periods.indexOf(period) <= 0} onClick={() => setPeriod(periods[periods.indexOf(period) - 1]!)}>
            ›
          </button>
        </div>
      </header>

      {error != null && <Alert variant="danger">{adminMessage(error, 'Could not load this month.')}</Alert>}
      {!report && error == null && <PageSkeleton />}

      {report && (
        <>
          <section className="ad-card ad-stats ad-stats--four" aria-label={periodLabel(period)}>
            <div className="ad-stat">
              <p className="ad-stat-label">Recurring revenue</p>
              <p className="ad-stat-value">{money(report.totals.recurringMinor)}</p>
            </div>
            <div className="ad-stat">
              <p className="ad-stat-label">Overage owed</p>
              <p className="ad-stat-value">{money(report.totals.overageMinor)}</p>
              <p className="ad-stat-note">{owing > 0 ? plural(owing, 'shop') : ''}</p>
            </div>
            <div className="ad-stat">
              <p className="ad-stat-label">Model cost</p>
              <p className="ad-stat-value">{usd(report.totals.llmCostUsd)}</p>
            </div>
            <div className="ad-stat">
              <p className="ad-stat-label">Cost per order</p>
              <p className="ad-stat-value">{report.totals.costPerOrderUsd === null ? '—' : usd(report.totals.costPerOrderUsd, 3)}</p>
            </div>
          </section>

          <h2 className="ad-section-title" style={{ marginBlockStart: 0 }}>
            Paid orders per day
          </h2>
          <section className="ad-card ad-chart">
            <PaidChart daily={report.daily} />
          </section>

          <div className="ad-section-head">
            <h2 className="ad-section-title">By shop</h2>
            <button type="button" className="ad-btn" onClick={exportCsv}>
              Export CSV
            </button>
          </div>
          <section className="ad-card">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>Shop</th>
                  <th>Plan</th>
                  <th className="num">Chats</th>
                  <th className="num">Orders</th>
                  <th className="num">Model cost</th>
                  <th className="num">Per order</th>
                  <th className="num">Overage</th>
                </tr>
              </thead>
              <tbody>
                {report.sellers.map((r) => (
                  <tr key={r.sellerId}>
                    <td>{r.shopName}</td>
                    <td className={r.plan ? undefined : 'ad-muted'}>{r.plan ? PLAN_NAME[r.plan] : 'Free trial'}</td>
                    <td className="num">{r.chats.toLocaleString()}</td>
                    <td className="num">{r.orders.toLocaleString()}</td>
                    <td className="num">{usd(r.llmCostUsd)}</td>
                    <td className="num">{r.costPerOrderUsd === null ? '—' : usd(r.costPerOrderUsd)}</td>
                    <td className="num">{r.plan ? money(r.overageMinor) : 'n/a'}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Total</td>
                  <td />
                  <td className="num">{report.totals.chats.toLocaleString()}</td>
                  <td className="num">{report.totals.orders.toLocaleString()}</td>
                  <td className="num">{usd(report.totals.llmCostUsd)}</td>
                  <td className="num">{report.totals.costPerOrderUsd === null ? '—' : usd(report.totals.costPerOrderUsd, 3)}</td>
                  <td className="num">{money(report.totals.overageMinor)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
