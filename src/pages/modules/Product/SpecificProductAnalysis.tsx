import { useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import dayjs, { Dayjs } from "dayjs";
import {
  Alert,
  Button,
  DatePicker,
  Dropdown,
  Empty,
  Grid,
  Progress,
  Segmented,
  Skeleton,
  Space,
  Tooltip as AntTooltip,
  Typography,
  message,
  theme,
} from "antd";
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DownloadOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useGetSpecificProductAnalysisQuery } from "../../../redux/features/productApi";
import ErrorPage from "../../../components/Error/ErrorPage";

const { Text } = Typography;
const { RangePicker } = DatePicker;


const PAGE = 1;
const LIMIT = 31;
const PAGE_H = "calc(100vh - 32px)";


interface SeriesPoint {
  label: string;
  orders: number;
  units: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
}

interface DayHighlight {
  date: string;
  units: number;
  profit: number;
}

type ProductStatus =
  | "ACTIVE"
  | "SLOW"
  | "STAGNANT"
  | "NO_SALES"
  | "OUT_OF_STOCK";

interface PageInfo {
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface AnalysisData {
  range: { startDate: string; endDate: string; totalDays: number };
  pagination?: {
    page: number;
    limit: number;
    daily: PageInfo;
    monthly: PageInfo;
  };
  product: {
    name: string;
    buyingPrice: number;
    purchasedQuantity: number;
    totalInvestment: number;
    createdAt: string;
    updatedAt: string;
  };
  hasSalesInRange: boolean;
  stock: {
    remaining: number;
    stockValue: number;
    sellThroughRate: number;
    estimatedDaysLeft: number | null;
  };
  periodSummary: {
    orders: number;
    unitsSold: number;
    revenue: number;
    cost: number;
    profit: number;
    profitMargin: number;
    markup: number;
    profitPerUnit: number;
    avgSellingPrice: number;
    minSellingPrice: number;
    maxSellingPrice: number;
    avgUnitsPerDay: number;
    activeSellingDays: number;
    inactiveDays: number;
    bestSellingDay?: DayHighlight;
    mostProfitableDay?: DayHighlight;
    growthVsPreviousPeriod: { revenue: number; profit: number };
  };
  lifetimeSummary: {
    orders: number;
    unitsSold: number;
    revenue: number;
    cost: number;
    profit: number;
    profitMargin: number;
    firstSaleDate?: string;
    lastSaleDate?: string;
    daysSinceCreated: number;
    daysSinceLastSale?: number | null;
    activeSellingDays: number;
    inactiveDays: number;
    status: ProductStatus;
  };
  charts: {
    daily: SeriesPoint[]; // newest first (descending)
    monthly: SeriesPoint[]; // newest first (descending)
    yearly: SeriesPoint[]; // newest first (descending)
  };
}

type ChartView = "Daily" | "Monthly" | "Yearly";
type Metric = "Sales" | "Units" | "Margin";

/* ------------------------------------------------------------------ */
/* Formatters                                                          */
/* ------------------------------------------------------------------ */
const numberFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const money = (n?: number | null) => `৳${numberFmt.format(n ?? 0)}`;
const num = (n?: number | null) => numberFmt.format(n ?? 0);
const percent = (n?: number | null) => `${numberFmt.format(n ?? 0)}%`;
const fmtDate = (d?: string) => (d ? dayjs(d).format("DD MMM YYYY") : "—");

const STATUS_META: Record<
  ProductStatus,
  { tone: Tone; label: string; hint: string }
> = {
  ACTIVE: {
    tone: "green",
    label: "Selling actively",
    hint: "Sold within the last 7 days",
  },
  SLOW: {
    tone: "yellow",
    label: "Slow moving",
    hint: "Last sale was 8–30 days ago",
  },
  STAGNANT: {
    tone: "red",
    label: "Not selling",
    hint: "No sale in over 30 days",
  },
  NO_SALES: {
    tone: "gray",
    label: "No sales yet",
    hint: "This product has never been sold",
  },
  OUT_OF_STOCK: {
    tone: "red",
    label: "Out of stock",
    hint: "All purchased units are sold",
  },
};

type Tone = "green" | "red" | "yellow" | "blue" | "gray";

const defaultRange = (): [Dayjs, Dayjs] => [
  dayjs().subtract(29, "day"),
  dayjs(),
];

const sumRows = (rows: readonly SeriesPoint[]) => {
  const t = rows.reduce(
    (a, r) => ({
      orders: a.orders + r.orders,
      units: a.units + r.units,
      revenue: a.revenue + r.revenue,
      cost: a.cost + r.cost,
      profit: a.profit + r.profit,
    }),
    { orders: 0, units: 0, revenue: 0, cost: 0, profit: 0 },
  );
  return {
    ...t,
    margin: t.revenue ? Number(((t.profit / t.revenue) * 100).toFixed(2)) : 0,
  };
};

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */
const useTones = () => {
  const { token } = theme.useToken();
  const tones: Record<Tone, string> = {
    green: token.colorSuccess,
    red: token.colorError,
    yellow: token.colorWarning,
    blue: token.colorPrimary,
    gray: token.colorTextQuaternary,
  };
  return tones;
};

/** The small coloured marker (the only colour used besides charts) */
const Dot = ({ tone, size = 8 }: { tone: Tone; size?: number }) => {
  const tones = useTones();
  return (
    <span
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        background: tones[tone],
        flexShrink: 0,
      }}
    />
  );
};

