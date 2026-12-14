import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { Download, Info } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { formatCurrency, formatDate, KES_PER_USD } from '../utils/format';
import { C, triggerSelectionHaptic } from '../components/CherryUI';

const toDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function ProviderEarningsScreen() {
  const { firebaseUser, activeProvider, bookings, paymentRequests, currency, pushToast } =
    useCherry();
  const [chartRange, setChartRange] = useState<'monthly' | 'weekly'>('monthly');
  const [txFilter, setTxFilter] = useState<'all' | 'completed' | 'pending' | 'cancelled'>('all');

  const uid = firebaseUser?.uid ?? '';

  const myBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          (b.providerOwnerUid === uid ||
            (activeProvider ? b.providerId === activeProvider.id : false)) &&
          b.status !== 'pending' &&
          b.status !== 'rejected'
      ),
    [bookings, uid, activeProvider]
  );

  const myPaymentRequests = useMemo(
    () =>
      paymentRequests.filter(
        (pr) =>
          (pr.providerOwnerUid === uid ||
            (activeProvider ? pr.providerId === activeProvider.id : false)) &&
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
        status: (pr.status === 'released' ? 'completed' : 'pending') as
          | 'completed'
          | 'pending'
          | 'cancelled',
      }));

    return [...escrowRows, ...bookingRows].sort((a, b) => b.date.localeCompare(a.date));
  }, [myBookings, myPaymentRequests]);

  const filteredTx = useMemo(
    () => (txFilter === 'all' ? ledgerRows : ledgerRows.filter((t) => t.status === txFilter)),
    [ledgerRows, txFilter]
  );

  const today = new Date();
  const todayKey = toDateKey(today);
  const monthStartKey = toDateKey(new Date(today.getFullYear(), today.getMonth(), 1));

  const metrics = useMemo(() => {
    const completed = ledgerRows.filter((t) => t.status === 'completed');
    const pending = ledgerRows.filter((t) => t.status === 'pending');
    const heldEscrowKes = myPaymentRequests
      .filter((p) => p.status === 'held_in_escrow')
      .reduce((acc, p) => acc + p.providerPayoutKes, 0);
    const completedKes = completed.reduce((acc, t) => acc + t.netPayoutKes, 0);
    const pendingKes = pending.reduce((acc, t) => acc + t.netPayoutKes, 0);
    const monthlyKes = completed
      .filter((t) => t.date >= monthStartKey && t.date <= todayKey)
      .reduce((acc, t) => acc + t.netPayoutKes, 0);
    return {
      lifetimeKes: completedKes,
      monthlyKes,
      pendingKes,
      heldEscrowKes,
      completedCount: completed.length,
    };
  }, [ledgerRows, myPaymentRequests, monthStartKey, todayKey]);

  const toChartVal = (kes: number) =>
    currency === 'USD' ? Math.round(kes / KES_PER_USD) : Math.round(kes);

  const dynamicMonthlySeries = useMemo(
    () =>
      Array.from({ length: 6 }, (_, index) => {
        const month = new Date(today.getFullYear(), today.getMonth() - (5 - index), 1);
        const year = month.getFullYear();
        const monthIndex = month.getMonth();
        const payoutKes = ledgerRows
          .filter((row) => {
            if (row.status !== 'completed') return false;
            const rowDate = new Date(`${row.date}T00:00:00`);
            return rowDate.getFullYear() === year && rowDate.getMonth() === monthIndex;
          })
          .reduce((sum, row) => sum + row.netPayoutKes, 0);
        return {
          label: month.toLocaleDateString('en', { month: 'short' }),
          payout: toChartVal(payoutKes),
        };
      }),
    [ledgerRows, currency, todayKey]
  );

  const weeklySeries = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() - (6 - index)
        );
        const dateKey = toDateKey(date);
        const payoutKes = ledgerRows
          .filter((row) => row.status === 'completed' && row.date === dateKey)
          .reduce((sum, row) => sum + row.netPayoutKes, 0);
        return {
          label: date.toLocaleDateString('en', { weekday: 'short' }),
          payout: toChartVal(payoutKes),
        };
      }),
    [ledgerRows, currency, todayKey]
  );

  const activeSeries = chartRange === 'monthly' ? dynamicMonthlySeries : weeklySeries;
  const maxVal = Math.max(1, ...activeSeries.map((s) => s.payout));

  const handleExportCsv = async () => {
    const header = 'Reference,Date,Client,Service,GrossKES,PlatformFeeKES,NetPayoutKES,Status';
    const lines = filteredTx.map((t) =>
      [
        t.referenceCode,
        t.date,
        `"${t.clientName.replace(/"/g, '""')}"`,
        `"${t.serviceTitle.replace(/"/g, '""')}"`,
        t.grossKes,
        t.feeKes,
        t.netPayoutKes,
        t.status,
      ].join(',')
    );
    const csv = [header, ...lines].join('\n');
    try {
      await Share.share({
        title: 'Cherry Earnings CSV',
        message: csv,
      });
    } catch {
      pushToast({ title: 'Could not open share sheet', variant: 'error' });
    }
  };

  // Build SVG path for monthly area chart
  const chartWidth = 300;
  const chartHeight = 140;
  const padX = 18;
  const padY = 16;
  const usableW = chartWidth - padX * 2;
  const usableH = chartHeight - padY * 2;

  const linePoints = activeSeries.map((pt, i) => {
    const x = padX + (i / Math.max(1, activeSeries.length - 1)) * usableW;
    const y = padY + usableH - (pt.payout / maxVal) * usableH;
    return { x, y, ...pt };
  });

  const linePath = linePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    linePoints.length > 0
      ? `${linePath} L ${linePoints[linePoints.length - 1].x.toFixed(1)} ${(padY + usableH).toFixed(1)} L ${linePoints[0].x.toFixed(1)} ${(padY + usableH).toFixed(1)} Z`
      : '';

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Earnings</Text>
          <Text style={styles.subtitle}>
            Payout ledger and revenue overview for {activeProvider?.displayName || 'your profile'} (
            {currency}).
          </Text>
        </View>
        <Pressable
          disabled={filteredTx.length === 0}
          onPress={() => void handleExportCsv()}
          style={[styles.csvBtn, filteredTx.length === 0 && { opacity: 0.45 }]}
        >
          <Download size={14} color={C.inkDark} />
          <Text style={styles.csvBtnText}>Download CSV</Text>
        </Pressable>
      </View>

      <View style={styles.escrowNotice}>
        <Info size={16} color={C.roseDark} />
        <Text style={styles.escrowNoticeText}>
          <Text style={{ fontWeight: '700', color: C.inkDark }}>
            Cherry Escrow &amp; KES / USD payouts:{' '}
          </Text>
          Client chat payments are held safely by Cherry and automatically released here once the service is completed.
        </Text>
      </View>

      {/* KPI Grid */}
      <View style={styles.kpiGrid}>
        {[
          {
            label: 'Released & settled',
            value: formatCurrency(metrics.lifetimeKes, currency),
            sub: `${metrics.completedCount} completed`,
            accent: false,
          },
          {
            label: 'Held in Cherry Escrow',
            value: formatCurrency(metrics.heldEscrowKes, currency),
            sub: 'Releases after service',
            accent: true,
          },
          {
            label: 'Settled this month',
            value: formatCurrency(metrics.monthlyKes, currency),
            sub: 'Completed payouts',
            accent: false,
          },
          {
            label: 'Active pipeline',
            value: formatCurrency(metrics.pendingKes, currency),
            sub: 'Confirmed / active',
            accent: false,
          },
        ].map((kpi) => (
          <View key={kpi.label} style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>{kpi.label}</Text>
            <Text style={[styles.kpiVal, kpi.accent && { color: C.roseDark }]}>
              {kpi.value}
            </Text>
            <Text style={styles.kpiSub}>{kpi.sub}</Text>
          </View>
        ))}
      </View>

      {/* Payout Trend SVG Chart */}
      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={styles.cardTitle}>Payout trend ({currency})</Text>
            <Text style={styles.kpiSub}>Net companion payouts shown in {currency}</Text>
          </View>
          <View style={styles.rangeSwitch}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setChartRange('monthly');
              }}
              style={[styles.rangeBtn, chartRange === 'monthly' && styles.rangeBtnActive]}
            >
              <Text style={[styles.rangeText, chartRange === 'monthly' && styles.rangeTextActive]}>
                6 Months
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setChartRange('weekly');
              }}
              style={[styles.rangeBtn, chartRange === 'weekly' && styles.rangeBtnActive]}
            >
              <Text style={[styles.rangeText, chartRange === 'weekly' && styles.rangeTextActive]}>
                By Weekday
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.chartBox}>
          <Svg width="100%" height={180} viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`}>
            <Defs>
              <SvgLinearGradient id="cherryFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#F42E85" stopOpacity="0.3" />
                <Stop offset="1" stopColor="#F42E85" stopOpacity="0.02" />
              </SvgLinearGradient>
            </Defs>
            {[0.25, 0.5, 0.75, 1].map((frac) => {
              const y = padY + usableH * (1 - frac);
              return (
                <Line
                  key={frac}
                  x1={padX}
                  y1={y}
                  x2={chartWidth - padX}
                  y2={y}
                  stroke="#EFE0E7"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
              );
            })}

            {chartRange === 'monthly' ? (
              <>
                {areaPath ? <Path d={areaPath} fill="url(#cherryFill)" /> : null}
                {linePath ? (
                  <Path d={linePath} fill="none" stroke="#F42E85" strokeWidth={2.5} />
                ) : null}
                {linePoints.map((pt) => (
                  <React.Fragment key={pt.label}>
                    <Circle
                      cx={pt.x}
                      cy={pt.y}
                      r={3.5}
                      fill="#F42E85"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                    <SvgText
                      x={pt.x}
                      y={chartHeight + 16}
                      fontSize="10"
                      fill="#6B5362"
                      textAnchor="middle"
                    >
                      {pt.label}
                    </SvgText>
                  </React.Fragment>
                ))}
              </>
            ) : (
              activeSeries.map((pt, i) => {
                const slotW = usableW / activeSeries.length;
                const barW = Math.min(22, slotW * 0.6);
                const x = padX + i * slotW + (slotW - barW) / 2;
                const h = Math.max(4, (pt.payout / maxVal) * usableH);
                const y = padY + usableH - h;
                return (
                  <React.Fragment key={pt.label}>
                    <Rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={5}
                      fill="#F42E85"
                    />
                    <SvgText
                      x={x + barW / 2}
                      y={chartHeight + 16}
                      fontSize="10"
                      fill="#6B5362"
                      textAnchor="middle"
                    >
                      {pt.label}
                    </SvgText>
                  </React.Fragment>
                );
              })
            )}
          </Svg>
        </View>
      </View>

      {/* Payout Ledger */}
      <View style={styles.ledgerCard}>
        <View style={styles.ledgerHeader}>
          <Text style={styles.cardTitle}>Booking payout ledger ({filteredTx.length})</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterPillsRow}
          >
            {(['all', 'completed', 'pending', 'cancelled'] as const).map((st) => {
              const active = txFilter === st;
              return (
                <Pressable
                  key={st}
                  onPress={() => setTxFilter(st)}
                  style={[styles.rangeBtn, active && styles.rangeBtnActive]}
                >
                  <Text
                    style={[
                      styles.rangeText,
                      { textTransform: 'capitalize' },
                      active && styles.rangeTextActive,
                    ]}
                  >
                    {st}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {filteredTx.length === 0 ? (
          <Text style={styles.emptyLedgerText}>No payout entries match this filter yet.</Text>
        ) : (
          <View>
            {filteredTx.map((tx, idx) => (
              <View
                key={tx.id}
                style={[styles.txRow, idx > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.txRef}>{tx.referenceCode}</Text>
                  <Text style={styles.txClient}>{tx.clientName}</Text>
                  <Text style={styles.txService} numberOfLines={1}>
                    {tx.serviceTitle}
                  </Text>
                  <Text style={styles.txDate}>{formatDate(tx.date)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={styles.txNet}>{formatCurrency(tx.netPayoutKes, currency)}</Text>
                  <Text style={styles.txFee}>
                    Gross {formatCurrency(tx.grossKes, currency)} · Fee −
                    {formatCurrency(tx.feeKes, currency)}
                  </Text>
                  <Text
                    style={[
                      styles.txStatus,
                      {
                        color:
                          tx.status === 'completed'
                            ? '#047857'
                            : tx.status === 'pending'
                            ? '#B45309'
                            : '#6B5362',
                      },
                    ]}
                  >
                    {tx.status}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 28, fontWeight: '700', color: C.inkDark },
  subtitle: { fontSize: 12.5, color: '#6B5362', marginTop: 2 },
  csvBtn: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  csvBtnText: { fontSize: 12, fontWeight: '700', color: C.inkDark },
  escrowNotice: {
    backgroundColor: 'rgba(252,231,239,0.6)',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  escrowNoticeText: { flex: 1, fontSize: 12, color: C.ink2, lineHeight: 18 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  kpiCard: {
    width: '48.6%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
  },
  kpiLabel: { fontSize: 11.5, color: '#6B5362' },
  kpiVal: { fontSize: 19, fontWeight: '700', color: C.inkDark, marginTop: 6 },
  kpiSub: { fontSize: 11, color: '#6B5362', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 12,
  },
  chartHeader: { gap: 10 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: C.inkDark },
  rangeSwitch: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF8FB',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  rangeBtn: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBtnActive: { backgroundColor: C.inkDark },
  rangeText: { fontSize: 11.5, fontWeight: '600', color: '#6B5362' },
  rangeTextActive: { color: '#FFFFFF' },
  chartBox: { width: '100%', alignItems: 'center' },
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  ledgerHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10,
  },
  filterPillsRow: {
    backgroundColor: '#FFF8FB',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  emptyLedgerText: { padding: 28, textAlign: 'center', fontSize: 13, color: '#6B5362' },
  txRow: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  txRef: { fontSize: 11, fontWeight: '700', color: '#6B5362' },
  txClient: { fontSize: 14, fontWeight: '700', color: C.inkDark, marginTop: 1 },
  txService: { fontSize: 12, color: '#6B5362', marginTop: 1 },
  txDate: { fontSize: 11, color: '#8A7280', marginTop: 2 },
  txNet: { fontSize: 14.5, fontWeight: '700', color: C.inkDark },
  txFee: { fontSize: 10.5, color: '#6B5362' },
  txStatus: { fontSize: 11.5, fontWeight: '700', textTransform: 'capitalize' },
});
