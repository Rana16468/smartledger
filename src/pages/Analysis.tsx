import { createContext, useContext, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfigProvider,
  DatePicker,
  Empty,
  Grid,
  Pagination,
  Progress,
  Segmented,
  Skeleton,
  Table,
  Tabs,
  Tag,
  Tooltip as AntTooltip,
  Typography,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DashboardOutlined,
  InboxOutlined,
  PhoneOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  TeamOutlined,
  WalletOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  useGetAutoTargetQuery,
  useGetCashPulseQuery,
  useGetDueRadarQuery,
  useGetInsightsOverviewQuery,
  useGetStockRunwayQuery,
} from "../redux/features/insightsApi";

const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

/* -------------------------------------------------------------------------- */
/*                                    types                                   */
/* -------------------------------------------------------------------------- */

type StockStatus = "OUT_OF_STOCK" | "CRITICAL" | "LOW" | "SLOW" | "HEALTHY";

interface Meta {
  page: number;
  limit: number;
  total: number;
  totalPage: number;
}

interface StockSummary {
  totalBatches: number;
  outOfStock: number;
  critical: number;
  low: number;
  slow: number;
  healthy: number;
  totalStockValue: number;
  slowStockValue: number;
}

interface StockItem {
  id: string;
  productName: string;
  batchDate: string;
  quantity: number;
  sold: number;
  stock: number;
  price: number;
  ageDays: number;
  status: StockStatus;
  stockValue: number;
  dailyRate: number;
  runwayDays: number | null;
  sellThroughPercent: number;
}

interface StockResponse {
  startDate: string | null;
  endDate: string | null;
  summary: StockSummary;
  items: StockItem[];
  meta: Meta;
}

interface DueSummary {
  customerCount: number;
  totalDue: number;
  days0to7: number;
  days8to30: number;
  days30plus: number;
}

interface DueCustomer {
  customerKey: string;
  customerName: string | null;
  phone: string | null;
  whatsappNumber: string | null;
  invoiceCount: number;
  oldestAgeDays: number;
  oldestDate: string;
  totalDue: number;
  days0to7: number;
  days8to30: number;
  days30plus: number;
}

interface DueResponse {
  startDate: string | null;
  endDate: string | null;
  summary: DueSummary;
  customers: DueCustomer[];
  meta: Meta;
}

interface CashCategory {
  category: string;
  amount: number;
}

interface CashPulse {
  startDate: string | null;
  endDate: string | null;
  invoiceCount: number;
  sales: number;
  dueCreated: number;
  cashIn: number;
  expenses: number;
  supplierPayments: number;
  cashOut: number;
  netCash: number;
  expenseByCategory: CashCategory[];
  meta?: Meta;
}

interface AutoTarget {
  startDate: string;
  endDate: string;
  periodStatus: "UPCOMING" | "RUNNING" | "ENDED";
  totalDays: number;
  elapsedDays: number;
  daysLeft: number;
  target: number | null;
  currentPeriodSales: number;
  previousPeriodSales: number;
  dailyAverage: number;
  projectedSales: number;
  remainingToTarget: number | null;
  achievedPercent: number | null;
  onTrack: boolean | null;
  requiredDailySales: number | null;
}

interface Overview {
  stockRunway: { summary: StockSummary };
  dueRadar: { summary: DueSummary };
  cashPulse: CashPulse;
  autoTarget: AutoTarget;
}

/* -------------------------------------------------------------------------- */
/*                                   helpers                                  */
/* -------------------------------------------------------------------------- */

// প্রতি পেজে সবসময় একই সংখ্যক ডাটা (টেবিল ফিক্স)
const STOCK_LIMIT = 10;
const DUE_LIMIT = 10;
const CAT_LIMIT = 5;
// ডেক্সটপ টেবিলের রো ও হেডারের ফিক্সড উচ্চতা (px)
const ROW_LG = 56;
const ROW_SM = 44;
const HEAD_H = 40;
// ফোনে হেডার/ফিল্টার/পেজিনেশনের বাম-ডানে ফাঁকা. 0 দিলে পুরো স্ক্রিন জুড়ে যাবে
const SIDE = 12;

