import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Info } from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { downloadCsv, formatCurrency, formatDate } from '../../utils/format';

const MONTHLY_SERIES = [
  { label: 'Jul', payout: 4120, bookings: 3 },
  { label: 'Aug', payout: 5480, bookings: 4 },
  { label: 'Sep', payout: 4860, bookings: 4 },
  { label: 'Oct', payout: 6240, bookings: 5 },
  { label: 'Nov', payout: 7490, bookings: 6 },
  { label: 'Dec', payout: 5247, bookings: 4 },
];

const WEEKLY_SERIES = [
  { label: 'Mon', payout: 0 },
  { label: 'Tue', payout: 864 },
  { label: 'Wed', payout: 0 },
  { label: 'Thu', payout: 1296 },
  { label: 'Fri', payout: 1872 },
  { label: 'Sat', payout: 1215 },
  { label: 'Sun', payout: 0 },
];

export function ProviderEarnings() {
  const { state, activeProvider } = useCherry();
  const [chartRange, setChartRange] = useState<'monthly' | 'weekly'>('monthly');
  const [txFilter, setTxFilter] = useState<'all' | 'completed' | 'pending' | 'refunded'>('all');

  const myTransactions = useMemo(
    () => state.transactions.filter((t) => t.providerId === activeProvider.id),
    [state.transactions, activeProvider.id]
  );

  const filteredTx = useMemo(
    () =>
      txFilter === 'all'
        ? myTransactions
        : myTransactions.filter((t) => t.status === txFilter),
    [myTransactions, txFilter]
  );

  const metrics = useMemo(() => {
    const completed = myTransactions.filter((t) => t.status === 'completed');
    const pending = myTransactions.filter((t) => t.status === 'pending');
    const completedSum = completed.reduce((acc, t) => acc + t.netPayout, 0);
    const pendingSum = pending.reduce((acc, t) => acc + t.netPayout, 0);
    const lifetimeTotal = completedSum + (activeProvider.id === 'prv_valeria' ? 28190 : 12400);
    const weeklySum = completed.slice(0, 2).reduce((acc, t) => acc + t.netPayout, 0);
    const dailySum = completed[0]?.netPayout ?? 0;
    return {
      lifetimeTotal,
      dailySum,
      weeklySum,
      monthlySum: completedSum,
      pendingSum,
      completedCount: completed.length,
    };
  }, [myTransactions, activeProvider.id]);

  const dynamicMonthlySeries = useMemo(() => {
    const copy = [...MONTHLY_SERIES];
    copy[copy.length - 1] = {
      ...copy[copy.length - 1],
      payout: Math.max(metrics.monthlySum, 1200),
    };
    return copy;
  }, [metrics.monthlySum]);

  const handleExportCsv = () => {
    downloadCsv(
      `cherry-simulated-earnings-${activeProvider.displayName.toLowerCase().replace(/\s+/g, '-')}.csv`,
      filteredTx.map((t) => ({
        Reference: t.referenceCode,
        Date: t.date,
        Client: t.clientName,
        Service: t.serviceTitle,
        GrossUSD_Simulated: t.grossAmount,
        PlatformFeeUSD_Simulated: t.platformFee,
        NetPayoutUSD_Simulated: t.netPayout,
        Status: t.status,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F]">
            Earnings
          </h1>
          <p className="text-sm text-[#6B5362] mt-1">
            Payout ledger and performance trends for {activeProvider.displayName}.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredTx.length === 0}
          className="h-10 px-4 rounded-xl border border-[#EFE0E7] bg-white hover:border-[#F42E85] disabled:opacity-45 text-xs font-semibold text-[#25131F] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV
        </button>
      </div>

      {/* Explicit Prototype Simulated Financials Notice */}
      <div className="bg-[#FCE7EF]/55 border border-[#EFE0E7] rounded-2xl px-4 py-3 flex items-start gap-3 text-xs text-[#43303C]">
        <Info className="w-4 h-4 text-[#D91F55] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#25131F]">Simulated prototype financial data:</strong> All balances, charts, fees (10% provider platform fee), and payouts shown on this page are fictional demonstrations. No real banking, Stripe, or escrow transactions occur.
        </p>
      </div>

      {/* 5-card KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total earnings', value: formatCurrency(metrics.lifetimeTotal), sub: 'All-time simulated' },
          { label: 'Latest day', value: formatCurrency(metrics.dailySum), sub: 'Simulated net' },
          { label: 'Weekly', value: formatCurrency(metrics.weeklySum), sub: 'Last 7 days' },
          { label: 'Monthly', value: formatCurrency(metrics.monthlySum), sub: `${metrics.completedCount} settled` },
          { label: 'Pending payouts', value: formatCurrency(metrics.pendingSum), sub: 'Confirmed bookings', accent: true },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-[#EFE0E7] rounded-2xl p-5"
          >
            <p className="text-xs text-[#6B5362]">{kpi.label}</p>
            <p
              className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${
                kpi.accent ? 'text-[#D91F55]' : 'text-[#25131F]'
              }`}
            >
              {kpi.value}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Recharts Interactive Earnings Chart */}
      <section className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Simulated payout trend
            </h2>
            <p className="text-xs text-[#6B5362]">Net companion payouts in USD (prototype data)</p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartRange('monthly')}
              className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                chartRange === 'monthly'
                  ? 'bg-[#25131F] text-white'
                  : 'text-[#6B5362] hover:text-[#25131F]'
              }`}
            >
              6 Months
            </button>
            <button
              type="button"
              onClick={() => setChartRange('weekly')}
              className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                chartRange === 'weekly'
                  ? 'bg-[#25131F] text-white'
                  : 'text-[#6B5362] hover:text-[#25131F]'
              }`}
            >
              This Week
            </button>
          </div>
        </div>

        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartRange === 'monthly' ? (
              <AreaChart data={dynamicMonthlySeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="cherryPayoutFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F42E85" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#F42E85" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE0E7" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#6B5362', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6B5362', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value)), 'Simulated payout']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #EFE0E7',
                    fontSize: 12,
                    color: '#25131F',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="payout"
                  stroke="#F42E85"
                  strokeWidth={2.5}
                  fill="url(#cherryPayoutFill)"
                />
              </AreaChart>
            ) : (
              <BarChart data={WEEKLY_SERIES} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE0E7" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#6B5362', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6B5362', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value)), 'Simulated payout']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #EFE0E7',
                    fontSize: 12,
                    color: '#25131F',
                  }}
                />
                <Bar dataKey="payout" fill="#F42E85" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Transaction History Ledger */}
      <section className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EFE0E7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-[#25131F]">
            Transaction history ({filteredTx.length})
          </h2>
          <div className="flex items-center gap-1 p-1 bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl overflow-x-auto no-scrollbar">
            {(['all', 'completed', 'pending', 'refunded'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTxFilter(st)}
                className={`h-8 px-3 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  txFilter === st
                    ? 'bg-[#25131F] text-white'
                    : 'text-[#6B5362] hover:text-[#25131F]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#6B5362]">
            No simulated transactions match this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE0E7] text-xs text-[#6B5362] bg-[#FFF8FB]/70">
                  <th className="py-3 px-5 font-medium">Reference</th>
                  <th className="py-3 px-4 font-medium">Client &amp; service</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Gross</th>
                  <th className="py-3 px-4 font-medium text-right">Fee</th>
                  <th className="py-3 px-4 font-medium text-right">Net payout</th>
                  <th className="py-3 px-5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE0E7] text-sm">
                {filteredTx.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FFF8FB] transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs text-[#25131F] tabular-nums whitespace-nowrap">
                      {tx.referenceCode}
                    </td>
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <p className="font-medium text-[#25131F] text-sm">{tx.clientName}</p>
                      <p className="text-xs text-[#6B5362] truncate max-w-[260px]">
                        {tx.serviceTitle}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#6B5362] tabular-nums whitespace-nowrap">
                      {formatDate(tx.date)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-[#6B5362] tabular-nums whitespace-nowrap">
                      {formatCurrency(tx.grossAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-[#6B5362] tabular-nums whitespace-nowrap">
                      −{formatCurrency(tx.platformFee)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sm font-semibold text-[#25131F] tabular-nums whitespace-nowrap">
                      {formatCurrency(tx.netPayout)}
                    </td>
                    <td className="py-3.5 px-5 text-right text-xs font-semibold capitalize whitespace-nowrap">
                      <span
                        className={
                          tx.status === 'completed'
                            ? 'text-emerald-700'
                            : tx.status === 'pending'
                            ? 'text-amber-700'
                            : 'text-[#6B5362]'
                        }
                      >
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
