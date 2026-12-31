import React, { useState } from 'react';
import { DatePicker, Empty, Grid, Spin, Table } from 'antd';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownOutlined, ArrowUpOutlined, BankOutlined, DollarOutlined, FileTextOutlined, FundOutlined,
  InboxOutlined, PercentageOutlined, RiseOutlined, ShoppingCartOutlined, WalletOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useDashboardQuery } from '../redux/features/supplierApi';
import ErrorPage from '../components/Error/ErrorPage';

const { RangePicker } = DatePicker;


const INK = 'var(--app-text)';
const MUTED = 'var(--app-muted)';
const LINE = 'var(--app-border)';
const TRACK = 'var(--app-surface-muted)';

const BLUE = '#2563eb'; // primary / sales / income
const GREEN = '#16a34a'; // profit / paid / collected
const RED = '#dc2626'; // loss / due / unpaid
const AMBER = '#f59e0b'; // partial / cost
const ORANGE = '#f97316'; // expenses / outgoing
const VIOLET = '#4f46e5'; // stock / suppliers
const TEAL = '#0d9488'; // cash
const SLATE = '#64748b';
const NEUTRAL = '#9ca3af';

const DONUT = [
  '#2563eb', '#f97316', '#16a34a', '#7c3aed', '#f59e0b', '#0ea5e9',
  '#ec4899', '#64748b', '#14b8a6', '#a3a3a3', '#ef4444',
];

// Space between cards
const GAP = 14;
// Phone: outer gutter
const SIDE = 10;