const money = (n?: number | null) =>
  `৳ ${Number(n ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

const compact = (n: number) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);

const fmtDate = (d?: string | null) =>
  d ? dayjs(d).format("DD MMM YYYY") : "—";

const prettify = (v: string) => {
  const t = v.replace(/_/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const CATEGORY_COLORS = [
  "#1677ff",
  "#52c41a",
  "#faad14",
  "#eb2f96",
  "#722ed1",
  "#13c2c2",
  "#fa541c",
  "#a0d911",
  "#2f54eb",
  "#fa8c16",
  "#8c8c8c",
];

/** Turns any RTK Query / network error into a message a shopkeeper can read. */
const getErrorMessage = (error: unknown, translate: (key: string) => string): string => {
  const e = error as {
    status?: number | string;
    data?: { message?: string };
    error?: string;
    message?: string;
  };
  if (e?.data?.message) return e.data.message;
  if (e?.status === "FETCH_ERROR") {
    return translate("Cannot reach the server. Please check your internet connection and try again.");
  }
  if (e?.status === "TIMEOUT_ERROR")
    return translate("The server took too long to answer. Please try again.");
  if (e?.status === 401)
    return translate("Your session has expired. Please log in again.");
  if (e?.status === 403)
    return translate("You do not have permission to see this information.");
  if (e?.status === 404) return translate("This information could not be found.");
  if (typeof e?.status === "number" && e.status >= 500) {
    return translate("Something went wrong on our server. Please try again in a moment.");
  }
  return e?.error ?? e?.message ?? translate("Something went wrong. Please try again.");
};

const getPresets = (): { label: string; value: [Dayjs, Dayjs] }[] => [
  { label: "Today", value: [dayjs(), dayjs()] },
  { label: "Last 7 days", value: [dayjs().subtract(6, "day"), dayjs()] },
  {
    label: "This month",
    value: [dayjs().startOf("month"), dayjs().endOf("month")],
  },
  {
    label: "Last month",
    value: [
      dayjs().subtract(1, "month").startOf("month"),
      dayjs().subtract(1, "month").endOf("month"),
    ],
  },
];

/** Detects the app's dark mode and updates live when the theme is toggled. */
const useIsDark = () => {
  const check = () => {
    const html = document.documentElement;
    const body = document.body;
    return (
      html.classList.contains("dark") ||
      body.classList.contains("dark") ||
      html.getAttribute("data-theme") === "dark" ||
      body.getAttribute("data-theme") === "dark"
    );
  };

  const [isDark, setIsDark] = useState(check);

  useEffect(() => {
    const observer = new MutationObserver(() => setIsDark(check()));
    const opts = { attributes: true, attributeFilter: ["class", "data-theme"] };
    observer.observe(document.documentElement, opts);
    observer.observe(document.body, opts);
    return () => observer.disconnect();
  }, []);

  return isDark;
};

/* -------------------------------------------------------------------------- */
/*                         layout mode (phone / tablet / desktop)             */
/* -------------------------------------------------------------------------- */

// phone: < 768px → কার্ড/লিস্ট, বাম-ডানে কোনো মার্জিন নেই
// stack: < 992px → দুই কলামের সেকশন একটার নিচে আরেকটা
type Lay = { phone: boolean; stack: boolean };
const LayCtx = createContext<Lay>({ phone: false, stack: false });
const useLay = () => useContext(LayCtx);

// ফোনে পুরো প্রস্থের কার্ড: বাম-ডান বর্ডার ও গোল কোণা নেই
const bleed: CSSProperties = {
  borderRadius: 0,
  borderLeft: "none",
  borderRight: "none",
};

const tabletCols = (cols: number) =>
  cols >= 5 ? 3 : cols === 4 ? 2 : cols;

/** CSS grid (Row/Col এর বদলে, যাতে ফোনে নেগেটিভ মার্জিনে স্ক্রল না আসে) */
const StatGrid = ({
  cols,
  phoneCols = 2,
  children,
}: {
  cols: number;
  phoneCols?: number;
  children: ReactNode;
}) => {
  const lay = useLay();
  const n = lay.phone ? phoneCols : lay.stack ? tabletCols(cols) : cols;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
        gap: lay.phone ? 8 : 12,
        padding: lay.phone && phoneCols > 1 ? "0 8px" : 0,
      }}>
      {children}
    </div>
  );
};

const FullRow = ({ children }: { children: ReactNode }) => (
  <div style={{ gridColumn: "1 / -1" }}>{children}</div>
);

const Two = ({
  left,
  right,
  ratio = [1, 1],
}: {
  left: ReactNode;
  right: ReactNode;
  ratio?: [number, number];
}) => {
  const lay = useLay();
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: lay.stack
          ? "minmax(0, 1fr)"
          : `minmax(0, ${ratio[0]}fr) minmax(0, ${ratio[1]}fr)`,
        gap: lay.phone ? 8 : 16,
      }}>
      <div style={{ minWidth: 0 }}>{left}</div>
      <div style={{ minWidth: 0 }}>{right}</div>
    </div>
  );
};

const Section = ({ children }: { children: ReactNode }) => {
  const lay = useLay();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: lay.phone ? 10 : 16,
        minWidth: 0,
      }}>
      {children}
    </div>
  );
};

/** Card: ফোনে পুরো প্রস্থ; extra (ফিল্টার) ফোনে বডির উপরে স্ক্রলযোগ্য লাইনে */
const Panel = ({
  title,
  extra,
  children,
}: {
  title?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
}) => {
  const lay = useLay();
  const { t } = useTranslation();
  if (lay.phone) {
    return (
      <Card
        size="small"
        title={typeof title === "string" ? t(title) : title}
        style={bleed}
        styles={{
          header: { padding: `0 ${SIDE}px` },
          body: { padding: SIDE },
        }}>
        {extra && (
          <div style={{ overflowX: "auto", marginBottom: 10, paddingBottom: 2 }}>
            {extra}
          </div>
        )}
        {children}
      </Card>
    );
  }
  return (
    <Card
      size="small"
      title={typeof title === "string" ? t(title) : title}
      extra={extra}
      style={{ height: "100%" }}>
      {children}
    </Card>
  );
};

/* -------------------------------------------------------------------------- */
/*                              small building blocks                         */
/* -------------------------------------------------------------------------- */

const SectionError = ({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) => {
  const lay = useLay();
  const { t } = useTranslation();
  return (
    <Alert
      type="error"
      showIcon
      style={lay.phone ? bleed : undefined}
      message={t("Could not load this part")}
      description={getErrorMessage(error, t)}
      action={
        <Button size="small" icon={<ReloadOutlined />} onClick={onRetry}>
          {t("Try again")}
        </Button>
      }
    />
  );
};

/** Neutral note: only real problems get a red edge */
const NoteBox = ({
  type,
  text,
}: {
  type: "error" | "warning" | "ok";
  text: string;
}) => {
  const { token } = theme.useToken();
  const lay = useLay();
  const { t } = useTranslation();
  const accent =
    type === "error"
      ? token.colorError
      : type === "warning"
        ? token.colorWarning
        : token.colorSuccess;
  return (
    <div
      style={{
        padding: "10px 12px",
        background: token.colorFillAlter,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderLeft: `3px solid ${accent}`,
        borderRadius: lay.phone ? 0 : token.borderRadius,
        ...(lay.phone ? { borderRight: "none" } : {}),
        fontSize: 14,
      }}>
      {text}
    </div>
  );
};

/** Short plain-language explanation shown at the top of every tab. */
const TabIntro = ({
  title,
  text,
  start,
  end,
}: {
  title: string;
  text: string;
  start?: string | null;
  end?: string | null;
}) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  const lay = useLay();
  return (
    <div
      style={{
        marginBottom: lay.phone ? 0 : 12,
        padding: lay.phone ? `0 ${SIDE}px` : 0,
      }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 8,
        }}>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t(title)}
        </Typography.Title>
        {(start || end) && (
          <Tag bordered={false}>
            {t("{{start}} to {{end}}", {
              start: fmtDate(start),
              end: fmtDate(end),
            })}
          </Tag>
        )}
      </div>
      <div style={{ color: token.colorTextSecondary, fontSize: 13 }}>
        {t(text)}
      </div>
    </div>
  );
};

/** One number with a label and an optional (?) explanation. */
const Stat = ({
  label,
  value,
  sub,
  color,
  help,
  loading = false,
  mark = false,
}: {
  label: string;
  value: string;
  sub?: string;
  color: string;
  help?: string;
  loading?: boolean;
  mark?: boolean; // true হলে রং ও উপরের দাগ দেখাবে (মার্কার)
}) => {
  const { token } = theme.useToken();
  const lay = useLay();
  const { t } = useTranslation();
  const p = lay.phone;
  // শুধু সমস্যা (লাল) চিহ্নিত করতে রং; বাকি সব সাদা-কালো
  const alert = mark || color === token.colorError;
  const valueColor = alert ? color : token.colorText;
  return (
    <div
      style={{
        height: "100%",
        padding: p ? "8px 10px" : "10px 14px",
        borderRadius: token.borderRadiusLG,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderTop: alert
          ? `3px solid ${color}`
          : `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillAlter,
        minWidth: 0,
      }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          color: token.colorTextSecondary,
          fontSize: p ? 12 : 13,
        }}>
        {t(label)}
        {help && (
          <AntTooltip title={help ? t(help) : undefined}>
            <QuestionCircleOutlined style={{ fontSize: 12, cursor: "help" }} />
          </AntTooltip>
        )}
      </div>
      {loading ? (
        <Skeleton.Input
          active
          size="small"
          style={{ width: 120, marginTop: 6 }}
        />
      ) : (
        <div
          style={{
            color: valueColor,
            fontSize: p ? 17 : 22,
            fontWeight: 600,
            lineHeight: 1.35,
            wordBreak: "break-all",
          }}>
          {value}
        </div>
      )}
      {sub && (
        <div style={{ color: token.colorTextTertiary, fontSize: 12 }}>
          {t(sub)}
        </div>
      )}
    </div>
  );
};

const LegendRow = ({
  color,
  label,
  value,
  help,
}: {
  color: string;
  label: string;
  value: ReactNode;
  help?: string;
}) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  return (
    <div>
      <div
        style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 3,
            background: color,
            flexShrink: 0,
          }}
        />
        <span style={{ flex: 1 }}>{t(label)}</span>
        <span style={{ fontWeight: 600 }}>{value}</span>
      </div>
      {help && (
        <div
          style={{
            marginLeft: 18,
            color: token.colorTextTertiary,
            fontSize: 12,
          }}>
          {t(help)}
        </div>
      )}
    </div>
  );
};

/** "A − B = C" card that shows how one money number is made from others. */
const Term = ({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  return (
    <div style={{ minWidth: 90 }}>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
        {t(label)}
      </div>
      <div
        style={{
          fontSize: 16,
          fontWeight: 600,
          color: value.includes("-")
            ? token.colorError
            : color && color !== token.colorError
              ? color
              : token.colorText,
        }}>
        {value}
      </div>
    </div>
  );
};

const Equation = ({
  title,
  a,
  op,
  b,
  result,
}: {
  title: string;
  a: { label: string; value: number; color?: string };
  op: "−" | "+";
  b: { label: string; value: number; color?: string };
  result: { label: string; value: number; color?: string };
}) => {
  const { token } = theme.useToken();
  const lay = useLay();
  const { t } = useTranslation();
  const sign = { fontSize: 20, color: token.colorTextTertiary };
  return (
    <Card
      size="small"
      style={{ height: "100%", ...(lay.phone ? bleed : {}) }}
      styles={lay.phone ? { body: { padding: SIDE } } : undefined}>
      <div
        style={{
          fontSize: 12,
          color: token.colorTextTertiary,
          marginBottom: 8,
        }}>
        {t(title)}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 10,
        }}>
        <Term label={a.label} value={money(a.value)} color={a.color} />
        <span style={sign}>{op}</span>
        <Term label={b.label} value={money(b.value)} color={b.color} />
        <span style={sign}>=</span>
        <Term
          label={result.label}
          value={money(result.value)}
          color={result.color}
        />
      </div>
    </Card>
  );
};

interface Slice {
  name: string;
  value: number;
  color: string;
}

const tooltipBox = (token: ReturnType<typeof theme.useToken>["token"]) => ({
  background: token.colorBgElevated,
  border: `1px solid ${token.colorBorderSecondary}`,
  borderRadius: 8,
});

/** Recharts donut with a label in the middle. */
const DonutChart = ({
  data,
  centerTop,
  centerBottom,
  valueFormatter,
  emptyText,
  height = 210,
}: {
  data: Slice[];
  centerTop: string;
  centerBottom: string;
  valueFormatter: (n: number) => string;
  emptyText: string;
  height?: number;
}) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  const total = data.reduce((s, d) => s + d.value, 0);

  if (total === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t(emptyText)} />;
  }

  return (
    <div style={{ position: "relative", width: "100%", height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="92%"
            paddingAngle={2}
            stroke="none">
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(v) => valueFormatter(Number(v))}
            contentStyle={tooltipBox(token)}
            itemStyle={{ color: token.colorText }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
        }}>
        <div style={{ fontSize: 18, fontWeight: 600, color: token.colorText }}>
          {centerTop}
        </div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
          {t(centerBottom)}
        </div>
      </div>
    </div>
  );
};

