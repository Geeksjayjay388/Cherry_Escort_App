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
import { downloadCsv, formatCurrency, formatDate, KES_PER_USD } from '../../utils/format';

const BASELINE_MONTHLY_KES = [
  { label: 'Jul', payoutKes: 125000 },
  { label: 'Aug', payoutKes: 164000 },
  { label: 'Sep', payoutKes: 148000 },
  { label: 'Oct', payoutKes: 192000 },
  { label: 'Nov', payoutKes: 234000 },
  { label: 'Dec', payoutKes: 0 },
];

export function ProviderEarnings() {
  const { firebaseUser, activeProvider, bookings, paymentRequests, currency } = useCherry();
  const [chartRange, setChartRange] = useState<'monthly' | 'weekly'>('monthly');
  const [txFilter, setTxFilter] = useState<'all' | 'completed' | 'pending' | 'cancelled'>('all');

  const uid = firebaseUser?.uid ?? '';

  const myBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          (b.providerOwnerUid === uid || (activeProvider ? b.providerId === activeProvider.id : false)) &&
          b.status !== 'pending' &&
          b.status !== 'rejected'
      ),
    [bookings, uid, activeProvider]
  );

  const myPaymentRequests = useMemo(
    () =>
      paymentRequests.filter(
        (pr) =>
          (pr.providerOwnerUid === uid || (activeProvider ? pr.providerId === activeProvider.id : false)) &&
          (pr.status === 'held_in_escrow' || pr.status === 'released')
      ),
    [paymentRequests, uid, activeProvider]
  );

  const ledgerRows = useMemo(() => {
    const bookingRows = myBookings.map((b) => {
      const ledgerStatus: 'completed' | 'pending' | 'cancelled' =
        b.status === 'completed'
          ? 'completed'
          : b.status === 'cancelled'
          ? 'cancelled'
          : 'pending';
      return {
        id: b.id,
        referenceCode: b.referenceCode,
        clientName: b.clientName,
        serviceTitle: b.serviceTitle,
        date: b.date,
        grossKes: b.subtotalKes,
        feeKes: b.subtotalKes - b.providerPayoutKes,
        netPayoutKes: b.providerPayoutKes,
        status: ledgerStatus,
      };
    });

    const escrowRows = myPaymentRequests
      .filter((pr) => !pr.bookingId)
      .map((pr) => ({
        id: pr.id,
        referenceCode: `ESC-${pr.id.slice(-5).toUpperCase()}`,
        clientName: pr.clientName,
        serviceTitle: `Chat escrow: ${pr.description}`,
        date: pr.createdAt.slice(0, 10),
        grossKes: pr.amountKes,
        feeKes: pr.platformFeeKes,
        netPayoutKes: pr.providerPayoutKes,
        status: (pr.status === 'released' ? 'completed' : 'pending') as 'completed' | 'pending' | 'cancelled',
      }));

    return [...escrowRows, ...bookingRows].sort((a, b) => b.date.localeCompare(a.date));
  }, [myBookings, myPaymentRequests]);

  const filteredTx = useMemo(
    () =>
      txFilter === 'all' ? ledgerRows : ledgerRows.filter((t) => t.status === txFilter),
    [ledgerRows, txFilter]
  );

  const metrics = useMemo(() => {
    const completed = ledgerRows.filter((t) => t.status === 'completed');
    const pending = ledgerRows.filter((t) => t.status === 'pending');
    const heldEscrowKes = myPaymentRequests
      .filter((p) => p.status === 'held_in_escrow')
      .reduce((acc, p) => acc + p.providerPayoutKes, 0);
    const completedKes = completed.reduce((acc, t) => acc + t.netPayoutKes, 0);
    const pendingKes = pending.reduce((acc, t) => acc + t.netPayoutKes, 0);
    const weeklyKes = completed.slice(0, 3).reduce((acc, t) => acc + t.netPayoutKes, 0);
    const dailyKes = completed[0]?.netPayoutKes ?? 0;
    return {
      lifetimeKes: completedKes,
      dailyKes,
      weeklyKes,
      monthlyKes: completedKes,
      pendingKes,
      heldEscrowKes,
      completedCount: completed.length,
    };
  }, [ledgerRows, myPaymentRequests]);

  const toChartVal = (kes: number) =>
    currency === 'USD' ? Math.round(kes / KES_PER_USD) : Math.round(kes);

  const dynamicMonthlySeries = useMemo(() => {
    return BASELINE_MONTHLY_KES.map((row, idx) => ({
      label: row.label,
      payout: toChartVal(idx === BASELINE_MONTHLY_KES.length - 1 ? Math.max(metrics.monthlyKes, 45000) : row.payoutKes),
    }));
  }, [metrics.monthlyKes, currency]);

  const weeklySeries = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totals = [0, 0, 0, 0, 0, 0, 0];
    for (const row of ledgerRows.filter((r) => r.status !== 'cancelled')) {
      const d = new Date(row.date);
      if (!Number.isNaN(d.getTime())) {
        const idx = (d.getDay() + 6) % 7;
        totals[idx] += row.netPayoutKes;
      }
    }
    return days.map((label, i) => ({
      label,
      payout: toChartVal(totals[i]),
    }));
  }, [ledgerRows, currency]);

  const handleExportCsv = () => {
    downloadCsv(
      `cherry-nairobi-earnings-${(activeProvider?.displayName || 'companion').toLowerCase().replace(/\s+/g, '-')}.csv`,
      filteredTx.map((t) => ({
        Reference: t.referenceCode,
        Date: t.date,
        Client: t.clientName,
        Service: t.serviceTitle,
        GrossKES: t.grossKes,
        PlatformFeeKES: t.feeKes,
        NetPayoutKES: t.netPayoutKes,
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
            Payout ledger and revenue overview for {activeProvider?.displayName || 'your profile'} ({currency}).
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

      <div className="bg-[#FCE7EF]/55 border border-[#EFE0E7] rounded-2xl px-4 py-3 flex items-start gap-3 text-xs text-[#43303C]">
        <Info className="w-4 h-4 text-[#D91F55] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#25131F]">Cherry Escrow &amp; KES / USD payouts:</strong> Client chat payments are held safely by Cherry and automatically released here once the service is completed.
        </p>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Released & settled', value: formatCurrency(metrics.lifetimeKes, currency), sub: `${metrics.completedCount} completed` },
          { label: 'Held in Cherry Escrow', value: formatCurrency(metrics.heldEscrowKes, currency), sub: 'Releases after service', accent: true },
          { label: 'Latest settled', value: formatCurrency(metrics.dailyKes, currency), sub: 'Most recent payout' },
          { label: 'Active pipeline', value: formatCurrency(metrics.pendingKes, currency), sub: 'Confirmed / active' },
          { label: 'Display currency', value: currency, sub: currency === 'KES' ? 'Kenyan Shillings' : 'US Dollars' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#EFE0E7] rounded-2xl p-5">
            <p className="text-xs text-[#6B5362]">{kpi.label}</p>
            <p
              className={`font-mono text-xl sm:text-2xl font-semibold tabular-nums mt-2 ${
                kpi.accent ? 'text-[#D91F55]' : 'text-[#25131F]'
              }`}
            >
              {kpi.value}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Recharts Earnings Chart */}
      <section className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Payout trend ({currency})
            </h2>
            <p className="text-xs text-[#6B5362]">Net companion payouts shown in {currency}</p>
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
              By Weekday
            </button>
          </div>
        </div>

        <div className="h-[260px] w-full">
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
                <XAxis dataKey="label" tick={{ fill: '#6B5362', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#6B5362', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    currency === 'USD' ? `$${v}` : `${Math.round(Number(v) / 1000)}k`
                  }
                />
                <Tooltip
                  formatter={(value) => [
                    currency === 'USD' ? `$${Number(value).toLocaleString()}` : `KSh ${Number(value).toLocaleString()}`,
                    'Net payout',
                  ]}
                  contentStyle={{ borderRadius: 12, border: '1px solid #EFE0E7', fontSize: 12, color: '#25131F' }}
                />
                <Area type="monotone" dataKey="payout" stroke="#F42E85" strokeWidth={2.5} fill="url(#cherryPayoutFill)" />
              </AreaChart>
            ) : (
              <BarChart data={weeklySeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE0E7" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#6B5362', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#6B5362', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    currency === 'USD' ? `$${v}` : `${Math.round(Number(v) / 1000)}k`
                  }
                />
                <Tooltip
                  formatter={(value) => [
                    currency === 'USD' ? `$${Number(value).toLocaleString()}` : `KSh ${Number(value).toLocaleString()}`,
                    'Net payout',
                  ]}
                  contentStyle={{ borderRadius: 12, border: '1px solid #EFE0E7', fontSize: 12, color: '#25131F' }}
                />
                <Bar dataKey="payout" fill="#F42E85" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Ledger */}
      <section className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EFE0E7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-[#25131F]">
            Booking payout ledger ({filteredTx.length})
          </h2>
          <div className="flex items-center gap-1 p-1 bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl overflow-x-auto no-scrollbar">
            {(['all', 'completed', 'pending', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTxFilter(st)}
                className={`h-8 px-3 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  txFilter === st ? 'bg-[#25131F] text-white' : 'text-[#6B5362] hover:text-[#25131F]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#6B5362]">
            No payout entries match this filter yet.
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
                      {formatCurrency(tx.grossKes, currency)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-[#6B5362] tabular-nums whitespace-nowrap">
                      −{formatCurrency(tx.feeKes, currency)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sm font-semibold text-[#25131F] tabular-nums whitespace-nowrap">
                      {formatCurrency(tx.netPayoutKes, currency)}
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