/* ---------- Formatters ---------- */
const fmt = (n?: number | null) => {
  const v = Number(n ?? 0);
  return `${v < 0 ? '-' : ''}৳${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
};
const compact = (n: number) =>
  new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

const STATUS: Record<string, { color: string }> = {
  PAID: { color: GREEN },
  REMAINING: { color: AMBER },
  UNPAID: { color: RED },
};

const customerName = (n?: string, fallback = 'Unnamed') =>
  !n || n === 'xxxxx' ? fallback : n;

type Lay = { phone: boolean; stack: boolean; wide: boolean };

/* ---------- Small building blocks ---------- */

const Dot = ({ color, size = 8 }: { color: string; size?: number }) => (
  <span
    style={{
      width: size, height: size, borderRadius: '50%', background: color, display: 'inline-block', flexShrink: 0,
    }}
  />
);

const Card = ({ children, pad = 14 }: { children: React.ReactNode; pad?: number }) => (
  <div
    style={{
      background: 'var(--app-surface)', border: `1px solid ${LINE}`, borderRadius: 14, padding: pad, minWidth: 0,
      boxShadow: '0 1px 2px rgba(16,24,40,0.04)',
    }}
  >
    {children}
  </div>
);

const SectionHead = ({
  title, sub, color = BLUE,
}: { title: React.ReactNode; sub?: React.ReactNode; color?: string }) => (
  <div style={{ display: 'flex', alignItems: 'stretch', gap: 8, marginBottom: 10 }}>
    <span style={{ width: 3, borderRadius: 2, background: color, flexShrink: 0 }} />
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.35, color: INK }}>{title}</div>
      {sub && <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.35 }}>{sub}</div>}
    </div>
  </div>
);

const Pill = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <span
    style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, padding: '1px 9px', borderRadius: 999,
      background: `${color}14`, color, fontSize: 12, fontWeight: 600, lineHeight: '18px', whiteSpace: 'nowrap',
    }}
  >
    {children}
  </span>
);

type KpiItem = {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: string; // icon chip color
  negative?: boolean; // value shown in red
  footer?: React.ReactNode;
};

const KpiGrid = ({ items, lay }: { items: KpiItem[]; lay: Lay }) => {
  const cols = lay.phone ? 2 : lay.stack ? 3 : 6;
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: lay.phone ? 8 : 10,
        padding: lay.phone ? `0 ${SIDE}px` : 0,
      }}
    >
      {items.map((it) => (
        <div
          key={it.title}
          style={{
            background: 'var(--app-surface)', border: `1px solid ${LINE}`, borderRadius: 14, minWidth: 0,
            padding: lay.phone ? '9px 10px' : '10px 12px', boxShadow: '0 1px 2px rgba(16,24,40,0.04)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.3 }}>{it.title}</div>
            <div
              style={{
                fontSize: lay.phone ? 15 : 17, fontWeight: 700, lineHeight: 1.4, color: it.negative ? RED : INK,
                fontVariantNumeric: 'tabular-nums', wordBreak: 'break-word',
              }}
            >
              {it.value}
            </div>
            <div style={{ fontSize: 11.5, color: MUTED, lineHeight: 1.3, minHeight: 15 }}>{it.footer}</div>
          </div>
          <span
            style={{
              width: 28, height: 28, borderRadius: 8, flexShrink: 0, background: `${it.color}14`, color: it.color,
              fontSize: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            {it.icon}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ---------- Compact list for phones (replaces tables) ---------- */
type MRow = {
  key: string;
  title: React.ReactNode;
  right?: React.ReactNode;
  meta?: { label: string; value: React.ReactNode }[];
};

const MobileList = ({ rows, ranked = true }: { rows: MRow[]; ranked?: boolean }) => {
  const { t } = useTranslation();
  if (!rows.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("No data")} />;
  return (
    <div>
      {rows.map((r, i) => (
        <div
          key={r.key}
          style={{
            display: 'flex', gap: 8, padding: '8px 0',
            borderBottom: i === rows.length - 1 ? 'none' : `1px solid ${TRACK}`,
          }}
        >
          {ranked && <span style={{ width: 16, color: MUTED, fontSize: 12, paddingTop: 1 }}>{i + 1}</span>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
              <span style={{ fontWeight: 600, minWidth: 0, wordBreak: 'break-word' }}>{r.title}</span>
              {r.right && <span style={{ flexShrink: 0, fontWeight: 600 }}>{r.right}</span>}
            </div>
            {r.meta && r.meta.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 14px', marginTop: 3, fontSize: 12 }}>
                {r.meta.map((m) => (
                  <span key={m.label} style={{ color: MUTED }}>
                    {m.label}: <span style={{ color: INK }}>{m.value}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

/* ---------- Page ---------- */
const Dashboard = () => {
  const { t } = useTranslation();
  const screens = Grid.useBreakpoint();
  const phone = !screens.md;
  const lay: Lay = { phone, stack: !screens.lg, wide: !!screens.xl };

  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);

  // No dates selected: the backend returns the current month
  const params = range
    ? { startDate: range[0].format('YYYY-MM-DD'), endDate: range[1].format('YYYY-MM-DD') }
    : {};

  const { data, isLoading, isFetching, error } = useDashboardQuery(params);

  if (error) return <ErrorPage error={error} />;

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Spin size="small" tip={t("Loading dashboard…")} />
      </div>
    );
  }

  const d = data?.data;

  /* Phone: turn the range-picker popup into a full-width bottom sheet */
  const pickerCss = (
    <style>{`
      @media (max-width: 767px) {
        .dash-range-popup { position: fixed !important; left: 0 !important; right: 0 !important; top: auto !important; bottom: 0 !important; width: 100vw !important; max-width: 100vw !important; z-index: 2000; }
        .dash-range-popup .ant-picker-range-wrapper { min-width: 0 !important; width: 100% !important; }
        .dash-range-popup .ant-picker-panel-container { width: 100% !important; max-height: 80vh; overflow-y: auto; border-radius: 16px 16px 0 0; padding-bottom: env(safe-area-inset-bottom, 0px); }
        .dash-range-popup .ant-picker-panel-layout { flex-direction: column !important; }
        .dash-range-popup .ant-picker-presets { max-width: none !important; width: 100% !important; border-bottom: 1px solid ${LINE}; }
        .dash-range-popup .ant-picker-presets ul { display: flex; flex-wrap: wrap; gap: 6px; height: auto !important; padding: 10px 12px !important; }
        .dash-range-popup .ant-picker-presets li { border: 1px solid ${LINE}; border-radius: 999px; padding: 4px 12px !important; margin: 0 !important; width: auto !important; }
        .dash-range-popup .ant-picker-panels { flex-direction: column !important; width: 100% !important; }
        .dash-range-popup .ant-picker-panel { width: 100% !important; }
        .dash-range-popup .ant-picker-date-panel, .dash-range-popup .ant-picker-body { width: 100% !important; }
        .dash-range-popup .ant-picker-content { width: 100% !important; table-layout: fixed; }
      }
    `}</style>
  );

  const picker = (
    <RangePicker
      value={range}
      onChange={(dates) => setRange(dates && dates[0] && dates[1] ? [dates[0], dates[1]] : null)}
      allowClear
      inputReadOnly={phone}
      popupClassName="dash-range-popup"
      style={{ width: phone ? '100%' : 250 }}
      disabledDate={(c) => c.isAfter(dayjs(), 'day')}
      presets={[
        { label: t('Today'), value: [dayjs(), dayjs()] },
        { label: t('Last 7 days'), value: [dayjs().subtract(6, 'day'), dayjs()] },
        { label: t('This month'), value: [dayjs().startOf('month'), dayjs()] },
        {
          label: t('Last month'),
          value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')],
        },
      ]}
    />
  );

  if (!d) {
    return (
      <div style={{ padding: phone ? '12px 12px' : '16px 20px', minHeight: '100vh' }}>
          {pickerCss}
          <div style={{ marginBottom: 16 }}>{picker}</div>
          <Empty description={t("No data available")} style={{ marginTop: 60 }} />
      </div>
    );
  }

  const { kpis, cashFlow, incomeVsExpenses, topExpenses, topCustomers, topSuppliers, topProducts, recentInvoices } = d;

  /* ---------- Calculations ---------- */
  const isProfit = kpis.netProfit > 0;
  const isLoss = kpis.netProfit < 0;
  const statusColor = isProfit ? GREEN : isLoss ? RED : NEUTRAL;
  const statusLabel = isProfit ? t('At a profit') : isLoss ? t('At a loss') : t('Break-even');
  const signColor = (v: number) => (v > 0 ? GREEN : v < 0 ? RED : NEUTRAL);
  const growth: number | null = kpis.revenueGrowth ?? null;
  const cashTotal = cashFlow.incoming + cashFlow.outgoing;
  const inPct = cashTotal ? Math.round((cashFlow.incoming / cashTotal) * 100) : 0;
  const outPct = cashTotal ? 100 - inPct : 0;

  const expenseShare = (topExpenses ?? []).map((e: any) => ({
    name: e.category,
    value: e.amount,
    percent: e.percent,
  }));
  const expenseTotal = expenseShare.reduce((s: number, e: any) => s + e.value, 0);

  const customers: any[] = topCustomers ?? [];
  const suppliers: any[] = topSuppliers ?? [];
  const products: any[] = topProducts ?? [];
  const invoices: any[] = recentInvoices ?? [];

  /* ---------- KPIs (all 12, nothing dropped) ---------- */
  const kpiItems: KpiItem[] = [
    { title: t('Total sales'), value: fmt(kpis.totalSales), icon: <DollarOutlined />, color: BLUE, footer: t('Invoice count: {{count}}', { count: kpis.totalInvoices }) },
    {
      title: t('Net profit'), value: fmt(kpis.netProfit), icon: isLoss ? <ArrowDownOutlined /> : <ArrowUpOutlined />,
      color: statusColor, negative: kpis.netProfit < 0, footer: statusLabel,
    },
    {
      title: t('Gross profit'), value: fmt(kpis.grossProfit), icon: <RiseOutlined />, color: signColor(kpis.grossProfit),
      negative: kpis.grossProfit < 0, footer: t('Sales minus purchase cost'),
    },
    { title: t('Collected'), value: fmt(kpis.collected), icon: <WalletOutlined />, color: GREEN, footer: t('Due: {{amount}}', { amount: fmt(kpis.due) }) },
    { title: t('Total expenses'), value: fmt(kpis.totalExpenses), icon: <FundOutlined />, color: ORANGE, footer: t('Selected period') },
    { title: t('Cost of goods sold'), value: fmt(kpis.cogs), icon: <ShoppingCartOutlined />, color: AMBER, footer: t('Purchase cost of sold products') },
    {
      title: t('Gross margin'), value: `${kpis.grossMargin ?? 0}%`, icon: <PercentageOutlined />,
      color: signColor(kpis.grossProfit), negative: kpis.grossProfit < 0, footer: t('Compared with sales'),
    },
    {
      title: t('Profit margin'), value: `${kpis.profitMargin ?? 0}%`, icon: <PercentageOutlined />,
      color: signColor(kpis.netProfit), negative: kpis.netProfit < 0, footer: t('Compared with sales'),
    },
    {
      title: t('Revenue growth'), value: growth === null ? '—' : `${growth > 0 ? '+' : ''}${growth}%`,
      icon: growth !== null && growth < 0 ? <ArrowDownOutlined /> : <RiseOutlined />,
      color: growth !== null && growth < 0 ? RED : BLUE, negative: growth !== null && growth < 0,
      footer: growth === null ? t('No comparison data') : t('Compared with previous period'),
    },
    { title: t('Total receivables'), value: fmt(kpis.totalReceivables), icon: <BankOutlined />, color: BLUE, footer: t('All time') },
    { title: t('Total payables'), value: fmt(kpis.totalPayables), icon: <FileTextOutlined />, color: RED, footer: t('All time') },
    { title: t('Stock value'), value: fmt(kpis.stockValue), icon: <InboxOutlined />, color: VIOLET, footer: t('Current stock at purchase price') },
  ];

  /* ---------- Header ---------- */
  const header = (
    <div
      style={{
        display: 'flex', justifyContent: 'space-between', alignItems: phone ? 'stretch' : 'center',
        flexDirection: phone ? 'column' : 'row', gap: 10, padding: phone ? `0 ${SIDE}px` : 0,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: phone ? 18 : 20, fontWeight: 700, color: INK, lineHeight: 1.3 }}>{t('Dashboard')}</span>
          <span style={{ fontSize: 12.5, color: MUTED }}>
            {d.period.startDate} {t('to')} {d.period.endDate}
          </span>
        </div>
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, flexWrap: 'wrap' }}>
          <Pill color={statusColor}>
            <Dot color={statusColor} size={7} />
            {statusLabel}
          </Pill>
          <span style={{ color: MUTED }}>
            {t('Total profit')} {isLoss ? t('Loss') : t('Profit')} <b style={{ color: INK }}>{fmt(Math.abs(kpis.netProfit))}</b>
            {' · '}{t('Margin')} <b style={{ color: INK }}>{kpis.profitMargin ?? 0}%</b>
          </span>
        </div>
      </div>
      <div style={{ flexShrink: 0 }}>{picker}</div>
    </div>
  );

  /* ---------- Left side: charts ---------- */
  const trendCard = (
    <Card>
      <SectionHead title={t('Income vs expenses')} sub={t('Last 6 months')} color={BLUE} />
      <ResponsiveContainer width="100%" height={phone ? 200 : 190}>
        <BarChart data={incomeVsExpenses} barGap={3} margin={{ left: phone ? -18 : -14, right: 4, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={LINE} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: MUTED }} />
          <YAxis tickLine={false} axisLine={false} tickFormatter={compact} tick={{ fontSize: 11.5, fill: MUTED }} />
          <Tooltip formatter={(v: any) => fmt(Number(v))} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="income" name={t('Income')} fill={BLUE} radius={[3, 3, 0, 0]} maxBarSize={22} />
          <Bar dataKey="expenses" name={t('Expense')} fill={ORANGE} radius={[3, 3, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );

  const donutCard = (
    <Card>
      <SectionHead title={t('Expense breakdown')} sub={t('Total expenses {{amount}}', { amount: fmt(expenseTotal) })} color={ORANGE} />
      {expenseShare.length ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: phone ? 'wrap' : 'nowrap' }}>
          <div style={{ position: 'relative', width: 128, height: 128, flexShrink: 0 }}>
            <PieChart width={128} height={128}>
              <Pie
                data={expenseShare}
                dataKey="value"
                nameKey="name"
                innerRadius={40}
                outerRadius={62}
                paddingAngle={1}
                stroke="#fff"
                strokeWidth={2}
              >
                {expenseShare.map((e: any, i: number) => (
                  <Cell key={e.name} fill={DONUT[i % DONUT.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v: any) => fmt(Number(v))} />
            </PieChart>
            <div
              style={{
                position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
                justifyContent: 'center', pointerEvents: 'none', lineHeight: 1.25,
              }}
            >
              <span style={{ color: MUTED, fontSize: 11 }}>{t('Total')}</span>
              <span style={{ fontWeight: 700, fontSize: 13.5 }}>৳{compact(expenseTotal)}</span>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 150, display: 'flex', flexDirection: 'column', gap: 5 }}>
            {expenseShare.map((e: any, i: number) => (
              <div key={e.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: DONUT[i % DONUT.length], flexShrink: 0 }} />
                  <span style={{ wordBreak: 'break-word' }}>{e.name}</span>
                </span>
                <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                  <b>{fmt(e.value)}</b> <span style={{ color: MUTED }}>{e.percent}%</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('No expenses in this period')} />
      )}
    </Card>
  );

  const cashRow = (label: React.ReactNode, value: React.ReactNode, color: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, padding: '4px 0' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: MUTED }}>
        <Dot color={color} size={8} />
        {label}
      </span>
      <b style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</b>
    </div>
  );

  const cashCard = (
    <Card>
      <SectionHead title={t('Cash flow')} sub={t('Selected period')} color={TEAL} />
      <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', background: TRACK, marginBottom: 8 }}>
        <div style={{ width: `${inPct}%`, background: BLUE }} />
        <div style={{ width: `${outPct}%`, background: ORANGE }} />
      </div>
      {cashRow(t('Incoming ({{percent}}%)', { percent: inPct }), fmt(cashFlow.incoming), BLUE)}
      {cashRow(t('Outgoing ({{percent}}%)', { percent: outPct }), fmt(cashFlow.outgoing), ORANGE)}
      <div
        style={{
          marginTop: 8, padding: '8px 12px', borderRadius: 8, display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', background: cashFlow.net >= 0 ? `${GREEN}12` : `${RED}10`,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600 }}>{t('Net cash')}</span>
        <span style={{ fontSize: 15, fontWeight: 700, color: cashFlow.net >= 0 ? GREEN : RED }}>
          {fmt(cashFlow.net)}
        </span>
      </div>
    </Card>
  );

  /* ---------- Right side: tables ---------- */
  const tableY = lay.stack ? undefined : 180;
  const rankCol = {
    title: '#', width: 34,
    render: (_: any, __: any, i: number) => <span style={{ color: MUTED }}>{i + 1}</span>,
  };
  const num = { fontVariantNumeric: 'tabular-nums' as const };
  const emptyTbl = <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('No data')} />;

  const customersContent = phone ? (
    <MobileList
      rows={customers.map((r, i) => ({
        key: `${r.name}-${i}`,
        title: customerName(r.name, t('Unnamed')),
        right: fmt(r.sales),
        meta: [
          { label: t('Invoices'), value: r.invoices },
          { label: t('Due'), value: <span style={{ color: r.due > 0 ? RED : INK, fontWeight: 600 }}>{fmt(r.due)}</span> },
        ],
      }))}
    />
  ) : (
    <Table
      size="small"
      pagination={false}
      scroll={{ y: tableY }}
      rowKey={(r: any, i?: number) => `${r.name}-${i}`}
      dataSource={customers}
      locale={{ emptyText: emptyTbl }}
      columns={[
        rankCol,
        { title: t('Customer'), dataIndex: 'name', ellipsis: true, render: (v: string) => <b>{customerName(v, t('Unnamed'))}</b> },
        { title: t('Invoices'), dataIndex: 'invoices', align: 'center', width: 70 },
        { title: t('Sales'), dataIndex: 'sales', align: 'right', render: (v: number) => <span style={num}>{fmt(v)}</span> },
        {
          title: t('Due'), dataIndex: 'due', align: 'right',
          render: (v: number) => (
            <span style={{ ...num, color: v > 0 ? RED : MUTED, fontWeight: v > 0 ? 600 : 400 }}>{fmt(v)}</span>
          ),
        },
      ]}
    />
  );

  const suppliersContent = phone ? (
    <MobileList rows={suppliers.map((r) => ({ key: String(r.supplierId), title: r.name, right: fmt(r.purchase) }))} />
  ) : (
    <Table
      size="small"
      pagination={false}
      scroll={{ y: tableY }}
      rowKey="supplierId"
      dataSource={suppliers}
      locale={{ emptyText: emptyTbl }}
      columns={[
        rankCol,
        { title: t('Supplier'), dataIndex: 'name', ellipsis: true, render: (v: string) => <b>{v}</b> },
        { title: t('Total purchases'), dataIndex: 'purchase', align: 'right', render: (v: number) => <span style={num}>{fmt(v)}</span> },
      ]}
    />
  );

  const productsContent = phone ? (
    <MobileList
      rows={products.map((r, i) => ({
        key: `${r.name}-${i}`,
        title: r.name || '—',
        right: `${r.sold} ${t('Units')}`,
        meta: [{ label: t('Purchase price'), value: fmt(r.price) }],
      }))}
    />
  ) : (
    <Table
      size="small"
      pagination={false}
      scroll={{ y: tableY }}
      rowKey={(r: any, i?: number) => `${r.name}-${i}`}
      dataSource={products}
      locale={{ emptyText: emptyTbl }}
      columns={[
        rankCol,
        { title: t('Products'), dataIndex: 'name', ellipsis: true, render: (v: string) => <b>{v || '—'}</b> },
        { title: `${t('Sales')} (${t('Units')})`, dataIndex: 'sold', align: 'center', width: 90 },
        { title: t('Purchase price'), dataIndex: 'price', align: 'right', render: (v: number) => <span style={num}>{fmt(v)}</span> },
      ]}
    />
  );

  const statusPill = (s: string) => (
    <Pill color={STATUS[s]?.color ?? NEUTRAL}>{s}</Pill>
  );

  const invoicesContent = phone ? (
    <MobileList
      ranked={false}
      rows={invoices.map((r) => ({
        key: String(r.id),
        title: customerName(r.customerName, t('Unnamed')),
        right: fmt(r.amount),
        meta: [
          { label: t('Recent date'), value: r.date },
          { label: t('State'), value: statusPill(r.status) },
        ],
      }))}
    />
  ) : (
    <Table
      size="small"
      pagination={false}
      scroll={{ y: tableY }}
      rowKey="id"
      dataSource={invoices}
      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('No invoices')} /> }}
      columns={[
        { title: t('Recent date'), dataIndex: 'date', width: 92 },
        { title: t('Customer'), dataIndex: 'customerName', ellipsis: true, render: (v: string) => customerName(v, t('Unnamed')) },
        { title: t('State'), dataIndex: 'status', width: 84, render: (s: string) => statusPill(s) },
        { title: t('Amount'), dataIndex: 'amount', align: 'right', render: (v: number) => <b style={num}>{fmt(v)}</b> },
      ]}
    />
  );

  const sections = [
    { key: 'customers', title: t('Top 5 customers'), color: BLUE, count: customers.length, node: customersContent },
    { key: 'suppliers', title: t('Top 5 suppliers by purchase'), color: VIOLET, count: suppliers.length, node: suppliersContent },
    { key: 'products', title: t('Best-selling products'), color: GREEN, count: products.length, node: productsContent },
    { key: 'invoices', title: t('Recent invoices'), color: SLATE, count: invoices.length, node: invoicesContent },
  ];

  // 2 x 2 on wide screens, single column otherwise
  const gridCols = lay.wide && !lay.stack ? 2 : 1;
  const rightGrid = (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`, gap: GAP, alignContent: 'start' }}>
      {sections.map((s) => (
        <Card key={s.key}>
          <SectionHead title={s.title} sub={t('{{count}} entries', { count: s.count })} color={s.color} />
          {s.node}
        </Card>
      ))}
    </div>
  );

  const leftCol = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: GAP, alignContent: 'start' }}>
      {trendCard}
      {donutCard}
      {cashCard}
    </div>
  );

  return (
      <Spin spinning={isFetching}>
        {pickerCss}
        <div
          style={{
            padding: phone ? '10px 0 20px' : '16px 20px 20px', overflowX: 'hidden', color: INK, fontSize: 13,
            display: 'flex', flexDirection: 'column', gap: phone ? 10 : GAP,
          }}
        >
          {header}
          <section aria-labelledby="quick-actions-heading" className="px-[10px] sm:px-0">
            <h2 id="quick-actions-heading" className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t('Quick actions')}
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              {[
                { to: '/m/invoices', title: t('New invoice'), hint: t('Create and track sales'), icon: <FileTextOutlined /> },
                { to: '/m/daily-expenses', title: t('Add expense'), hint: t('Record business spending'), icon: <FundOutlined /> },
                { to: '/m/purchases', title: t('View products'), hint: t('Review current stock'), icon: <InboxOutlined /> },
                { to: '/m/suppliers', title: t('Manage suppliers'), hint: t('View supplier accounts'), icon: <BankOutlined /> },
              ].map((action) => (
                <Link
                  key={action.to}
                  to={action.to}
                  className="flex min-h-14 items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-800 transition hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-brand-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-brand-700 dark:hover:bg-slate-800 sm:min-h-16 sm:p-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200">
                    {action.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-5">{action.title}</span>
                    <span className="mt-1 block text-xs leading-4 text-slate-500 dark:text-slate-400">{action.hint}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
          <KpiGrid items={kpiItems} lay={lay} />

          {/* left: charts | right: tables */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: lay.stack ? 'minmax(0, 1fr)' : 'minmax(0, 5fr) minmax(0, 8fr)',
              gap: phone ? 10 : GAP,
              padding: phone ? `0 ${SIDE}px` : 0,
              alignItems: 'start',
            }}
          >
            {leftCol}
            {rightGrid}
          </div>
        </div>
      </Spin>
  );
};

export default Dashboard;