const Growth = ({ value }: { value: number }) => {
  const { t } = useTranslation();
  const up = value >= 0;
  return (
    <span
      style={{
        fontSize: 12,
        color: up ? "#16a34a" : "#dc2626",
        whiteSpace: "nowrap",
      }}>
      {up ? <ArrowUpOutlined /> : <ArrowDownOutlined />}{" "}
      {numberFmt.format(Math.abs(value))}% {t("vs previous")}
    </span>
  );
};

/** Bordered panel with a small title row */
const Panel = ({
  title,
  extra,
  children,
  style,
  bodyStyle,
}: {
  title?: React.ReactNode;
  extra?: React.ReactNode;
  children: React.ReactNode;
  style?: React.CSSProperties;
  bodyStyle?: React.CSSProperties;
}) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  return (
    <div
      style={{
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 8,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        minWidth: 0,
        ...style,
      }}>
      {(title || extra) && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
          }}>
          <Text strong style={{ fontSize: 14 }}>
            {typeof title === "string" ? t(title) : title}
          </Text>
          {extra}
        </div>
      )}
      <div style={{ padding: 12, flex: 1, minHeight: 0, ...bodyStyle }}>
        {children}
      </div>
    </div>
  );
};

/** One line: label on the left, value on the right, optional marker */
const InfoRow = ({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone?: Tone;
}) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8,
        padding: "5px 0",
        borderBottom: `1px dashed ${token.colorBorderSecondary}`,
        fontSize: 13,
      }}>
      <Text type="secondary">{t(label)}</Text>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          fontWeight: 500,
        }}>
        {tone && <Dot tone={tone} size={7} />}
        {value}
      </span>
    </div>
  );
};

interface KpiProps {
  title: string;
  value: string;
  tone: Tone;
  hint?: string;
  footer?: React.ReactNode;
}

const Kpi = ({ title, value, tone, hint, footer }: KpiProps) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  return (
    <div
      style={{
        padding: "10px 12px",
        borderRight: `1px solid ${token.colorBorderSecondary}`,
        minWidth: 0,
      }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 12.5,
          color: token.colorTextSecondary,
        }}>
        <Dot tone={tone} size={7} />
        <span
          style={{
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}>
          {t(title)}
        </span>
        {hint && (
          <AntTooltip title={hint ? t(hint) : undefined}>
            <InfoCircleOutlined style={{ fontSize: 10, opacity: 0.5 }} />
          </AntTooltip>
        )}
      </div>
      <div
        style={{
          fontSize: 20,
          fontWeight: 700,
          lineHeight: 1.3,
          marginTop: 2,
        }}>
        {value}
      </div>
      <div
        style={{
          fontSize: 12,
          minHeight: 16,
          color: token.colorTextSecondary,
        }}>
        {footer}
      </div>
    </div>
  );
};

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    color: string;
    dataKey: string;
  }>;
  label?: string;
  view: ChartView;
}

