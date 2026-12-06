import React, { useState } from 'react';
import { ConfigProvider, DatePicker, Empty, Grid, Spin, Table } from 'antd';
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


const INK = '#111827';
const MUTED = '#6b7280';
const LINE = '#e5e7eb';
const TRACK = '#eef0f4';
const HEAD_BG = '#f8fafc';

const BLUE = '#2563eb'; // primary / sales / income
const GREEN = '#16a34a'; // profit / paid / collected
const RED = '#dc2626'; // loss / due / unpaid
const AMBER = '#f59e0b'; // partial / cost
const ORANGE = '#f97316'; // expenses / outgoing
const VIOLET = '#7c3aed'; // stock / suppliers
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

const EXPENSE_LABELS: Record<string, string> = {
  SALARY_AND_WAGES: 'বেতন ও মজুরি',
  FACTORY_RENT: 'ফ্যাক্টরি ভাড়া',
  OFFICE_RENT: 'অফিস ভাড়া',
  UTILITIES: 'ইউটিলিটি',
  MAINTENANCE_AND_REPAIR: 'রক্ষণাবেক্ষণ',
  TRANSPORTATION: 'পরিবহন',
  OFFICE_SUPPLIES: 'অফিস সামগ্রী',
  MARKETING_AND_SALES: 'মার্কেটিং',
  TAXES_AND_FEES: 'ট্যাক্স ও ফি',
  MISCELLANEOUS: 'বিবিধ',
  Others: 'অন্যান্য',
};

const STATUS: Record<string, { color: string; text: string }> = {
  PAID: { color: GREEN, text: 'পেইড' },
  REMAINING: { color: AMBER, text: 'বাকি' },
  UNPAID: { color: RED, text: 'আনপেইড' },
};