/** Recharts bar chart, one colour per bar. Horizontal bars read better on phones. */
const BarsChart = ({
  data,
  horizontal = false,
  height = 240,
}: {
  data: Slice[];
  horizontal?: boolean;
  height?: number;
}) => {
  const { token } = theme.useToken();
  const lay = useLay();
  const axis = { fill: token.colorTextSecondary, fontSize: lay.phone ? 11 : 12 };

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart
          data={data}
          layout={horizontal ? "vertical" : "horizontal"}
          margin={{ top: 8, right: 16, bottom: 0, left: horizontal ? 0 : -8 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={token.colorBorderSecondary}
            horizontal={!horizontal}
            vertical={horizontal}
          />
          {horizontal ? (
            <>
              <XAxis
                type="number"
                tick={axis}
                tickFormatter={compact}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={axis}
                width={lay.phone ? 100 : 120}
                axisLine={false}
                tickLine={false}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey="name"
                tick={axis}
                interval={0}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={axis}
                tickFormatter={compact}
                axisLine={false}
                tickLine={false}
                width={48}
              />
            </>
          )}
          <Tooltip
            cursor={{ fill: token.colorFillSecondary }}
            formatter={(v) => money(Number(v))}
            contentStyle={tooltipBox(token)}
            labelStyle={{ color: token.colorText }}
            itemStyle={{ color: token.colorText }}
          />
          <Bar
            dataKey="value"
            radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
            maxBarSize={32}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

/** Ring that shows how much of the target is done. */
const GoalRing = ({ percent, color }: { percent: number; color: string }) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  const capped = Math.min(Math.max(percent, 0), 100);
  return (
    <div
      style={{ position: "relative", width: 170, height: 170, flexShrink: 0 }}>
      <ResponsiveContainer>
        <RadialBarChart
          data={[{ name: "Done", value: capped, fill: color }]}
          innerRadius="76%"
          outerRadius="100%"
          startAngle={90}
          endAngle={-270}>
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar
            dataKey="value"
            background={{ fill: token.colorFillSecondary }}
            cornerRadius={10}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}>
        <div style={{ fontSize: 26, fontWeight: 600, color: token.colorText }}>
          {percent}%
        </div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
          {t("of target")}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                    page                                    */
/* -------------------------------------------------------------------------- */

const AnalysisContent = () => {
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const screens = useBreakpoint();
  const lay: Lay = { phone: !screens.md, stack: !screens.lg };
  const phone = lay.phone;
  const line = `1px solid ${token.colorBorderSecondary}`;

  /* ------------------------------ filters / paging ------------------------------ */
  const [range, setRange] = useState<[Dayjs, Dayjs]>([
    dayjs().startOf("month"),
    dayjs().endOf("month"),
  ]);
  const startDate = range[0].format("YYYY-MM-DD");
  const endDate = range[1].format("YYYY-MM-DD");
  const presets = getPresets().map((preset) => ({
    ...preset,
    label: t(preset.label),
  }));

  const [activeTab, setActiveTab] = useState("summary");
  // a tab loads its own data only after the first visit
  const [visited, setVisited] = useState<Record<string, boolean>>({
    summary: true,
  });

  const [stockPage, setStockPage] = useState(1);
  const [stockStatus, setStockStatus] = useState("ALL");

  const [duePage, setDuePage] = useState(1);
  const [dueFilter, setDueFilter] = useState("ALL");

  const [catPage, setCatPage] = useState(1);

  /* ----------------------------------- API calls ---------------------------------- */
  // 1) overview: summary cards, attention list, tab badges, expense donut
  const overviewQ = useGetInsightsOverviewQuery({
    startDate,
    endDate,
    page: 1,
    limit: 12,
  });
  // 2) auto target: sales goal (Summary tab)
  const goalQ = useGetAutoTargetQuery({ startDate, endDate });
  // 3) cash pulse: Money tab
  const cashQ = useGetCashPulseQuery(
    { startDate, endDate, page: catPage, limit: CAT_LIMIT },
    { skip: !visited.money },
  );
  // 4) stock runway: Stock tab
  const stockQ = useGetStockRunwayQuery(
    {
      startDate,
      endDate,
      page: stockPage,
      limit: STOCK_LIMIT,
      status: stockStatus === "ALL" ? undefined : (stockStatus as StockStatus),
    },
    { skip: !visited.stock },
  );
  // 5) due radar: Dues tab
  const dueQ = useGetDueRadarQuery(
    {
      startDate,
      endDate,
      page: duePage,
      limit: DUE_LIMIT,
      minAgeDays: dueFilter === "OVERDUE" ? 8 : undefined,
    },
    { skip: !visited.dues },
  );

  const ov: Overview | undefined = overviewQ.data?.data;
  const goal: AutoTarget | undefined = goalQ.data?.data;
  const cash: CashPulse | undefined = cashQ.data?.data;
  const stockData: StockResponse | undefined = stockQ.data?.data;
  const dueData: DueResponse | undefined = dueQ.data?.data;

  const st = ov?.stockRunway.summary;
  const du = ov?.dueRadar.summary;
  const cs = ov?.cashPulse;

  const resetPages = () => {
    setStockPage(1);
    setDuePage(1);
    setCatPage(1);
  };

  const applyRange = (r: [Dayjs, Dayjs]) => {
    setRange(r);
    resetPages();
  };

  const onTabChange = (key: string) => {
    setActiveTab(key);
    setVisited((v) => ({ ...v, [key]: true }));
  };

  /* ------------------------------- friendly labels ------------------------------- */
  const STATUS: Record<
    StockStatus,
    { label: string; color: string; tag: string; help: string }
  > = {
    CRITICAL: {
      label: t("Order now"),
      color: token.colorError,
      tag: "error",
      help: t("Will run out in 7 days or less"),
    },
    LOW: {
      label: t("Running low"),
      color: token.colorWarning,
      tag: "warning",
      help: t("Will run out in 15 days or less"),
    },
    SLOW: {
      label: t("Selling slowly"),
      color: "#1677ff",
      tag: "blue",
      help: t("Here for 30+ days and less than 40% sold"),
    },
    HEALTHY: {
      label: t("Healthy"),
      color: token.colorSuccess,
      tag: "success",
      help: t("Enough stock and selling fine"),
    },
    OUT_OF_STOCK: {
      label: t("Sold out"),
      color: token.colorTextQuaternary,
      tag: "default",
      help: t("Nothing left of this batch"),
    },
  };

  /* ---------------------------- "what needs attention" ---------------------------- */
  type Note = { type: "error" | "warning"; text: string };
  const notes: Note[] = [];

  if (st && st.critical > 0) {
    notes.push({
      type: "error",
      text: t("{{count}} product {{batch}} will run out within 7 days. Order now.", {
        count: st.critical,
        batch: plural(st.critical, "batch", "batches"),
      }),
    });
  }
  if (st && st.low > 0) {
    notes.push({
      type: "warning",
      text: t("{{count}} product {{batch}} will run out within 15 days. Plan your next order.", {
        count: st.low,
        batch: plural(st.low, "batch", "batches"),
      }),
    });
  }
  if (st && st.slow > 0) {
    notes.push({
      type: "warning",
      text: t("{{count}} product {{batch}} selling slowly. {{amount}} of your money is stuck in them.", {
        count: st.slow,
        batch: plural(st.slow, "batch is", "batches are"),
        amount: money(st.slowStockValue),
      }),
    });
  }
  if (du && du.days30plus > 0) {
    notes.push({
      type: "error",
      text: t("{{amount}} has been unpaid for more than 30 days. Call those customers first.", {
        amount: money(du.days30plus),
      }),
    });
  }
  if (du && du.days8to30 > 0) {
    notes.push({
      type: "warning",
      text: t("{{amount}} is unpaid for 8 to 30 days. Send those customers a reminder.", {
        amount: money(du.days8to30),
      }),
    });
  }
  if (cs && cs.netCash < 0) {
    notes.push({
      type: "error",
      text: t("You spent {{amount}} more than you received in this period. Check your expenses and supplier payments.", {
        amount: money(Math.abs(cs.netCash)),
      }),
    });
  }
  if (ov?.autoTarget && ov.autoTarget.onTrack === false) {
    notes.push({
      type: "warning",
      text: t("Your sales are behind the pace needed to match the earlier period."),
    });
  }

  /* ---------------------------------- chart data ---------------------------------- */
  const cashBars: Slice[] = cash
    ? [
        { name: t("Sales"), value: cash.sales, color: token.colorPrimary },
        {
          name: t("Not paid yet"),
          value: cash.dueCreated,
          color: token.colorWarning,
        },
        {
          name: t("Cash received"),
          value: cash.cashIn,
          color: token.colorSuccess,
        },
        { name: t("Expenses"), value: cash.expenses, color: token.colorWarning },
        {
          name: t("Paid to suppliers"),
          value: cash.supplierPayments,
          color: "#fa541c",
        },
        {
          name: t("Total cash out"),
          value: cash.cashOut,
          color: token.colorError,
        },
        {
          name: t("Net cash"),
          value: cash.netCash,
          color: cash.netCash >= 0 ? token.colorSuccess : token.colorError,
        },
      ]
    : [];

  const categorySlices: Slice[] = (cs?.expenseByCategory ?? []).map((c, i) => ({
    name: prettify(c.category),
    value: c.amount,
    color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
  }));

  const stockSlices: Slice[] = stockData
    ? [
        {
          name: STATUS.HEALTHY.label,
          value: stockData.summary.healthy,
          color: STATUS.HEALTHY.color,
        },
        {
          name: STATUS.LOW.label,
          value: stockData.summary.low,
          color: STATUS.LOW.color,
        },
        {
          name: STATUS.CRITICAL.label,
          value: stockData.summary.critical,
          color: STATUS.CRITICAL.color,
        },
        {
          name: STATUS.SLOW.label,
          value: stockData.summary.slow,
          color: STATUS.SLOW.color,
        },
        {
          name: STATUS.OUT_OF_STOCK.label,
          value: stockData.summary.outOfStock,
          color: STATUS.OUT_OF_STOCK.color,
        },
      ]
    : [];

  const agingBars: Slice[] = dueData
    ? [
        {
          name: t("0–7 days"),
          value: dueData.summary.days0to7,
          color: token.colorSuccess,
        },
        {
          name: t("8–30 days"),
          value: dueData.summary.days8to30,
          color: token.colorWarning,
        },
        {
          name: t("30+ days"),
          value: dueData.summary.days30plus,
          color: token.colorError,
        },
      ]
    : [];

  // "কতদিন চলবে" লেখাটা জোন অনুযায়ী লাল/কমলা
  const runwayColor = (status: StockStatus) =>
    status === "CRITICAL"
      ? token.colorError
      : status === "LOW"
        ? token.colorWarning
        : undefined;

  /* ---------------------------------- table columns (ডেক্সটপ) ---------------------------------- */
  const pinLeft = screens.md ? ("left" as const) : undefined;

  const stockColumns: ColumnsType<StockItem> = [
    {
      title: t("Product"),
      key: "product",
      width: 220,
      fixed: pinLeft,
      render: (_v, r) => (
        <div>
          <div style={{ fontWeight: 500, lineHeight: 1.3 }}>{r.productName}</div>
          <div
            style={{
              color: token.colorTextTertiary,
              fontSize: 12,
              lineHeight: 1.3,
            }}>
            {t("Bought {{date}} · {{age}} {{unit}} ago", {
              date: fmtDate(r.batchDate),
              age: r.ageDays,
              unit: t(plural(r.ageDays, "day", "days")),
            })}
          </div>
        </div>
      ),
    },
    {
      title: t("Status"),
      dataIndex: "status",
      key: "status",
      width: 125,
      render: (s: StockStatus) => (
        <AntTooltip title={STATUS[s].help}>
          <Tag color={STATUS[s].tag}>{STATUS[s].label}</Tag>
        </AntTooltip>
      ),
    },
    {
      title: t("Bought"),
      dataIndex: "quantity",
      key: "quantity",
      align: "right",
      width: 80,
    },
    {
      title: t("Sold"),
      dataIndex: "sold",
      key: "sold",
      align: "right",
      width: 70,
    },
    {
      title: t("In stock"),
      dataIndex: "stock",
      key: "stock",
      align: "right",
      width: 85,
      render: (v: number) => <span style={{ fontWeight: 600 }}>{v}</span>,
    },
    {
      title: t("Sold %"),
      dataIndex: "sellThroughPercent",
      key: "sellThroughPercent",
      width: 140,
      render: (v: number) => (
        <Progress
          size="small"
          percent={Math.round(v)}
          strokeColor={v >= 40 ? token.colorSuccess : token.colorWarning}
        />
      ),
    },
    {
      title: t("Selling speed"),
      dataIndex: "dailyRate",
      key: "dailyRate",
      align: "right",
      width: 120,
      render: (v: number) => t("{{count}} per day", { count: v }),
    },
    {
      title: t("Will last"),
      dataIndex: "runwayDays",
      key: "runwayDays",
      align: "right",
      width: 115,
      render: (v: number | null, r) => {
        const c = runwayColor(r.status);
        return (
          <span style={{ color: c, fontWeight: c ? 700 : 400 }}>
            {v === null ? t("Not sold yet") : t("{{count}} days", { count: Math.round(v) })}
          </span>
        );
      },
    },
    {
      title: t("Buying price"),
      dataIndex: "price",
      key: "price",
      align: "right",
      width: 115,
      render: (v: number) => money(v),
    },
    {
      title: t("Stock value"),
      dataIndex: "stockValue",
      key: "stockValue",
      align: "right",
      width: 120,
      render: (v: number) => money(v),
    },
  ];

  // বাকির পরিমাণ রঙিন মার্কারে (কত দিনের বাকি তা রঙেই বোঝা যায়)
  const bucket = (v: number, color: string) =>
    v > 0 ? (
      <span
        style={{
          color,
          fontWeight: 600,
          background: `${color}1f`,
          padding: "1px 8px",
          borderRadius: 6,
          whiteSpace: "nowrap",
        }}>
        {money(v)}
      </span>
    ) : (
      <span style={{ opacity: 0.4 }}>—</span>
    );

  const ageColor = (d: number) =>
    d > 30 ? token.colorError : d > 7 ? token.colorWarning : token.colorText;

  const dueColumns: ColumnsType<DueCustomer> = [
    {
      title: t("Customer"),
      key: "customer",
      width: 200,
      fixed: pinLeft,
      render: (_v, r) => (
        <div>
          <div style={{ fontWeight: 500, lineHeight: 1.3 }}>
            {r.customerName ?? t("Unnamed customer")}
          </div>
          <div
            style={{
              color: token.colorTextTertiary,
              fontSize: 12,
              lineHeight: 1.3,
            }}>
            {r.phone ?? t("No phone number")}
          </div>
        </div>
      ),
    },
    {
      title: t("Total owed"),
      dataIndex: "totalDue",
      key: "totalDue",
      align: "right",
      width: 115,
      render: (v: number, r) => (
        <span style={{ fontWeight: 700, color: ageColor(r.oldestAgeDays) }}>
          {money(v)}
        </span>
      ),
    },
    {
      title: t("0–7 days"),
      dataIndex: "days0to7",
      key: "days0to7",
      align: "right",
      width: 100,
      render: (v: number) => bucket(v, token.colorSuccess),
    },
    {
      title: t("8–30 days"),
      dataIndex: "days8to30",
      key: "days8to30",
      align: "right",
      width: 105,
      render: (v: number) => bucket(v, token.colorWarning),
    },
    {
      title: t("30+ days"),
      dataIndex: "days30plus",
      key: "days30plus",
      align: "right",
      width: 100,
      render: (v: number) => bucket(v, token.colorError),
    },
    {
      title: t("Invoices"),
      dataIndex: "invoiceCount",
      key: "invoiceCount",
      align: "right",
      width: 85,
    },
    {
      title: t("Oldest unpaid invoice"),
      key: "oldest",
      width: 185,
      render: (_v, r) => (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>{fmtDate(r.oldestDate)}</span>
          <Tag
            style={{ marginInlineEnd: 0 }}
            color={
              r.oldestAgeDays > 30
                ? "error"
                : r.oldestAgeDays > 7 ? "warning" : "success"
            }>
            {t("{{count}} {{unit}}", {
              count: r.oldestAgeDays,
              unit: t(plural(r.oldestAgeDays, "day", "days")),
            })}
          </Tag>
        </div>
      ),
    },
    {
      title: t("Contact"),
      key: "contact",
      width: 200,
      render: (_v, r) =>
        r.phone ? (
          <div style={{ display: "flex", gap: 6 }}>
            <Button
              size="small"
              icon={<PhoneOutlined />}
              href={`tel:${r.phone}`}>
              {t("Call")}
            </Button>
            <AntTooltip title={t("WhatsApp number: {{number}}", { number: r.whatsappNumber })}>
              <Button
                size="small"
                icon={<WhatsAppOutlined />}
                href={`https://wa.me/${r.whatsappNumber}`}
                target="_blank"
                rel="noreferrer">
                {t("WhatsApp")}
              </Button>
            </AntTooltip>
          </div>
        ) : (
          "—"
        ),
    },
  ];

  const totalExpenses = cash?.expenses ?? 0;
  const categoryColumns: ColumnsType<CashCategory> = [
    {
      title: t("Category"),
      dataIndex: "category",
      key: "category",
      render: (c: string) => prettify(c),
    },
    {
      title: t("Spent"),
      dataIndex: "amount",
      key: "amount",
      align: "right",
      width: 130,
      render: (v: number) => money(v),
    },
    {
      title: t("Share of all expenses"),
      key: "share",
      width: 200,
      render: (_v, r) => (
        <Progress
          size="small"
          percent={
            totalExpenses > 0 ? Math.round((r.amount / totalExpenses) * 100) : 0
          }
        />
      ),
    },
  ];

  // ডেক্সটপ পেজিনেশন: পেজ-সাইজ বদলানো যায় না, সবসময় নির্দিষ্ট সংখ্যা
  const pagination = (
    meta: Meta | undefined,
    page: number,
    limit: number,
    onChange: (p: number) => void,
    noun: string,
  ) => ({
    current: meta?.page ?? page,
    pageSize: limit,
    total: meta?.total ?? 0,
    size: "small" as const,
    showSizeChanger: false,
    showTotal: (total: number, r: [number, number]) =>
      t("{{from}}–{{to}} of {{total}} {{noun}}{{pageText}}", {
        from: r[0],
        to: r[1],
        total,
        noun: t(noun),
        pageText: meta ? t(" · page {{page}} of {{totalPages}}", {
          page: meta.page,
          totalPages: meta.totalPage,
        }) : "",
      }),
    onChange,
  });

  // ফোনের পেজিনেশন
  const phonePager = (
    meta: Meta | undefined,
    page: number,
    limit: number,
    onChange: (p: number) => void,
    noun: string,
  ) =>
    meta && meta.total > 0 ? (
      <div style={{ textAlign: "center", marginTop: 12 }}>
        <Pagination
          simple
          current={meta.page ?? page}
          pageSize={limit}
          total={meta.total}
          showSizeChanger={false}
          onChange={(p) => onChange(p)}
        />
        <div style={{ marginTop: 4 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("Page {{page}} of {{totalPages}} · {{count}} {{noun}}", {
              page: meta.page,
              totalPages: meta.totalPage,
              count: meta.total,
              noun: t(noun),
            })}
          </Typography.Text>
        </div>
      </div>
    ) : null;

  /* ---------------------------- ফোনের কার্ড (টেবিলের বদলে) ---------------------------- */
  const kv = (label: string, value: ReactNode) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
        {t(label)}
      </div>
      <div style={{ fontWeight: 500, fontSize: 14 }}>{value}</div>
    </div>
  );

  const grayBox: CSSProperties = {
    display: "grid",
    gap: 8,
    marginTop: 10,
    padding: "8px 10px",
    borderRadius: token.borderRadius,
    background: token.colorFillAlter,
  };

  const stockCards = (items: StockItem[]) =>
    items.length === 0 ? (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t("No products match this filter")}
      />
    ) : (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          margin: `0 -${SIDE}px`,
          opacity: stockQ.isFetching ? 0.6 : 1,
        }}>
        {items.map((r) => (
          <div
            key={r.id}
            style={{
              borderTop: line,
              borderBottom: line,
              padding: SIDE,
            }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                alignItems: "flex-start",
              }}>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 15,
                    wordBreak: "break-word",
                  }}>
                  {r.productName}
                </div>
                <div style={{ color: token.colorTextTertiary, fontSize: 12 }}>
                  {t("Bought {{date}} · {{age}} {{unit}} ago", {
                    date: fmtDate(r.batchDate),
                    age: r.ageDays,
                    unit: t(plural(r.ageDays, "day", "days")),
                  })}
                </div>
              </div>
              <Tag color={STATUS[r.status].tag} style={{ marginInlineEnd: 0 }}>
                {STATUS[r.status].label}
              </Tag>
            </div>

            <div style={{ ...grayBox, gridTemplateColumns: "1fr 1fr 1fr" }}>
              {kv(t("Bought"), r.quantity)}
              {kv(t("Sold"), r.sold)}
              {kv(t("In stock"), <b>{r.stock}</b>)}
            </div>

            <div style={{ marginTop: 8 }}>
              <div
                style={{ fontSize: 12, color: token.colorTextSecondary }}>
                {t("Sold %")}
              </div>
              <Progress
                size="small"
                percent={Math.round(r.sellThroughPercent)}
                strokeColor={r.sellThroughPercent >= 40 ? token.colorSuccess : token.colorWarning}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                marginTop: 4,
              }}>
              {kv(t("Selling speed"), t("{{count}} per day", { count: r.dailyRate }))}
              {kv(
                "Will last",
                <span
                  style={{
                    color: runwayColor(r.status),
                    fontWeight: runwayColor(r.status) ? 700 : 500,
                  }}>
                  {r.runwayDays === null
                    ? t("Not sold yet")
                    : t("{{count}} days", { count: Math.round(r.runwayDays) })}
                </span>,
              )}
              {kv(t("Buying price"), money(r.price))}
              {kv(t("Stock value"), money(r.stockValue))}
            </div>
          </div>
        ))}
      </div>
    );

  const dueCards = (items: DueCustomer[]) =>
    items.length === 0 ? (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t("No customer dues found")}
      />
    ) : (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          margin: `0 -${SIDE}px`,
          opacity: dueQ.isFetching ? 0.6 : 1,
        }}>
        {items.map((r) => (
          <div
            key={r.customerKey}
            style={{ borderTop: line, borderBottom: line, padding: SIDE }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                alignItems: "flex-start",
              }}>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 15,
                    wordBreak: "break-word",
                  }}>
                  {r.customerName ?? t("Unnamed customer")}
                </div>
                <div style={{ color: token.colorTextTertiary, fontSize: 12 }}>
                  {r.phone ?? t("No phone number")}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                  {t("Total owed")}
                </div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 16,
                    color: ageColor(r.oldestAgeDays),
                  }}>
                  {money(r.totalDue)}
                </div>
              </div>
            </div>

            <div style={{ ...grayBox, gridTemplateColumns: "1fr 1fr 1fr" }}>
              {kv(t("0–7 days"), bucket(r.days0to7, token.colorSuccess))}
              {kv(t("8–30 days"), bucket(r.days8to30, token.colorWarning))}
              {kv(t("30+ days"), bucket(r.days30plus, token.colorError))}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                marginTop: 10,
                fontSize: 13,
              }}>
              <span style={{ color: token.colorTextSecondary }}>
                {t("{{count}} {{unit}} · oldest {{date}}", {
                  count: r.invoiceCount,
                  unit: t(plural(r.invoiceCount, "invoice", "invoices")),
                  date: fmtDate(r.oldestDate),
                })}
              </span>
              <Tag
                style={{ marginInlineEnd: 0 }}
                color={
                  r.oldestAgeDays > 30
                    ? "error"
                    : r.oldestAgeDays > 7 ? "warning" : "success"
                }>
                {t("{{count}} {{unit}}", {
                  count: r.oldestAgeDays,
                  unit: t(plural(r.oldestAgeDays, "day", "days")),
                })}
              </Tag>
            </div>

            {r.phone && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                  marginTop: 10,
                }}>
                <Button
                  block
                  size="small"
                  icon={<PhoneOutlined />}
                  href={`tel:${r.phone}`}>
                  {t("Call")}
                </Button>
                <Button
                  block
                  size="small"
                  icon={<WhatsAppOutlined />}
                  href={`https://wa.me/${r.whatsappNumber}`}
                  target="_blank"
                  rel="noreferrer">
                  {t("WhatsApp")}
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    );

  const categoryRows = (items: CashCategory[]) =>
    items.length === 0 ? (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t("No expenses in this period")}
      />
    ) : (
      <div style={{ opacity: cashQ.isFetching ? 0.6 : 1 }}>
        {items.map((c, i) => (
          <div
            key={c.category}
            style={{
              padding: "10px 0",
              borderBottom: i === items.length - 1 ? "none" : line,
            }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
              }}>
              <span>{prettify(c.category)}</span>
              <b>{money(c.amount)}</b>
            </div>
            <Progress
              size="small"
              percent={
                totalExpenses > 0
                  ? Math.round((c.amount / totalExpenses) * 100)
                  : 0
              }
            />
          </div>
        ))}
      </div>
    );

  /* ================================== SUMMARY TAB ================================== */
  const summaryTab = (
    <Section>
      <div>
        <TabIntro
          title={t("What needs your attention")}
          text={t("The most important things from your numbers, in plain words.")}
        />
        <div style={{ marginTop: phone ? 8 : 0 }}>
          {overviewQ.error ? (
            <SectionError error={overviewQ.error} onRetry={overviewQ.refetch} />
          ) : overviewQ.isLoading ? (
            <div style={{ padding: phone ? `0 ${SIDE}px` : 0 }}>
              <Skeleton active paragraph={{ rows: 2 }} />
            </div>
          ) : notes.length === 0 ? (
            <NoteBox
              type="ok"
              text={t("Nothing urgent. Your stock, dues and cash look healthy for this period.")}
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: phone ? 4 : 8 }}>
              {notes.map((n) => (
                <NoteBox key={n.text} type={n.type} text={n.text} />
              ))}
            </div>
          )}
        </div>
      </div>

      <div>
        <TabIntro
          title={t("Sales goal")}
          text={t("Your sales in this period compared with the same number of days just before it. Beat the earlier period to grow.")}
          start={goal?.startDate}
          end={goal?.endDate}
        />
        <div style={{ marginTop: phone ? 8 : 0 }}>
          {goalQ.error ? (
            <SectionError error={goalQ.error} onRetry={goalQ.refetch} />
          ) : goalQ.isLoading || !goal ? (
            <div style={{ padding: phone ? `0 ${SIDE}px` : 0 }}>
              <Skeleton active paragraph={{ rows: 4 }} />
            </div>
          ) : (
            <Two
              ratio={[8, 16]}
              left={
                <Panel>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 12,
                    }}>
                    {goal.target === null ? (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={t("No sales in the earlier period, so there is no target to compare with yet.")}
                      />
                    ) : (
                      <>
                        <GoalRing
                          percent={goal.achievedPercent ?? 0}
                          color={
                            goal.onTrack ? token.colorSuccess : token.colorWarning
                          }
                        />
                        <Tag
                          color={goal.onTrack ? "success" : "warning"}
                          style={{ margin: 0 }}>
                          {goal.onTrack
                            ? t("On track to reach the target")
                            : t("Behind the target pace")}
                        </Tag>
                      </>
                    )}
                    <div style={{ width: "100%" }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 12,
                          color: token.colorTextSecondary,
                        }}>
                        <span>
                          {t("Day {{elapsed}} of {{total}}", {
                            elapsed: goal.elapsedDays,
                            total: goal.totalDays,
                          })}
                        </span>
                        <span>
                          {t("{{count}} {{unit}} left", {
                            count: goal.daysLeft,
                            unit: t(plural(goal.daysLeft, "day", "days")),
                          })}
                        </span>
                      </div>
                      <Progress
                        percent={
                          goal.totalDays > 0
                            ? Math.round(
                                (goal.elapsedDays / goal.totalDays) * 100,
                              )
                            : 0
                        }
                        showInfo={false}
                        size="small"
                      />
                      <Tag bordered={false}>
                        {goal.periodStatus === "RUNNING"
                          ? t("Period in progress")
                          : goal.periodStatus === "ENDED"
                            ? t("Period ended")
                            : t("Period not started yet")}
                      </Tag>
                    </div>
                  </div>
                </Panel>
              }
              right={
                <StatGrid cols={3}>
                  <Stat
                    label={t("Earlier period sales")}
                    value={money(goal.previousPeriodSales)}
                    help={t("Sales in the same number of days just before this period")}
                    color={token.colorTextTertiary}
                  />
                  <Stat
                    label={t("Your target")}
                    value={
                      goal.target === null ? t("Not set") : money(goal.target)
                    }
                    help={t("Equal to the earlier period sales. Sell more than this to grow.")}
                    color={token.colorPrimary}
                  />
                  <Stat
                    label={t("Sold so far")}
                    value={money(goal.currentPeriodSales)}
                    sub={
                      goal.achievedPercent === null
                        ? undefined
                        : t("{{percent}}% of the target", { percent: goal.achievedPercent })
                    }
                    color={token.colorSuccess}
                  />
                  <Stat
                    label={t("Still to sell")}
              mark
                    value={
                      goal.remainingToTarget === null
                        ? "—"
                        : money(goal.remainingToTarget)
                    }
                    help={t("How much more you need to sell to reach the target")}
                    color={token.colorWarning}
                  />
                  <Stat
                    label={t("Average per day")}
                    value={money(goal.dailyAverage)}
                    help={t("Sold so far divided by the days that have passed")}
                    color="#13c2c2"
                  />
                  <Stat
                    label={t("Expected by the end")}
                    value={money(goal.projectedSales)}
                    help={t("What you will have sold at the end if you keep the same daily average")}
                    color={token.colorPrimary}
                  />
                  <FullRow>
                    <Stat
                      label={t("Sell this much every day from now")}
                      value={
                        goal.requiredDailySales === null
                          ? "—"
                          : money(goal.requiredDailySales)
                      }
                      sub={
                        goal.requiredDailySales === null
                          ? t("Shown when there is a target and days are still left")
                          : t("to reach the target in the {{count}} remaining {{unit}}", {
                              count: goal.daysLeft,
                              unit: t(plural(goal.daysLeft, "day", "days")),
                            })
                      }
                      color={token.colorText}
                    />
                  </FullRow>
                </StatGrid>
              }
            />
          )}
        </div>
      </div>
    </Section>
  );

  /* =================================== MONEY TAB =================================== */
  const moneyTab = (
    <Section>
      <TabIntro
        title={t("Money in and out")}
        text={t("Follow your money: what you sold, what customers have not paid yet, what you really received, and what you spent.")}
        start={cash?.startDate}
        end={cash?.endDate}
      />
      {cashQ.error ? (
        <SectionError error={cashQ.error} onRetry={cashQ.refetch} />
      ) : cashQ.isLoading || !cash ? (
        <div style={{ padding: phone ? `0 ${SIDE}px` : 0 }}>
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      ) : (
        <>
          <StatGrid cols={4}>
            <Stat
              label={t("Invoices made")}
              value={`${cash.invoiceCount}`}
              color={token.colorTextTertiary}
            />
            <Stat
              label={t("Total sales")}
              value={money(cash.sales)}
              color={token.colorPrimary}
            />
            <Stat
              label={t("Not paid yet")}
              mark
              value={money(cash.dueCreated)}
              help={t("Sold on credit in this period. The customer still owes this money.")}
              color={token.colorWarning}
            />
            <Stat
              label={t("Cash received")}
              mark
              value={money(cash.cashIn)}
              help={t("Sales minus what customers have not paid yet")}
              color={token.colorSuccess}
            />
            <Stat
              label={t("Expenses")}
              value={money(cash.expenses)}
              color={token.colorWarning}
            />
            <Stat
              label={t("Paid to suppliers")}
              value={money(cash.supplierPayments)}
              color={token.colorError}
            />
            <Stat
              label={t("Total cash out")}
              value={money(cash.cashOut)}
              help={t("Expenses plus payments to suppliers")}
              color={token.colorText}
            />
            <Stat
              label={t("Net cash")}
              mark
              value={money(cash.netCash)}
              help={t("Cash received minus total cash out. Below zero means you spent more than you received.")}
              color={cash.netCash >= 0 ? token.colorSuccess : token.colorError}
            />
          </StatGrid>

          <StatGrid cols={3} phoneCols={1}>
            <Equation
              title="1. How much cash came in"
              a={{ label: t("Total sales"), value: cash.sales }}
              op="−"
              b={{
                label: t("Not paid yet"),
                value: cash.dueCreated,
                color: token.colorWarning,
              }}
              result={{
                label: t("Cash received"),
                value: cash.cashIn,
                color: token.colorSuccess,
              }}
            />
            <Equation
              title="2. How much cash went out"
              a={{ label: t("Expenses"), value: cash.expenses }}
              op="+"
              b={{ label: t("Paid to suppliers"), value: cash.supplierPayments }}
              result={{
                label: t("Total cash out"),
                value: cash.cashOut,
                color: token.colorError,
              }}
            />
            <Equation
              title="3. What is left"
              a={{ label: t("Cash received"), value: cash.cashIn }}
              op="−"
              b={{ label: t("Total cash out"), value: cash.cashOut }}
              result={{
                label: t("Net cash"),
                value: cash.netCash,
                color:
                  cash.netCash >= 0 ? token.colorSuccess : token.colorError,
              }}
            />
          </StatGrid>

          <Two
            left={
              <Panel title={t("All money numbers side by side")}>
                <BarsChart data={cashBars} horizontal height={300} />
              </Panel>
            }
            right={
              <Panel title={t("What you spent on")}>
                {overviewQ.isLoading ? (
                  <Skeleton active paragraph={{ rows: 5 }} />
                ) : overviewQ.error ? (
                  <SectionError
                    error={overviewQ.error}
                    onRetry={overviewQ.refetch}
                  />
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: lay.stack && phone ? "column" : "row",
                      alignItems: "center",
                      gap: 16,
                    }}>
                    <div style={{ width: "100%", maxWidth: 230 }}>
                      <DonutChart
                        data={categorySlices}
                        centerTop={money(cs?.expenses)}
                        centerBottom={t("total expenses")}
                        valueFormatter={money}
                        emptyText={t("No expenses in this period")}
                      />
                    </div>
                    <div
                      style={{
                        flex: 1,
                        width: "100%",
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}>
                      {categorySlices.map((s) => (
                        <LegendRow
                          key={s.name}
                          color={s.color}
                          label={s.name}
                          value={money(s.value)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </Panel>
            }
          />

          <Panel title={t("Expenses by category")}>
            {phone ? (
              <>
                {categoryRows(cash.expenseByCategory)}
                {phonePager(cash.meta, catPage, CAT_LIMIT, setCatPage, "categories")}
              </>
            ) : (
              <Table<CashCategory>
                className="an-tbl-sm"
                size="small"
                rowKey="category"
                columns={categoryColumns}
                dataSource={cash.expenseByCategory}
                loading={cashQ.isFetching}
                scroll={{ x: 520 }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={t("No expenses in this period")}
                    />
                  ),
                }}
                pagination={pagination(
                  cash.meta,
                  catPage,
                  CAT_LIMIT,
                  setCatPage,
                  "categories",
                )}
              />
            )}
          </Panel>
        </>
      )}
    </Section>
  );

  /* =================================== STOCK TAB =================================== */
  const stockFilter = (
    <Segmented
      size="small"
      value={stockStatus}
      options={[
        { label: t("All"), value: "ALL" },
        { label: t("Order now"), value: "CRITICAL" },
        { label: t("Running low"), value: "LOW" },
        { label: t("Slow"), value: "SLOW" },
        { label: t("Healthy"), value: "HEALTHY" },
        { label: t("Sold out"), value: "OUT_OF_STOCK" },
      ]}
      onChange={(v) => {
        setStockStatus(String(v));
        setStockPage(1);
      }}
    />
  );

  const stockTab = (
    <Section>
      <TabIntro
        title={t("Your stock")}
        text={t("How many days your goods will last at the speed they are selling now, so you know what to order and what is stuck.")}
        start={stockData?.startDate ?? startDate}
        end={stockData?.endDate ?? endDate}
      />
      {stockQ.error ? (
        <SectionError error={stockQ.error} onRetry={stockQ.refetch} />
      ) : stockQ.isLoading || !stockData ? (
        <div style={{ padding: phone ? `0 ${SIDE}px` : 0 }}>
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      ) : (
        <>
          <StatGrid cols={3}>
            <Stat
              label={t("Product batches")}
              value={`${stockData.summary.totalBatches}`}
              help={t("Every time you add a product with a date counts as one batch")}
              color={token.colorTextTertiary}
            />
            <Stat
              label={t("Total stock value")}
              value={money(stockData.summary.totalStockValue)}
              help={t("Goods you still hold, counted at your buying price")}
              color={token.colorPrimary}
            />
            <FullRow>
              <Stat
                label={t("Stuck in slow stock")}
              mark
                value={money(stockData.summary.slowStockValue)}
                help={t("Value of goods that are selling slowly")}
                color={
                  stockData.summary.slowStockValue > 0
                    ? token.colorWarning
                    : token.colorSuccess
                }
              />
            </FullRow>
          </StatGrid>

          <Two
            ratio={[8, 16]}
            left={
              <Panel title={t("Stock condition")}>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <DonutChart
                    data={stockSlices}
                    centerTop={`${stockData.summary.totalBatches}`}
                    centerBottom={t("product batches")}
                    valueFormatter={(n) =>
                      t("{{count}} {{unit}}", {
                        count: n,
                        unit: t(plural(n, "batch", "batches")),
                      })
                    }
                    emptyText={t("No products bought in this period")}
                  />
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}>
                    <LegendRow
                      color={STATUS.CRITICAL.color}
                      label={STATUS.CRITICAL.label}
                      help={STATUS.CRITICAL.help}
                      value={stockData.summary.critical}
                    />
                    <LegendRow
                      color={STATUS.LOW.color}
                      label={STATUS.LOW.label}
                      help={STATUS.LOW.help}
                      value={stockData.summary.low}
                    />
                    <LegendRow
                      color={STATUS.SLOW.color}
                      label={STATUS.SLOW.label}
                      help={STATUS.SLOW.help}
                      value={stockData.summary.slow}
                    />
                    <LegendRow
                      color={STATUS.HEALTHY.color}
                      label={STATUS.HEALTHY.label}
                      help={STATUS.HEALTHY.help}
                      value={stockData.summary.healthy}
                    />
                    <LegendRow
                      color={STATUS.OUT_OF_STOCK.color}
                      label={STATUS.OUT_OF_STOCK.label}
                      help={STATUS.OUT_OF_STOCK.help}
                      value={stockData.summary.outOfStock}
                    />
                  </div>
                </div>
              </Panel>
            }
            right={
              <Panel title={t("Every product batch")} extra={stockFilter}>
                {phone ? (
                  <>
                    {stockCards(stockData.items)}
                    {phonePager(
                      stockData.meta,
                      stockPage,
                      STOCK_LIMIT,
                      (p) => {
                        setStockPage(p);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      },
                      "batches",
                    )}
                  </>
                ) : (
                  <Table<StockItem>
                    className="an-tbl-lg"
                    size="small"
                    rowKey="id"
                    columns={stockColumns}
                    dataSource={stockData.items}
                    loading={stockQ.isFetching}
                    tableLayout="fixed"
                    scroll={{ x: 1150 }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={t("No products match this filter")}
                        />
                      ),
                    }}
                    pagination={pagination(
                      stockData.meta,
                      stockPage,
                      STOCK_LIMIT,
                      setStockPage,
                      "batches",
                    )}
                  />
                )}
                <Typography.Text
                  type="secondary"
                  style={{ fontSize: 12, display: "block", marginTop: 8 }}>
                  {t("“Selling speed” is how many pieces sold per day since you bought the batch. “Will last” is the stock left divided by that speed. “Not sold yet” means there is nothing to estimate from.")}
                </Typography.Text>
              </Panel>
            }
          />
        </>
      )}
    </Section>
  );

  /* =================================== DUES TAB =================================== */
  const dueFilterEl = (
    <Segmented
      size="small"
      value={dueFilter}
      options={[
        { label: t("All dues"), value: "ALL" },
        { label: t("Call today (8+ days)"), value: "OVERDUE" },
      ]}
      onChange={(v) => {
        setDueFilter(String(v));
        setDuePage(1);
      }}
    />
  );

  const duesTab = (
    <Section>
      <TabIntro
        title={t("Customer dues")}
        text={t("Customers who bought on credit and have not paid yet. The older the due, the riskier it is, so call the oldest first.")}
        start={dueData?.startDate ?? startDate}
        end={dueData?.endDate ?? endDate}
      />
      {dueQ.error ? (
        <SectionError error={dueQ.error} onRetry={dueQ.refetch} />
      ) : dueQ.isLoading || !dueData ? (
        <div style={{ padding: phone ? `0 ${SIDE}px` : 0 }}>
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      ) : (
        <>
          <StatGrid cols={5}>
            <Stat
              label={t("Customers with dues")}
              value={`${dueData.summary.customerCount}`}
              color={token.colorTextTertiary}
            />
            <Stat
              label={t("Total unpaid")}
              mark
              value={money(dueData.summary.totalDue)}
              color={
                dueData.summary.totalDue > 0
                  ? token.colorWarning
                  : token.colorSuccess
              }
            />
            <Stat
              label={t("0–7 days")}
              mark
              value={money(dueData.summary.days0to7)}
              color={token.colorSuccess}
            />
            <Stat
              label={t("8–30 days")}
              mark
              value={money(dueData.summary.days8to30)}
              color={token.colorWarning}
            />
            <Stat
              label={t("30+ days")}
              mark
              value={money(dueData.summary.days30plus)}
              color={token.colorError}
            />
          </StatGrid>

          <Two
            ratio={[8, 16]}
            left={
              <Panel title={t("How old are the dues")}>
                {dueData.summary.totalDue === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t("No customer dues in this period")}
                  />
                ) : (
                  <BarsChart data={agingBars} />
                )}
              </Panel>
            }
            right={
              <Panel title={t("Who owes you")} extra={dueFilterEl}>
                {phone ? (
                  <>
                    {dueCards(dueData.customers)}
                    {phonePager(
                      dueData.meta,
                      duePage,
                      DUE_LIMIT,
                      (p) => {
                        setDuePage(p);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      },
                      "customers",
                    )}
                  </>
                ) : (
                  <Table<DueCustomer>
                    className="an-tbl-lg"
                    size="small"
                    rowKey="customerKey"
                    columns={dueColumns}
                    dataSource={dueData.customers}
                    loading={dueQ.isFetching}
                    tableLayout="fixed"
                    scroll={{ x: 1150 }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={t("No customer dues found")}
                        />
                      ),
                    }}
                    pagination={pagination(
                      dueData.meta,
                      duePage,
                      DUE_LIMIT,
                      setDuePage,
                      "customers",
                    )}
                  />
                )}
              </Panel>
            }
          />
        </>
      )}
    </Section>
  );

  /* ------------------------------ ফোনের তারিখ ফিল্টার ------------------------------ */
  // একসাথে রেঞ্জ-পিকার ছোট স্ক্রিনে আঁটে না, তাই শুরু ও শেষ আলাদা দুই বক্সে
  const isActivePreset = (v: [Dayjs, Dayjs]) =>
    range[0].isSame(v[0], "day") && range[1].isSame(v[1], "day");

  const phoneDateFilter = (
    <div style={{ display: "grid", gap: 10, padding: `0 ${SIDE}px` }}>
      <div
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("Start date")}
          </Typography.Text>
          <DatePicker
            style={{ width: "100%" }}
            allowClear={false}
            inputReadOnly
            value={range[0]}
            onChange={(d) => {
              if (!d) return;
              applyRange([d, range[1].isBefore(d, "day") ? d : range[1]]);
            }}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("End date")}
          </Typography.Text>
          <DatePicker
            style={{ width: "100%" }}
            allowClear={false}
            inputReadOnly
            value={range[1]}
            disabledDate={(d) => d.isBefore(range[0], "day")}
            onChange={(d) => {
              if (!d) return;
              applyRange([range[0], d]);
            }}
          />
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 8,
          overflowX: "auto",
          paddingBottom: 2,
        }}>
        {presets.map((p) => {
          const active = isActivePreset(p.value);
          return (
            <Tag.CheckableTag
              key={p.label}
              checked={active}
              onChange={() => applyRange(p.value)}
              style={{
                flexShrink: 0,
                marginInlineEnd: 0,
                padding: "3px 14px",
                borderRadius: 999,
                whiteSpace: "nowrap",
                border: `1px solid ${active ? token.colorPrimary : token.colorBorderSecondary}`,
              }}>
              {p.label}
            </Tag.CheckableTag>
          );
        })}
      </div>
    </div>
  );

  /* ------------------------------------- render ------------------------------------- */
  const stockAlerts = (st?.critical ?? 0) + (st?.low ?? 0);

  const tabs = (
    <Tabs
      activeKey={activeTab}
      onChange={onTabChange}
      size={phone ? "small" : "middle"}
      tabBarGutter={phone ? 18 : undefined}
      tabBarStyle={
        phone ? { margin: "0 0 10px", padding: `0 ${SIDE}px` } : undefined
      }
      items={[
        {
          key: "summary",
          label: (
            <span>
              <DashboardOutlined /> {t("Summary")}
              {notes.length > 0 && (
                <Badge
                  count={notes.length}
                  size="small"
                  style={{ marginLeft: 6 }}
                />
              )}
            </span>
          ),
          children: summaryTab,
        },
        {
          key: "money",
          label: (
            <span>
              <WalletOutlined /> {t("Money")}
              {(cs?.netCash ?? 0) < 0 && (
                <Badge dot style={{ marginLeft: 6 }} />
              )}
            </span>
          ),
          children: moneyTab,
        },
        {
          key: "stock",
          label: (
            <span>
              <InboxOutlined /> {t("Stock")}
              {stockAlerts > 0 && (
                <Badge
                  count={stockAlerts}
                  size="small"
                  style={{ marginLeft: 6 }}
                />
              )}
            </span>
          ),
          children: stockTab,
        },
        {
          key: "dues",
          label: (
            <span>
              <TeamOutlined /> {t("Dues")}
              {(du?.customerCount ?? 0) > 0 && (
                <Badge
                  count={du?.customerCount ?? 0}
                  size="small"
                  color="orange"
                  style={{ marginLeft: 6 }}
                />
              )}
            </span>
          ),
          children: duesTab,
        },
      ]}
    />
  );

  return (
    <LayCtx.Provider value={lay}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: phone ? 10 : 16,
          overflowX: "hidden",
        }}>
        {/* ডেক্সটপ টেবিল: রো-এর উচ্চতা ফিক্সড, রো কম থাকলেও টেবিল ও পেজিনেশন নড়বে না */}
        <style>{`
          .an-tbl-lg .ant-table-thead > tr > th,
          .an-tbl-sm .ant-table-thead > tr > th {
            height: ${HEAD_H}px;
            padding-top: 0 !important;
            padding-bottom: 0 !important;
          }
          .an-tbl-lg .ant-table-tbody > tr > td {
            height: ${ROW_LG}px;
            padding-top: 0 !important;
            padding-bottom: 0 !important;
          }
          .an-tbl-sm .ant-table-tbody > tr > td {
            height: ${ROW_SM}px;
            padding-top: 0 !important;
            padding-bottom: 0 !important;
          }
          .an-tbl-lg .ant-table-tbody > tr.ant-table-placeholder > td {
            height: ${ROW_LG * STOCK_LIMIT}px;
          }
          .an-tbl-sm .ant-table-tbody > tr.ant-table-placeholder > td {
            height: ${ROW_SM * CAT_LIMIT}px;
          }
          .an-tbl-lg .ant-table-content {
            min-height: ${HEAD_H + ROW_LG * STOCK_LIMIT}px;
          }
          .an-tbl-sm .ant-table-content {
            min-height: ${HEAD_H + ROW_SM * CAT_LIMIT}px;
          }
        `}</style>

        {/* ------------------------------ header + date filter ------------------------------ */}
        {phone ? (
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ padding: `0 ${SIDE}px` }}>
              <Typography.Title level={4} style={{ margin: 0 }}>
                {t("Business analysis")}
              </Typography.Title>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                {t("Showing {{start}} to {{end}}", {
                  start: fmtDate(startDate),
                  end: fmtDate(endDate),
                })}
              </Typography.Text>
            </div>
            {phoneDateFilter}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}>
            <div>
              <Typography.Title level={4} style={{ margin: 0 }}>
                {t("Business analysis")}
              </Typography.Title>
              <Typography.Text type="secondary">
                {t("Showing {{start}} to {{end}}. Pick another period on the right.", {
                  start: fmtDate(startDate),
                  end: fmtDate(endDate),
                })}
              </Typography.Text>
            </div>
            <RangePicker
              allowClear={false}
              presets={presets}
              value={range}
              style={{ width: "100%", maxWidth: 320 }}
              onChange={(v) => {
                if (v?.[0] && v?.[1]) applyRange([v[0], v[1]]);
              }}
            />
          </div>
        )}

        {/* ----------------------------------- always-visible summary ----------------------------------- */}
        {overviewQ.error ? null : (
          <StatGrid cols={4}>
            <Stat
              label={t("Total sales")}
              value={money(cs?.sales)}
              sub={t("From {{count}} {{unit}}", {
                count: cs?.invoiceCount ?? 0,
                unit: t(plural(cs?.invoiceCount ?? 0, "invoice", "invoices")),
              })}
              color={token.colorPrimary}
              loading={overviewQ.isLoading}
            />
            <Stat
              label={t("Net cash")}
              mark
              value={money(cs?.netCash)}
              sub={t("Cash received minus cash out")}
              color={
                (cs?.netCash ?? 0) >= 0 ? token.colorSuccess : token.colorError
              }
              loading={overviewQ.isLoading}
            />
            <Stat
              label={t("Customers owe you")}
              mark
              value={money(du?.totalDue)}
              sub={t("{{count}} {{unit}}", {
                count: du?.customerCount ?? 0,
                unit: t(plural(du?.customerCount ?? 0, "customer", "customers")),
              })}
              color={
                (du?.totalDue ?? 0) > 0
                  ? token.colorWarning
                  : token.colorSuccess
              }
              loading={overviewQ.isLoading}
            />
            <Stat
              label={t("Goods in stock")}
              value={money(st?.totalStockValue)}
              sub={t("{{count}} product {{unit}}", {
                count: st?.totalBatches ?? 0,
                unit: t(plural(st?.totalBatches ?? 0, "batch", "batches")),
              })}
              color={token.colorPrimary}
              loading={overviewQ.isLoading}
            />
          </StatGrid>
        )}

        {/* ------------------------------------------ tabs ------------------------------------------ */}
        {phone ? tabs : <Card size="small">{tabs}</Card>}
      </div>
    </LayCtx.Provider>
  );
};

const Analysis = () => {
  const isDark = useIsDark();

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: "#4f46e5",
          colorInfo: "#4f46e5",
          colorLink: "#4f46e5",
          colorTextLightSolid: "#ffffff",
        },
      }}>
      <AnalysisContent />
    </ConfigProvider>
  );
};

export default Analysis;