const ChartTooltip = ({ active, payload, label, view }: ChartTooltipProps) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  if (!active || !payload?.length) return null;
  const title =
    view === "Daily"
      ? fmtDate(label)
      : view === "Monthly"
        ? dayjs(label).format("MMMM YYYY")
        : label;
  return (
    <div
      style={{
        background: token.colorBgElevated,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 8,
        padding: "8px 10px",
        boxShadow: token.boxShadowSecondary,
        minWidth: 160,
      }}>
      <Text strong>{title}</Text>
      {payload.map((p) => (
        <div
          key={p.dataKey}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            marginTop: 3,
          }}>
          <span style={{ color: p.color }}>● {t(p.name)}</span>
          <Text strong>
            {["revenue", "cost", "profit"].includes(p.dataKey)
              ? money(p.value)
              : p.dataKey === "margin"
                ? percent(p.value)
                : num(p.value)}
          </Text>
        </div>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
const SpecificProductAnalysis = () => {
  const { t } = useTranslation();
  const { productId } = useParams();
  const { token } = theme.useToken();
  const tones = useTones();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const isWide = !!screens.xl; // one-screen dashboard layout only on large screens

  const [range, setRange] = useState<[Dayjs, Dayjs]>(defaultRange);
  const [view, setView] = useState<ChartView>("Daily");
  const [metric, setMetric] = useState<Metric>("Sales");
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const params = useMemo(
    () => ({
      startDate: range[0].format("YYYY-MM-DD"),
      endDate: range[1].format("YYYY-MM-DD"),
      page: PAGE,
      limit: LIMIT,
    }),
    [range],
  );

  const { data, isLoading, isFetching, isError, error } =
    useGetSpecificProductAnalysisQuery(
      { productId: productId || "", params },
      { skip: !productId },
    );

  const analysis: AnalysisData | undefined = data?.data;

  // The API sends newest first. Table keeps that order; charts need oldest → newest.
  const rowsDesc: SeriesPoint[] = useMemo(() => {
    if (!analysis) return [];
    return view === "Daily"
      ? analysis.charts.daily
      : view === "Monthly"
        ? analysis.charts.monthly
        : analysis.charts.yearly;
  }, [analysis, view]);

  const rowsAsc: SeriesPoint[] = useMemo(
    () => [...rowsDesc].reverse(),
    [rowsDesc],
  );

  if (isError && error) return <ErrorPage error={error} />;

  const fill = isWide && !exporting; // fixed one-screen layout (off while exporting so nothing is cut)

  const tickFormatter = (v: string) =>
    view === "Daily"
      ? dayjs(v).format("DD MMM")
      : view === "Monthly"
        ? dayjs(v).format("MMM YY")
        : v;

  const rowLabel = (v: string) =>
    view === "Daily"
      ? dayjs(v).format("DD MMM YYYY")
      : view === "Monthly"
        ? dayjs(v).format("MMM YYYY")
        : v;

  /* ---------- Download (PNG / PDF) ---------- */
  const downloadReport = async (type: "png" | "pdf") => {
    if (!reportRef.current || !analysis) return;
    setExporting(type);
    try {
      await new Promise((r) => setTimeout(r, 1000)); // let the full layout render and charts settle
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        backgroundColor: token.colorBgLayout,
        useCORS: true,
        ignoreElements: (el) => el.classList?.contains("no-export"),
      });
      const safeName = analysis.product.name.replace(/[^\w-]+/g, "_");
      const fileName = `${safeName}_health_report_${dayjs().format("YYYY-MM-DD")}`;

      if (type === "png") {
        const link = document.createElement("a");
        link.download = `${fileName}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      } else {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF("p", "mm", "a4");
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const imgH = (canvas.height * pageW) / canvas.width;
        const img = canvas.toDataURL("image/png");
        let left = imgH;
        let y = 0;
        pdf.addImage(img, "PNG", 0, y, pageW, imgH);
        left -= pageH;
        while (left > 0) {
          y -= pageH;
          pdf.addPage();
          pdf.addImage(img, "PNG", 0, y, pageW, imgH);
          left -= pageH;
        }
        pdf.save(`${fileName}.pdf`);
      }
      message.success(t("Report downloaded"));
    } catch (e) {
      console.error(e);
      message.error(t("Could not create the report. Please try again."));
    } finally {
      setExporting(null);
    }
  };

  const downloadButton = (
    <Dropdown
      disabled={!analysis}
      menu={{
        items: [
          { key: "pdf", icon: <FilePdfOutlined />, label: t("Download as PDF") },
          { key: "png", icon: <FileImageOutlined />, label: t("Download as PNG") },
        ],
        onClick: ({ key }) => downloadReport(key as "png" | "pdf"),
      }}>
      <Button type="primary" icon={<DownloadOutlined />} loading={!!exporting}>
        {exporting ? t("Preparing…") : t("Download")}
      </Button>
    </Dropdown>
  );

  /* ---------- Header ---------- */
  const status = analysis ? STATUS_META[analysis.lifetimeSummary.status] : null;

  const header = (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        flexWrap: "wrap",
        gap: 10,
        flexShrink: 0,
      }}>
      <div style={{ minWidth: 0 }}>
        <Space align="center" size={10} wrap>
          <Typography.Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>
            {analysis?.product.name ?? t("Product analysis")}
          </Typography.Title>
          {status && analysis && (
            <AntTooltip title={t(status.hint)}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "2px 10px",
                  border: `1px solid ${token.colorBorder}`,
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 500,
                }}>
                <Dot tone={status.tone} /> {t(status.label)}
              </span>
            </AntTooltip>
          )}
        </Space>
        <div>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {analysis
              ? t("{{start}} to {{end}} · {{days}} days · Buying price {{price}} · Added {{added}}", {
                  start: fmtDate(analysis.range.startDate),
                  end: fmtDate(analysis.range.endDate),
                  days: analysis.range.totalDays,
                  price: money(analysis.product.buyingPrice),
                  added: fmtDate(analysis.product.createdAt),
                })
              : t("Product ID: {{id}}", { id: productId })}
          </Text>
        </div>
      </div>

      <div
        className="no-export"
        style={{
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          alignItems: isMobile ? "stretch" : "center",
          gap: 8,
          width: isMobile ? "100%" : "auto",
        }}>
        <RangePicker
          allowClear={false}
          value={range}
          onChange={(v) => v?.[0] && v?.[1] && setRange([v[0], v[1]])}
          disabledDate={(d) => d.isAfter(dayjs(), "day")}
          style={{ width: isMobile ? "100%" : undefined }}
          presets={[
            {
              label: t("Last 7 days"),
              value: [dayjs().subtract(6, "day"), dayjs()],
            },
            {
              label: t("Last 30 days"),
              value: [dayjs().subtract(29, "day"), dayjs()],
            },
            {
              label: t("Last 90 days"),
              value: [dayjs().subtract(89, "day"), dayjs()],
            },
            { label: t("This month"), value: [dayjs().startOf("month"), dayjs()] },
            { label: t("This year"), value: [dayjs().startOf("year"), dayjs()] },
          ]}
        />
        {downloadButton}
        {!isMobile && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {isFetching ? t("Updating…") : ""}
          </Text>
        )}
      </div>
    </div>
  );

  const shell = (children: React.ReactNode) => (
    <div style={{ padding: isMobile ? 8 : 16 }}>
      <div
        ref={reportRef}
        style={{
          height: fill ? PAGE_H : "auto",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          padding: exporting ? 12 : 0,
          background: exporting ? token.colorBgLayout : undefined,
        }}>
        {children}
      </div>
    </div>
  );

  /* ---------- Loading ---------- */
  if (isLoading || !analysis) {
    return shell(
      <>
        {header}
        <Panel>
          <Skeleton active paragraph={{ rows: 10 }} />
        </Panel>
      </>,
    );
  }

  const { product, stock, periodSummary: p, lifetimeSummary: life } = analysis;

  const stockTone: Tone =
    stock.remaining === 0
      ? "red"
      : stock.sellThroughRate >= 75
        ? "yellow"
        : "blue";
  const profitTone: Tone =
    p.profit < 0 ? "red" : p.profit > 0 ? "green" : "gray";
  const sellingRatio = analysis.range.totalDays
    ? p.activeSellingDays / analysis.range.totalDays
    : 0;

  const dailyInfo = analysis.pagination?.daily;
  const monthlyInfo = analysis.pagination?.monthly;
  const info =
    view === "Daily" ? dailyInfo : view === "Monthly" ? monthlyInfo : undefined;
  const truncated = !!info && info.total > rowsDesc.length;

  const totals = sumRows(rowsDesc);

  /* ---------- Chart ---------- */
  const axis = { fill: token.colorTextSecondary, fontSize: 12 };
  const grid = (
    <CartesianGrid
      strokeDasharray="3 3"
      stroke={token.colorBorderSecondary}
      vertical={false}
    />
  );
  const showDots = rowsAsc.length <= 31;
  const chartH = fill ? "100%" : isMobile ? 220 : 280;

  const chart = (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart
        data={rowsAsc}
        margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        {grid}
        <XAxis
          dataKey="label"
          tickFormatter={tickFormatter}
          tick={axis}
          tickLine={false}
          axisLine={{ stroke: token.colorBorder }}
          minTickGap={24}
        />
        {metric === "Sales" && (
          <YAxis
            tickFormatter={(v) => `৳${numberFmt.format(v)}`}
            tick={axis}
            tickLine={false}
            axisLine={false}
            width={isMobile ? 56 : 72}
          />
        )}
        {metric === "Units" && (
          <YAxis
            allowDecimals={false}
            tick={axis}
            tickLine={false}
            axisLine={false}
            width={40}
          />
        )}
        {metric === "Margin" && (
          <YAxis
            tickFormatter={(v) => `${v}%`}
            tick={axis}
            tickLine={false}
            axisLine={false}
            width={48}
          />
        )}
        <Tooltip
          content={<ChartTooltip view={view} />}
          cursor={{ fill: token.colorFillTertiary }}
        />
        <Legend iconType="circle" />

        {metric === "Sales" && (
          <>
            <Bar
              dataKey="revenue"
              name={t("Revenue")}
              fill={token.colorText}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            <Bar
              dataKey="cost"
              name={t("Cost")}
              fill={token.colorTextQuaternary}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            <Line
              type="monotone"
              dataKey="profit"
              name={t("Profit")}
              stroke={tones.green}
              strokeWidth={2.5}
              dot={showDots ? { r: 3 } : false}
            />
          </>
        )}
        {metric === "Units" && (
          <>
            <Bar
              dataKey="units"
              name={t("Units")}
              fill={token.colorText}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            <Line
              type="monotone"
              dataKey="orders"
              name={t("Orders")}
              stroke={tones.blue}
              strokeWidth={2.5}
              dot={showDots ? { r: 3 } : false}
            />
          </>
        )}
        {metric === "Margin" && (
          <>
            <ReferenceLine y={0} stroke={tones.red} strokeDasharray="4 4" />
            <Line
              type="monotone"
              dataKey="margin"
              name={t("Margin")}
              stroke={tones.blue}
              strokeWidth={2.5}
              dot={showDots ? { r: 3 } : false}
            />
          </>
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );

  /* ---------- Breakdown table (custom, sticky header + total) ---------- */
  const th: React.CSSProperties = {
    position: "sticky",
    top: 0,
    background: token.colorBgContainer,
    padding: "6px 10px",
    textAlign: "right",
    fontWeight: 600,
    fontSize: 12.5,
    color: token.colorTextSecondary,
    borderBottom: `1px solid ${token.colorBorder}`,
    whiteSpace: "nowrap",
    zIndex: 1,
  };
  const td: React.CSSProperties = {
    padding: "6px 10px",
    textAlign: "right",
    fontSize: 13,
    borderBottom: `1px solid ${token.colorBorderSecondary}`,
    whiteSpace: "nowrap",
  };
  const profitColor = (v: number) =>
    v > 0 ? tones.green : v < 0 ? tones.red : token.colorTextSecondary;
  const marginTone = (v: number): Tone =>
    v > 0 ? "green" : v < 0 ? "red" : "gray";

  const breakdown = (
    <div
      style={{
        height: fill ? "100%" : undefined,
        maxHeight: fill || exporting ? undefined : 420,
        overflow: fill || !exporting ? "auto" : "visible",
      }}>
      {rowsDesc.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t("No data for this view")}
        />
      ) : (
        <table
          style={{
            width: "100%",
            borderCollapse: "separate",
            borderSpacing: 0,
            minWidth: 600,
          }}>
          <thead>
            <tr>
              <th style={{ ...th, textAlign: "left" }}>
                {view === "Daily"
                    ? t("Date")
                  : view === "Monthly"
                    ? t("Month")
                    : t("Year")}
              </th>
                  <th style={th}>{t("Orders")}</th>
                  <th style={th}>{t("Units")}</th>
                  <th style={th}>{t("Revenue")}</th>
                  <th style={th}>{t("Cost")}</th>
                  <th style={th}>{t("Profit")}</th>
                  <th style={th}>{t("Margin")}</th>
            </tr>
          </thead>
          <tbody>
            {rowsDesc.map((r, i) => (
              <tr key={r.label} style={{ opacity: r.orders === 0 ? 0.45 : 1 }}>
                <td style={{ ...td, textAlign: "left", fontWeight: 500 }}>
                  {rowLabel(r.label)}
                  {i === 0 && (
                    <span
                      style={{
                        marginLeft: 6,
                        fontSize: 11,
                        color: tones.blue,
                      }}>
                      ● {t("latest")}
                    </span>
                  )}
                </td>
                <td style={td}>{num(r.orders)}</td>
                <td style={td}>{num(r.units)}</td>
                <td style={td}>{money(r.revenue)}</td>
                <td style={td}>{money(r.cost)}</td>
                <td
                  style={{
                    ...td,
                    color: profitColor(r.profit),
                    fontWeight: 600,
                  }}>
                  {money(r.profit)}
                </td>
                <td style={td}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}>
                    <Dot tone={marginTone(r.margin)} size={7} />
                    {percent(r.margin)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              {[
                "Total",
                num(totals.orders),
                num(totals.units),
                money(totals.revenue),
                money(totals.cost),
                money(totals.profit),
                percent(totals.margin),
              ].map((v, i) => (
                <td
                  key={i}
                  style={{
                    ...td,
                    textAlign: i === 0 ? "left" : "right",
                    fontWeight: 700,
                    position: "sticky",
                    bottom: 0,
                    background: token.colorBgContainer,
                    borderTop: `1px solid ${token.colorBorder}`,
                    borderBottom: "none",
                    color: i === 5 ? profitColor(totals.profit) : undefined,
                  }}>
                  {v}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );

  /* ---------- KPI strip ---------- */
  const kpiCols = isWide ? 8 : isMobile ? 2 : 4;

  const kpiStrip = (
    <Panel
      bodyStyle={{ padding: 0, overflow: "hidden" }}
      style={{ flexShrink: 0 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${kpiCols}, minmax(0, 1fr))`,
        }}>
        <Kpi
          title={t("Revenue")}
          tone="blue"
          value={money(p.revenue)}
          hint={t("Total selling amount")}
          footer={<Growth value={p.growthVsPreviousPeriod.revenue} />}
        />
        <Kpi
          title={t("Profit")}
          tone={profitTone}
          value={money(p.profit)}
          hint={t("Revenue minus buying cost")}
          footer={<Growth value={p.growthVsPreviousPeriod.profit} />}
        />
        <Kpi
          title={t("Profit margin")}
          tone={marginTone(p.profitMargin)}
          value={percent(p.profitMargin)}
          hint="Profit ÷ revenue"
          footer={`${t("Markup")} ${percent(p.markup)}`}
        />
        <Kpi
          title={t("Units sold")}
          tone="blue"
          value={num(p.unitsSold)}
          footer={t("{{orders}} orders · {{units}}/day", {
            orders: num(p.orders),
            units: num(p.avgUnitsPerDay),
          })}
        />
        <Kpi
          title={t("Cost of goods")}
          tone="gray"
          value={money(p.cost)}
          footer={t("Buying {{price}}/unit", { price: money(product.buyingPrice) })}
        />
        <Kpi
          title={t("Profit per unit")}
          tone={p.profitPerUnit < 0 ? "red" : "green"}
          value={money(p.profitPerUnit)}
        />
        <Kpi
          title={t("Avg selling price")}
          tone="blue"
          value={money(p.avgSellingPrice)}
          footer={`${money(p.minSellingPrice)} – ${money(p.maxSellingPrice)}`}
        />
        <Kpi
          title={t("Selling days")}
          tone={
            sellingRatio >= 0.5
              ? "green"
              : sellingRatio >= 0.2
                ? "yellow"
                : "red"
          }
          value={`${p.activeSellingDays} / ${analysis.range.totalDays}`}
          footer={t("{{count}} days without a sale", { count: p.inactiveDays })}
        />
      </div>
    </Panel>
  );

  /* ---------- Left column ---------- */
  const leftColumn = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        minHeight: 0,
        overflowY: fill ? "auto" : "visible",
        width: "100%",
      }}>
      <Panel
        title={t("Stock")}
        extra={<Dot tone={stockTone} />}
        style={{ flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Progress
            type="dashboard"
            size={92}
            percent={Math.min(stock.sellThroughRate, 100)}
            strokeColor={tones[stockTone]}
            format={(v) => (
              <div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  {percent(v)}
                </div>
                <div style={{ fontSize: 11, opacity: 0.65 }}>{t("sold")}</div>
              </div>
            )}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <InfoRow
              label={t("In stock")}
              value={`${num(stock.remaining)} / ${num(product.purchasedQuantity)}`}
              tone={stock.remaining === 0 ? "red" : undefined}
            />
            <InfoRow label={t("Stock value")} value={money(stock.stockValue)} />
            <InfoRow label={t("Invested")} value={money(product.totalInvestment)} />
            <InfoRow
              label={t("Lasts about")}
              value={
                stock.estimatedDaysLeft === null
                  ? t("No data")
                  : t("{{count}} days", { count: num(stock.estimatedDaysLeft) })
              }
            />
          </div>
        </div>
        {stock.remaining === 0 && (
          <Alert
            type="error"
            showIcon
            style={{ marginTop: 8 }}
            message={t("Out of stock. Restock to keep selling.")}
          />
        )}
      </Panel>

      <Panel title={t("Best days in this period")} style={{ flexShrink: 0 }}>
        {p.bestSellingDay || p.mostProfitableDay ? (
          <>
            <InfoRow
              label={t("Most units")}
              tone="blue"
              value={
                p.bestSellingDay
                  ? t("{{count}} units · {{date}}", { count: num(p.bestSellingDay.units), date: fmtDate(p.bestSellingDay.date) })
                  : "—"
              }
            />
            <InfoRow
              label={t("Highest profit")}
              tone="green"
              value={
                p.mostProfitableDay
                  ? `${money(p.mostProfitableDay.profit)} · ${fmtDate(p.mostProfitableDay.date)}`
                  : "—"
              }
            />
          </>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t("No sales in this period")}
          />
        )}
      </Panel>

      <Panel
        title={t("Lifetime performance")}
        style={{ flex: fill ? "1 1 auto" : "0 0 auto" }}>
        <InfoRow
          label={t("Total revenue")}
          value={money(life.revenue)}
          tone="blue"
        />
        <InfoRow
          label={t("Total profit")}
          value={money(life.profit)}
          tone={life.profit < 0 ? "red" : "green"}
        />
        <InfoRow label={t("Overall margin")} value={percent(life.profitMargin)} />
        <InfoRow
          label={t("Units sold / orders")}
          value={`${num(life.unitsSold)} / ${num(life.orders)}`}
        />
        <InfoRow label={t("Total cost")} value={money(life.cost)} />
        <InfoRow label={t("First sale")} value={fmtDate(life.firstSaleDate)} />
        <InfoRow
          label={t("Last sale")}
          value={fmtDate(life.lastSaleDate)}
          tone={
            life.daysSinceLastSale == null
              ? "gray"
              : life.daysSinceLastSale <= 7
                ? "green"
                : life.daysSinceLastSale <= 30
                  ? "yellow"
                  : "red"
          }
        />
        <InfoRow
          label={t("Days since last sale")}
          value={
            life.daysSinceLastSale == null
              ? "—"
              : t("{{count}} days", { count: life.daysSinceLastSale })
          }
        />
        <InfoRow
          label={t("Days with / without sale")}
          value={`${life.activeSellingDays} / ${life.inactiveDays}`}
        />
        <InfoRow label={t("Days on sale")} value={life.daysSinceCreated} />
        <InfoRow label={t("Last updated")} value={fmtDate(product.updatedAt)} />
      </Panel>
    </div>
  );

  /* ---------- Right column ---------- */
  const rightColumn = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        minHeight: 0,
        minWidth: 0,
      }}>
      <Panel
        title={t("Sales trend")}
        style={{ flex: fill ? "1 1 0" : "0 0 auto" }}
        bodyStyle={{ padding: "8px 8px 4px" }}
        extra={
          <div
            className="no-export"
            style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Segmented<Metric>
              size="small"
              options={(["Sales", "Units", "Margin"] as const).map((value) => ({
                label: t(value),
                value,
              }))}
              value={metric}
              onChange={setMetric}
            />
            <Segmented<ChartView>
              size="small"
              options={(["Daily", "Monthly", "Yearly"] as const).map((value) => ({
                label: t(value),
                value,
              }))}
              value={view}
              onChange={setView}
            />
          </div>
        }>
        {rowsAsc.length === 0 ? (
          <Empty description={t("No data for this view")} />
        ) : (
          <div style={{ width: "100%", height: chartH }}>{chart}</div>
        )}
      </Panel>

      <Panel
        title={t("{{view}} breakdown (newest first)", { view: t(view) })}
        style={{ flex: fill ? "1 1 0" : "0 0 auto" }}
        bodyStyle={{ padding: 0, overflow: "hidden" }}
        extra={
          truncated ? (
            <Text type="secondary" style={{ fontSize: 12 }}>
              <Dot tone="yellow" size={7} /> {t("Showing latest {{shown}} of {{total}}", {
                shown: rowsDesc.length,
                total: info?.total,
              })}
            </Text>
          ) : undefined
        }>
        {breakdown}
      </Panel>
    </div>
  );

  return shell(
    <>
      {header}

      {!analysis.hasSalesInRange && (
        <Alert
          type="info"
          showIcon
          style={{ flexShrink: 0 }}
          message={t("No sales in the selected dates")}
          description={
            life.firstSaleDate
              ? t("This product sold between {{start}} and {{end}}. Choose a range that includes those dates to see period figures.", {
                  start: fmtDate(life.firstSaleDate),
                  end: fmtDate(life.lastSaleDate),
                })
              : t("This product has not been sold yet.")
          }
        />
      )}

      {kpiStrip}

      <div
        style={{
          flex: fill ? "1 1 0" : "0 0 auto",
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: isWide
            ? "340px minmax(0, 1fr)"
            : "minmax(0, 1fr)",
          gap: 10,
        }}>
        {leftColumn}
        {rightColumn}
      </div>
    </>,
  );
};

export default SpecificProductAnalysis;