const customerName = (n?: string) => (!n || n === 'xxxxx' ? 'নামহীন' : n);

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
      background: '#fff', border: `1px solid ${LINE}`, borderRadius: 10, padding: pad, minWidth: 0,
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
            background: '#fff', border: `1px solid ${LINE}`, borderRadius: 10, minWidth: 0,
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
  if (!rows.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="ডেটা নেই" />;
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
        <Spin size="large" tip="ড্যাশবোর্ড লোড হচ্ছে..." />
      </div>
    );
  }

  const d = data?.data;

  const theme = {
    token: {
      fontSize: 13,
      colorPrimary: BLUE,
      colorText: INK,
      borderRadius: 6,
      controlHeight: phone ? 36 : 32,
    },
    components: {
      Table: {
        cellPaddingBlockSM: 6,
        cellPaddingInlineSM: 8,
        headerBg: HEAD_BG,
        headerColor: MUTED,
        headerSplitColor: 'transparent',
        borderColor: TRACK,
        fontSize: 12.5,
      },
    },
  };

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
        { label: 'আজ', value: [dayjs(), dayjs()] },
        { label: 'গত ৭ দিন', value: [dayjs().subtract(6, 'day'), dayjs()] },
        { label: 'এই মাস', value: [dayjs().startOf('month'), dayjs()] },
        {
          label: 'গত মাস',
          value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')],
        },
      ]}
    />
  );

  if (!d) {
    return (
      <ConfigProvider theme={theme}>
        <div style={{ padding: phone ? '12px 12px' : '16px 20px', minHeight: '100vh' }}>
          {pickerCss}
          <div style={{ marginBottom: 16 }}>{picker}</div>
          <Empty description="কোনো ডেটা পাওয়া যায়নি" style={{ marginTop: 60 }} />
        </div>
      </ConfigProvider>
    );
  }

  const { kpis, cashFlow, incomeVsExpenses, topExpenses, topCustomers, topSuppliers, topProducts, recentInvoices } = d;

  /* ---------- Calculations ---------- */
  const isProfit = kpis.netProfit > 0;
  const isLoss = kpis.netProfit < 0;
  const statusColor = isProfit ? GREEN : isLoss ? RED : NEUTRAL;
  const statusLabel = isProfit ? 'লাভে আছেন' : isLoss ? 'লোকসানে আছেন' : 'লাভ-লোকসান সমান';
  const signColor = (v: number) => (v > 0 ? GREEN : v < 0 ? RED : NEUTRAL);
  const growth: number | null = kpis.revenueGrowth ?? null;
  const cashTotal = cashFlow.incoming + cashFlow.outgoing;
  const inPct = cashTotal ? Math.round((cashFlow.incoming / cashTotal) * 100) : 0;
  const outPct = cashTotal ? 100 - inPct : 0;

  const expenseShare = (topExpenses ?? []).map((e: any) => ({
    name: EXPENSE_LABELS[e.category] ?? e.category,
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
    { title: 'মোট বিক্রি', value: fmt(kpis.totalSales), icon: <DollarOutlined />, color: BLUE, footer: `${kpis.totalInvoices} টি ইনভয়েস` },
    {
      title: 'নেট প্রফিট', value: fmt(kpis.netProfit), icon: isLoss ? <ArrowDownOutlined /> : <ArrowUpOutlined />,
      color: statusColor, negative: kpis.netProfit < 0, footer: statusLabel,
    },
    {
      title: 'গ্রস প্রফিট', value: fmt(kpis.grossProfit), icon: <RiseOutlined />, color: signColor(kpis.grossProfit),
      negative: kpis.grossProfit < 0, footer: 'বিক্রি − কেনা খরচ',
    },
    { title: 'আদায় হয়েছে', value: fmt(kpis.collected), icon: <WalletOutlined />, color: GREEN, footer: `বাকি: ${fmt(kpis.due)}` },
    { title: 'মোট খরচ', value: fmt(kpis.totalExpenses), icon: <FundOutlined />, color: ORANGE, footer: 'নির্বাচিত সময়ে' },
    { title: 'কেনা খরচ (COGS)', value: fmt(kpis.cogs), icon: <ShoppingCartOutlined />, color: AMBER, footer: 'বিক্রিত পণ্যের কেনা দাম' },
    {
      title: 'গ্রস মার্জিন', value: `${kpis.grossMargin ?? 0}%`, icon: <PercentageOutlined />,
      color: signColor(kpis.grossProfit), negative: kpis.grossProfit < 0, footer: 'বিক্রির তুলনায়',
    },
    {
      title: 'প্রফিট মার্জিন', value: `${kpis.profitMargin ?? 0}%`, icon: <PercentageOutlined />,
      color: signColor(kpis.netProfit), negative: kpis.netProfit < 0, footer: 'বিক্রির তুলনায়',
    },
    {
      title: 'রেভিনিউ গ্রোথ', value: growth === null ? '—' : `${growth > 0 ? '+' : ''}${growth}%`,
      icon: growth !== null && growth < 0 ? <ArrowDownOutlined /> : <RiseOutlined />,
      color: growth !== null && growth < 0 ? RED : BLUE, negative: growth !== null && growth < 0,
      footer: growth === null ? 'তুলনার ডেটা নেই' : 'আগের পিরিয়ডের তুলনায়',
    },
    { title: 'মোট পাওনা', value: fmt(kpis.totalReceivables), icon: <BankOutlined />, color: BLUE, footer: 'সর্বকালের' },
    { title: 'মোট দেনা', value: fmt(kpis.totalPayables), icon: <FileTextOutlined />, color: RED, footer: 'সর্বকালের' },
    { title: 'স্টকের মূল্য', value: fmt(kpis.stockValue), icon: <InboxOutlined />, color: VIOLET, footer: 'কেনা দামে বর্তমান স্টক' },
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
          <span style={{ fontSize: phone ? 18 : 20, fontWeight: 700, color: INK, lineHeight: 1.3 }}>ড্যাশবোর্ড</span>
          <span style={{ fontSize: 12.5, color: MUTED }}>
            {d.period.startDate} থেকে {d.period.endDate}
          </span>
        </div>
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, flexWrap: 'wrap' }}>
          <Pill color={statusColor}>
            <Dot color={statusColor} size={7} />
            {statusLabel}
          </Pill>
          <span style={{ color: MUTED }}>
            নেট {isLoss ? 'ক্ষতি' : 'লাভ'} <b style={{ color: INK }}>{fmt(Math.abs(kpis.netProfit))}</b>
            {' · '}মার্জিন <b style={{ color: INK }}>{kpis.profitMargin ?? 0}%</b>
          </span>
        </div>
      </div>
      <div style={{ flexShrink: 0 }}>{picker}</div>
    </div>
  );

  /* ---------- Left side: charts ---------- */
  const trendCard = (
    <Card>
      <SectionHead title="আয় বনাম খরচ" sub="শেষ ৬ মাস" color={BLUE} />
      <ResponsiveContainer width="100%" height={phone ? 200 : 190}>
        <BarChart data={incomeVsExpenses} barGap={3} margin={{ left: phone ? -18 : -14, right: 4, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={LINE} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: MUTED }} />
          <YAxis tickLine={false} axisLine={false} tickFormatter={compact} tick={{ fontSize: 11.5, fill: MUTED }} />
          <Tooltip formatter={(v: any) => fmt(Number(v))} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="income" name="আয়" fill={BLUE} radius={[3, 3, 0, 0]} maxBarSize={22} />
          <Bar dataKey="expenses" name="খরচ" fill={ORANGE} radius={[3, 3, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );

  const donutCard = (
    <Card>
      <SectionHead title="খরচের ভাগ" sub={`মোট খরচ ${fmt(expenseTotal)}`} color={ORANGE} />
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
              <span style={{ color: MUTED, fontSize: 11 }}>মোট</span>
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
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="এই সময়ে কোনো খরচ নেই" />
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
      <SectionHead title="ক্যাশ ফ্লো" sub="নির্বাচিত সময়ে" color={TEAL} />
      <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', background: TRACK, marginBottom: 8 }}>
        <div style={{ width: `${inPct}%`, background: BLUE }} />
        <div style={{ width: `${outPct}%`, background: ORANGE }} />
      </div>
      {cashRow(`ইনকামিং (${inPct}%)`, fmt(cashFlow.incoming), BLUE)}
      {cashRow(`আউটগোয়িং (${outPct}%)`, fmt(cashFlow.outgoing), ORANGE)}
      <div
        style={{
          marginTop: 8, padding: '8px 12px', borderRadius: 8, display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', background: cashFlow.net >= 0 ? `${GREEN}12` : `${RED}10`,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600 }}>নেট ক্যাশ</span>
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
  const emptyTbl = <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="ডেটা নেই" />;

  const customersContent = phone ? (
    <MobileList
      rows={customers.map((r, i) => ({
        key: `${r.name}-${i}`,
        title: customerName(r.name),
        right: fmt(r.sales),
        meta: [
          { label: 'ইনভয়েস', value: r.invoices },
          { label: 'বাকি', value: <span style={{ color: r.due > 0 ? RED : INK, fontWeight: 600 }}>{fmt(r.due)}</span> },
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
        { title: 'কাস্টমার', dataIndex: 'name', ellipsis: true, render: (v: string) => <b>{customerName(v)}</b> },
        { title: 'ইনভয়েস', dataIndex: 'invoices', align: 'center', width: 70 },
        { title: 'বিক্রি', dataIndex: 'sales', align: 'right', render: (v: number) => <span style={num}>{fmt(v)}</span> },
        {
          title: 'বাকি', dataIndex: 'due', align: 'right',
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
        { title: 'সাপ্লায়ার', dataIndex: 'name', ellipsis: true, render: (v: string) => <b>{v}</b> },
        { title: 'মোট কেনা', dataIndex: 'purchase', align: 'right', render: (v: number) => <span style={num}>{fmt(v)}</span> },
      ]}
    />
  );

  const productsContent = phone ? (
    <MobileList
      rows={products.map((r, i) => ({
        key: `${r.name}-${i}`,
        title: r.name || '—',
        right: `${r.sold} পিস`,
        meta: [{ label: 'কেনা দাম', value: fmt(r.price) }],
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
        { title: 'পণ্য', dataIndex: 'name', ellipsis: true, render: (v: string) => <b>{v || '—'}</b> },
        { title: 'বিক্রি (পিস)', dataIndex: 'sold', align: 'center', width: 90 },
        { title: 'কেনা দাম', dataIndex: 'price', align: 'right', render: (v: number) => <span style={num}>{fmt(v)}</span> },
      ]}
    />
  );

  const statusPill = (s: string) => (
    <Pill color={STATUS[s]?.color ?? NEUTRAL}>{STATUS[s]?.text ?? s}</Pill>
  );

  const invoicesContent = phone ? (
    <MobileList
      ranked={false}
      rows={invoices.map((r) => ({
        key: String(r.id),
        title: customerName(r.customerName),
        right: fmt(r.amount),
        meta: [
          { label: 'তারিখ', value: r.date },
          { label: 'অবস্থা', value: statusPill(r.status) },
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
      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="কোনো ইনভয়েস নেই" /> }}
      columns={[
        { title: 'তারিখ', dataIndex: 'date', width: 92 },
        { title: 'কাস্টমার', dataIndex: 'customerName', ellipsis: true, render: (v: string) => customerName(v) },
        { title: 'অবস্থা', dataIndex: 'status', width: 84, render: (s: string) => statusPill(s) },
        { title: 'টাকা', dataIndex: 'amount', align: 'right', render: (v: number) => <b style={num}>{fmt(v)}</b> },
      ]}
    />
  );

  const sections = [
    { key: 'customers', title: 'টপ ৫ কাস্টমার', color: BLUE, count: customers.length, node: customersContent },
    { key: 'suppliers', title: 'টপ ৫ সাপ্লায়ার (কেনা অনুযায়ী)', color: VIOLET, count: suppliers.length, node: suppliersContent },
    { key: 'products', title: 'সবচেয়ে বেশি বিক্রিত পণ্য', color: GREEN, count: products.length, node: productsContent },
    { key: 'invoices', title: 'সাম্প্রতিক ইনভয়েস', color: SLATE, count: invoices.length, node: invoicesContent },
  ];

  // 2 x 2 on wide screens, single column otherwise
  const gridCols = lay.wide && !lay.stack ? 2 : 1;
  const rightGrid = (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`, gap: GAP, alignContent: 'start' }}>
      {sections.map((s) => (
        <Card key={s.key}>
          <SectionHead title={s.title} sub={`${s.count} টি এন্ট্রি`} color={s.color} />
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
    <ConfigProvider theme={theme}>
      <Spin spinning={isFetching}>
        {pickerCss}
        <div
          style={{
            padding: phone ? '10px 0 20px' : '16px 20px 20px', overflowX: 'hidden', color: INK, fontSize: 13,
            display: 'flex', flexDirection: 'column', gap: phone ? 10 : GAP,
          }}
        >
          {header}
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
    </ConfigProvider>
  );
};

export default Dashboard;