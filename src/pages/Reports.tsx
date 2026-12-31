import React, { createContext, useContext, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  ConfigProvider,
  DatePicker,
  Dropdown,
  Empty,
  Grid,
  message,
  Progress,
  Spin,
  Table,
  Tag,
} from "antd";
import {
  DownloadOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toJpeg, toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { useMyFinancialReportQuery } from "../redux/features/transactionApi";
import ErrorPage from "../components/Error/ErrorPage";

const { RangePicker } = DatePicker;

/* ---------- রং: বেস কালো-সাদা-ধূসর। নীল/লাল/অ্যাম্বার শুধু অর্থবোধক মার্কার হিসেবে ---------- */
const C = {
  INK: "var(--app-text)",
  MUTED: "var(--app-muted)",
  LINE: "var(--app-border)",
  TRACK: "var(--app-surface-muted)",
  BLUE: "#1677ff", // ভালো / লাভ / পেইড / ক্রেডিট
  BLUE_BG: "var(--app-blue-surface)",
  RED: "#ff4d4f", // লোকসান / বকেয়া / খরচ / ডেবিট
  RED_BG: "var(--app-red-surface)",
  AMBER: "#faad14", // মাঝামাঝি: বাকি / স্টকে আছে / রিটার্ন
  GRAY: "var(--app-muted)",
};
const GRAYS = [
  "var(--app-chart-gray-1)",
  "var(--app-chart-gray-2)",
  "var(--app-chart-gray-3)",
  "var(--app-chart-gray-4)",
  "var(--app-chart-gray-5)",
  "var(--app-chart-gray-6)",
  "var(--app-chart-gray-7)",
  "var(--app-chart-gray-8)",
];
// খরচের ডোনাটের জন্য লাল শেড
const REDS = [
  "#cf1322",
  "#f5222d",
  "#ff4d4f",
  "#ff7875",
  "#ffa39e",
  "#ffccc7",
  "#ffd8d6",
  "#ffe7e6",
];
// পেমেন্ট মাধ্যমের ডোনাটের জন্য নীল শেড
const BLUES = ["#0958d9", "#1677ff", "#4096ff", "#69b1ff", "#91caff", "#bae0ff"];

// ফোনে বাম-ডানে ফাঁকা। 0 দিলে পুরো স্ক্রিন জুড়ে যাবে
const SIDE = 12;

const fmt = (n?: number) =>
  `৳${Number(n ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const num = (n?: number) => Number(n ?? 0).toLocaleString("en-US");
const pct = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
const compact = (n: number) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);

const dot = (color: string): React.CSSProperties => ({
  width: 8,
  height: 8,
  borderRadius: "50%",
  background: color,
  display: "inline-block",
  flexShrink: 0,
});

const EXPENSE_LABELS: Record<string, string> = {
  SALARY_AND_WAGES: "Salaries and wages",
  FACTORY_RENT: "Factory rent",
  OFFICE_RENT: "Office rent",
  UTILITIES: "Utilities",
  MAINTENANCE_AND_REPAIR: "Maintenance and repair",
  TRANSPORTATION: "Transportation",
  OFFICE_SUPPLIES: "Office supplies",
  MARKETING_AND_SALES: "Marketing and sales",
  TAXES_AND_FEES: "Taxes and fees",
  MISCELLANEOUS: "Miscellaneous",
  Others: "Others",
  uncategorized: "Uncategorized",
};

type ChartItem = { name: string; value: number; color?: string };
type Lay = { phone: boolean; stack: boolean };
// এক্সপোর্টে সবসময় DESKTOP লেআউট, যাতে ফোন থেকে নামালেও রিপোর্ট একই থাকে
const DESKTOP: Lay = { phone: false, stack: false };

const ExportContext = createContext(false);

/* ---------- ছোট কম্পোনেন্ট ---------- */

const SectionHead = ({
  title,
  sub,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
}) => (
  <div style={{ marginBottom: 10 }}>
    <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>
      {title}
    </div>
    {sub && <div style={{ fontSize: 12.5, color: C.MUTED }}>{sub}</div>}
  </div>
);

const Split = ({
  left,
  right,
  lay,
  ratio = [1, 1],
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  lay: Lay;
  ratio?: [number, number];
}) => {
  const line = `1px solid ${C.LINE}`;
  const sidePad = lay.phone ? SIDE : 0;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: lay.stack
          ? "minmax(0, 1fr)"
          : `minmax(0, ${ratio[0]}fr) minmax(0, ${ratio[1]}fr)`,
      }}>
      <div
        style={{
          minWidth: 0,
          padding: lay.stack ? `16px ${sidePad}px` : "18px 24px 18px 0",
          borderRight: lay.stack ? "none" : line,
          borderBottom: lay.stack ? line : "none",
        }}>
        {left}
      </div>
      <div
        style={{
          minWidth: 0,
          padding: lay.stack ? `16px ${sidePad}px` : "18px 0 18px 24px",
        }}>
        {right}
      </div>
    </div>
  );
};

type KpiItem = {
  title: string;
  value: string;
  danger?: boolean;
  color?: string; // মানের রং (না দিলে কালো; danger হলে লাল)
  dotColor?: string;
  caption?: string;
};

const KpiStrip = ({ items, lay }: { items: KpiItem[]; lay: Lay }) => {
  const cols = lay.phone ? 2 : lay.stack ? 3 : items.length;
  const lastRowStart = items.length - (items.length % cols || cols);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        borderTop: `1px solid ${C.LINE}`,
        borderBottom: `1px solid ${C.LINE}`,
      }}>
      {items.map((it, i) => (
        <div
          key={it.title}
          style={{
            padding: lay.phone ? "10px 12px" : "12px 16px",
            borderRight:
              (i + 1) % cols !== 0 && i !== items.length - 1
                ? `1px solid ${C.LINE}`
                : "none",
            borderBottom: i < lastRowStart ? `1px solid ${C.LINE}` : "none",
            minWidth: 0,
          }}>
          <div
            style={{
              fontSize: 12.5,
              color: C.MUTED,
              display: "flex",
              alignItems: "center",
              gap: 6,
              lineHeight: 1.3,
            }}>
            {it.dotColor && <span style={dot(it.dotColor)} />}
            {it.title}
          </div>
          <div
            style={{
              fontSize: lay.phone ? 18 : 21,
              fontWeight: 700,
              lineHeight: 1.35,
              color: it.color ?? (it.danger ? C.RED : C.INK),
              wordBreak: "break-word",
            }}>
            {it.value}
          </div>
          {it.caption && (
            <div style={{ fontSize: 11.5, color: C.MUTED }}>{it.caption}</div>
          )}
        </div>
      ))}
    </div>
  );
};

const TabBar = ({
  value,
  onChange,
  items,
}: {
  value: string;
  onChange: (k: string) => void;
  items: { key: string; label: string }[];
}) => (
  <div
    style={{
      display: "flex",
      gap: 24,
      overflowX: "auto",
      whiteSpace: "nowrap",
      borderBottom: `1px solid ${C.LINE}`,
    }}>
    {items.map((it) => {
      const active = it.key === value;
      return (
        <button
          key={it.key}
          type="button"
          onClick={() => onChange(it.key)}
          style={{
            background: "none",
            border: "none",
            borderBottom: `2px solid ${active ? C.INK : "transparent"}`,
            marginBottom: -1,
            padding: "10px 0",
            cursor: "pointer",
            fontSize: 14.5,
            fontWeight: active ? 700 : 500,
            color: active ? C.INK : C.MUTED,
            fontFamily: "inherit",
          }}>
          {it.label}
        </button>
      );
    })}
  </div>
);

// লেবেল বামে, মান ডানে (প্রতি সারির মানে আলাদা রং দেওয়া যায়)
const KVList = ({
  rows,
  total,
}: {
  rows: { label: React.ReactNode; value: React.ReactNode; color?: string }[];
  total?: { label: React.ReactNode; value: React.ReactNode; color?: string };
}) => {
  const line = `1px solid ${C.LINE}`;
  const row = (
    label: React.ReactNode,
    value: React.ReactNode,
    key: string | number,
    bold = false,
    last = false,
    color?: string,
  ) => (
    <div
      key={key}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        padding: "9px 0",
        borderBottom: last ? "none" : line,
        fontWeight: bold ? 700 : 400,
        fontSize: 14,
      }}>
      <span
        style={{
          minWidth: 0,
          wordBreak: "break-word",
          color: bold ? C.INK : C.MUTED,
        }}>
        {label}
      </span>
      <span
        style={{
          flexShrink: 0,
          fontVariantNumeric: "tabular-nums",
          fontWeight: 600,
          color: color ?? C.INK,
        }}>
        {value}
      </span>
    </div>
  );
  return (
    <div>
      {rows.map((r, i) =>
        row(
          r.label,
          r.value,
          i,
          false,
          !total && i === rows.length - 1,
          r.color,
        ),
      )}
      {total && (
        <div style={{ borderTop: `2px solid ${C.INK}`, marginTop: 2 }}>
          {row(total.label, total.value, "total", true, true, total.color)}
        </div>
      )}
    </div>
  );
};

const PRow = ({
  label,
  percent,
  color = C.INK,
}: {
  label: React.ReactNode;
  percent: number;
  color?: string;
}) => (
  <div style={{ marginBottom: 10 }}>
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        fontSize: 14,
      }}>
      <span>{label}</span>
      <b style={{ color }}>{percent}%</b>
    </div>
    <Progress
      percent={percent}
      showInfo={false}
      strokeColor={color}
      trailColor={C.TRACK}
      size="small"
    />
  </div>
);

const Mark = ({
  color,
  children,
}: {
  color: string;
  children: React.ReactNode;
}) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 7,
      fontWeight: 600,
    }}>
    <span style={dot(color)} />
    {children}
  </span>
);

/* ---------- চার্ট (বেস কালো-সাদা; অর্থবোধক জায়গায় রং) ---------- */

const Donut = ({
  data,
  lay,
  palette = GRAYS,
}: {
  data: ChartItem[];
  lay: Lay;
  palette?: string[];
}) => {
  const exporting = useContext(ExportContext);
  const { t } = useTranslation();
  const items = data.filter((d) => d.value > 0);
  if (!items.length)
    return (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("No data available")} />
    );
  const total = items.reduce((s, d) => s + d.value, 0);
  const colorOf = (d: ChartItem, i: number) =>
    d.color ?? palette[i % palette.length];

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        flexWrap: lay.phone ? "wrap" : "nowrap",
      }}>
      <PieChart width={150} height={150} style={{ flexShrink: 0 }}>
        <Pie
          data={items}
          dataKey="value"
          nameKey="name"
          innerRadius={46}
          outerRadius={72}
          paddingAngle={1}
          stroke="#fff"
          strokeWidth={2}
          isAnimationActive={!exporting}>
          {items.map((d, i) => (
            <Cell key={d.name} fill={colorOf(d, i)} />
          ))}
        </Pie>
        <Tooltip formatter={(v: any) => fmt(Number(v))} />
      </PieChart>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          minWidth: 160,
          flex: 1,
        }}>
        {items.map((d, i) => (
          <div
            key={d.name}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 10,
              fontSize: 13.5,
            }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                minWidth: 0,
              }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  background: colorOf(d, i),
                  borderRadius: 2,
                  flexShrink: 0,
                }}
              />
              <span style={{ wordBreak: "break-word" }}>{d.name}</span>
            </span>
            <span style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
              <b>{fmt(d.value)}</b>{" "}
              <span style={{ color: C.MUTED }}>· {pct(d.value, total)}%</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const SimpleBar = ({ data, lay }: { data: ChartItem[]; lay: Lay }) => {
  const exporting = useContext(ExportContext);
  return (
    <ResponsiveContainer width="100%" height={lay.phone ? 230 : 270}>
      <BarChart
        data={data}
        margin={lay.phone ? { left: -12, right: 4 } : undefined}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={C.LINE} />
        <XAxis
          dataKey="name"
          interval={0}
          tickLine={false}
          axisLine={{ stroke: C.LINE }}
          tick={{ fontSize: lay.phone ? 11 : 12.5, fill: C.INK }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickFormatter={compact}
          tick={{ fontSize: lay.phone ? 11 : 12, fill: C.MUTED }}
        />
        <Tooltip
          formatter={(v: any) => fmt(Number(v))}
          cursor={{ fill: "transparent" }}
        />
        <Bar
          dataKey="value"
          radius={[4, 4, 0, 0]}
          maxBarSize={44}
          isAnimationActive={!exporting}>
          {data.map((d) => (
            <Cell
              key={d.name}
              fill={d.value < 0 ? C.RED : (d.color ?? C.INK)}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};

const saveFile = (url: string, name: string) => {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
};

/* ---------- Page ---------- */
const Reports = () => {
  const { t } = useTranslation();
  const screens = Grid.useBreakpoint();
  const phone = !screens.md;
  const live: Lay = { phone, stack: !screens.lg };

  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [tab, setTab] = useState("overview");
  const exportRef = useRef<HTMLDivElement>(null);

  const params = range
    ? {
        startDate: range[0].format("YYYY-MM-DD"),
        endDate: range[1].format("YYYY-MM-DD"),
      }
    : {};

  const { data, isLoading, isFetching, error } =
    useMyFinancialReportQuery(params);

  if (error) return <ErrorPage error={error} />;

  if (isLoading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "60vh",
        }}>
        <Spin size="small" tip={t("Loading report...")} />
      </div>
    );
  }

  const r = data?.data;

  const theme = {
    token: {
      fontSize: 14,
      colorPrimary: "#4f46e5",
      colorText: C.INK,
      colorBgContainer: "var(--app-surface)",
      colorBgLayout: "var(--app-canvas)",
      colorBorder: C.LINE,
      borderRadius: 6,
      controlHeight: phone ? 38 : 34,
    },
    components: {
      Table: {
        cellPaddingBlockSM: 9,
        cellPaddingInlineSM: 10,
        headerBg: "var(--app-surface)",
        headerColor: C.MUTED,
        headerSplitColor: "transparent",
        borderColor: "var(--app-border)",
        fontSize: 13.5,
      },
    },
  };

  // ---------- Download ----------
  const handleDownload = async (type: "pdf" | "png" | "jpg") => {
    setExporting(true);
    const hide = message.loading(t("Preparing download..."), 0);

    try {
      await wait(700);
      const node = exportRef.current;
      if (!node) throw new Error("Export node not found");

      const start = r?.period?.startDate;
      const end = r?.period?.endDate;
      const fileName = start
        ? `financial-report_${start}${end && end !== start ? `_to_${end}` : ""}`
        : "financial-report_all";

      const opts = {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        cacheBust: true,
      };

      if (type === "png") {
        saveFile(await toPng(node, opts), `${fileName}.png`);
      } else if (type === "jpg") {
        saveFile(
          await toJpeg(node, { ...opts, quality: 0.95 }),
          `${fileName}.jpg`,
        );
      } else {
        const pdf = new jsPDF({
          orientation: "portrait",
          unit: "mm",
          format: "a4",
        });
        const margin = 10;
        const maxW = pdf.internal.pageSize.getWidth() - margin * 2;
        const maxH = pdf.internal.pageSize.getHeight() - margin * 2;
        const pages = Array.from(
          node.querySelectorAll<HTMLElement>("[data-pdf-page]"),
        );

        for (let i = 0; i < pages.length; i++) {
          const el = pages[i];
          const img = await toPng(el, opts);

          let w = maxW;
          let h = (el.offsetHeight / el.offsetWidth) * w;
          if (h > maxH) {
            h = maxH;
            w = (el.offsetWidth / el.offsetHeight) * h;
          }

          if (i > 0) pdf.addPage();
          pdf.addImage(img, "PNG", margin + (maxW - w) / 2, margin, w, h);
        }
        pdf.save(`${fileName}.pdf`);
      }

      message.success(t("Download completed"));
    } catch (e) {
      console.error(e);
      message.error(t("Could not download the report. Please try again."));
    } finally {
      hide();
      setExporting(false);
    }
  };

  // ---------- তারিখ ফিল্টার ----------
  const presets: { label: string; value: [Dayjs, Dayjs] }[] = [
    { label: t("Today"), value: [dayjs(), dayjs()] },
    { label: t("Last 7 days"), value: [dayjs().subtract(6, "day"), dayjs()] },
    { label: t("This month"), value: [dayjs().startOf("month"), dayjs()] },
    {
      label: t("Last month"),
      value: [
        dayjs().subtract(1, "month").startOf("month"),
        dayjs().subtract(1, "month").endOf("month"),
      ],
    },
  ];

  const isActivePreset = (v: [Dayjs, Dayjs]) =>
    !!range && range[0].isSame(v[0], "day") && range[1].isSame(v[1], "day");

  const noFuture = (d: Dayjs) => d.isAfter(dayjs(), "day");

  const onStart = (d: Dayjs | null) => {
    if (!d) {
      setRange(null);
      return;
    }
    const end = range?.[1];
    setRange([d, end && !end.isBefore(d, "day") ? end : d]);
  };
  const onEnd = (d: Dayjs | null) => {
    if (!d) return;
    const start = range?.[0] ?? d;
    setRange([start.isAfter(d, "day") ? d : start, d]);
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 12,
    color: C.MUTED,
    marginBottom: 3,
  };

  // ফোন: শুরু ও শেষের তারিখ একটার নিচে একটা
  const phoneDateFilter = (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div>
        <div style={labelStyle}>{t("Start date")}</div>
        <DatePicker
          style={{ width: "100%" }}
          value={range?.[0] ?? null}
          onChange={onStart}
          disabledDate={noFuture}
          format="DD/MM/YYYY"
          placeholder={t("Choose start date")}
          inputReadOnly
          allowClear
        />
      </div>
      <div>
        <div style={labelStyle}>{t("End date")}</div>
        <DatePicker
          style={{ width: "100%" }}
          value={range?.[1] ?? null}
          onChange={onEnd}
          disabledDate={(d) =>
            noFuture(d) || (!!range && d.isBefore(range[0], "day"))
          }
          format="DD/MM/YYYY"
          placeholder={t("Choose end date")}
          inputReadOnly
          allowClear={false}
          disabled={!range}
        />
      </div>
      <div
        style={{
          display: "flex",
          gap: 8,
          overflowX: "auto",
          paddingBottom: 2,
          WebkitOverflowScrolling: "touch",
        }}>
        {[
          { label: t("All time"), value: null as [Dayjs, Dayjs] | null },
          ...presets,
        ].map((p) => {
          const active = p.value ? isActivePreset(p.value) : !range;
          return (
            <Tag.CheckableTag
              key={p.label}
              checked={active}
              onChange={() => setRange(p.value)}
              style={{
                flexShrink: 0,
                marginInlineEnd: 0,
                padding: "3px 14px",
                borderRadius: 999,
                border: `1px solid ${active ? C.INK : C.LINE}`,
                whiteSpace: "nowrap",
              }}>
              {p.label}
            </Tag.CheckableTag>
          );
        })}
      </div>
    </div>
  );

  const downloadBtn = (
    <Dropdown
      disabled={!r}
      trigger={["click"]}
      placement="bottomRight"
      menu={{
        items: [
          { key: "pdf", icon: <FilePdfOutlined />, label: t("PDF") },
          { key: "png", icon: <FileImageOutlined />, label: t("PNG") },
          { key: "jpg", icon: <FileImageOutlined />, label: t("JPG") },
        ],
        onClick: ({ key }) => handleDownload(key as "pdf" | "png" | "jpg"),
      }}>
      <Button
        type="primary"
        icon={<DownloadOutlined />}
        loading={exporting}
        disabled={!r}>
        {t("Download")}
      </Button>
    </Dropdown>
  );

  const periodText = r?.period?.startDate
    ? t("{{start}} to {{end}}", { start: r.period.startDate, end: r.period.endDate })
    : t("All time");

  // ---------- হেডার ----------
  const header = phone ? (
    <div
      style={{
        padding: `0 ${SIDE}px 12px`,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 10,
        }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.3 }}>
            {t("Financial report")}
          </div>
          <div style={{ fontSize: 13, color: C.MUTED }}>{periodText}</div>
        </div>
        <div style={{ flexShrink: 0 }}>{downloadBtn}</div>
      </div>
      {phoneDateFilter}
    </div>
  ) : (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        flexWrap: "wrap",
        gap: 12,
        paddingBottom: 14,
      }}>
      <div>
        <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3 }}>
          {t("Financial report")}
        </div>
        <div style={{ fontSize: 13, color: C.MUTED }}>{periodText}</div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}>
        <RangePicker
          value={range}
          onChange={(dates) =>
            setRange(
              dates && dates[0] && dates[1] ? [dates[0], dates[1]] : null,
            )
          }
          allowClear
          format="DD/MM/YYYY"
          disabledDate={noFuture}
          presets={presets}
          style={{ width: 280 }}
        />
        <Button
          icon={<ReloadOutlined />}
          onClick={() => setRange(null)}
          disabled={!range}>
          {t("Clear")}
        </Button>
        {downloadBtn}
      </div>
    </div>
  );

  if (!r) {
    return (
      <ConfigProvider theme={theme}>
        <div style={{ padding: phone ? "12px 0 24px" : "20px 24px" }}>
          {header}
          <Empty
            description={t("No report available for this period")}
            style={{ marginTop: 60 }}
          />
        </div>
      </ConfigProvider>
    );
  }

  const {
    sales,
    expenses,
    products,
    transactions,
    supplierAccount,
    ledger,
    profitAndLoss,
    comparison,
  } = r;

  const isProfit = comparison.status === "PROFIT";
  const isLoss = comparison.status === "LOSS";
  const statusDot = isProfit ? C.BLUE : isLoss ? C.RED : C.GRAY;
  const statusBg = isProfit ? C.BLUE_BG : isLoss ? C.RED_BG : "#f5f5f5";
  const statusText = isProfit
    ? t("You are profitable")
    : isLoss
      ? t("You are at a loss")
      : t("Profit and loss are equal");

  // বর্তমান স্টক সর্বকালের, তাই পিরিয়ডের হিসাবের জন্য আলাদা
  const periodRemaining = Math.max(
    0,
    products.totalQuantity - products.totalSoldQuantity,
  );

  // ---------- ডেটা ----------
  const expenseRows = Object.entries(expenses)
    .filter(([key]) => key !== "totalExpenses")
    .map(([key, value]) => ({
      key,
      name: t(EXPENSE_LABELS[key] ?? key),
      amount: value as number,
    }))
    .sort((a, b) => b.amount - a.amount);

  const expensePie: ChartItem[] = expenseRows.map((e) => ({
    name: e.name,
    value: e.amount,
  }));

  const plBars: ChartItem[] = [
    { name: t("Sales"), value: profitAndLoss.totalSales, color: C.INK },
    { name: "COGS", value: profitAndLoss.costOfGoodsSold, color: C.GRAY },
    { name: t("Gross profit"), value: profitAndLoss.grossProfit, color: C.BLUE },
    { name: t("Expenses"), value: profitAndLoss.totalExpenses, color: C.RED },
    { name: t("Net profit"), value: profitAndLoss.netProfit, color: C.BLUE },
  ]; // নেগেটিভ হলে SimpleBar নিজেই লাল করে দেয়

  const salesPie: ChartItem[] = [
    { name: t("Paid"), value: sales.totalPaid, color: C.BLUE },
    { name: t("Remaining"), value: sales.totalRemaining, color: C.AMBER },
    { name: t("Unpaid"), value: sales.totalUnpaid, color: C.RED },
  ];

  const trxTypeBars: ChartItem[] = [
    { name: t("Purchase"), value: transactions.byType.PURCHASE, color: C.INK },
    { name: t("Payments"), value: transactions.byType.PAYMENT, color: C.BLUE },
    { name: t("Returns"), value: transactions.byType.RETURN, color: C.AMBER },
  ];

  const trxMethodPie: ChartItem[] = [
    "CASH",
    "BKASH",
    "NAGAD",
    "BANK",
    "CHEQUE",
  ].map((m) => ({
    name: m,
    value: transactions.byPaymentMethod[m],
  }));

  const ledgerColumns = (color: string) => [
    { title: t("Account"), dataIndex: "head", key: "head" },
    {
      title: t("Amount"),
      dataIndex: "amount",
      key: "amount",
      align: "right" as const,
      render: (v: number) => (
        <span style={{ color, fontWeight: 600 }}>{fmt(v)}</span>
      ),
    },
  ];

  const cashDot =
    comparison.cashStatus === "POSITIVE"
      ? C.BLUE
      : comparison.cashStatus === "NEGATIVE"
        ? C.RED
        : C.GRAY;

  const isCredit = ledger.balanceType === "CREDIT";

  // ---------- সেকশন (lay অনুযায়ী ফোন / ডেক্সটপ; এক্সপোর্টে সবসময় DESKTOP) ----------
  const build = (lay: Lay) => {
    const p = lay.phone;
    const sp = p ? SIDE : 0;

    const banner = (
      <div
        style={{
          margin: `0 ${sp}px 10px`,
          padding: "10px 14px",
          background: statusBg,
          borderLeft: `4px solid ${statusDot}`,
          borderRadius: 6,
          display: "flex",
          alignItems: "center",
          gap: 8,
          fontSize: 15,
          flexWrap: "wrap",
        }}>
        <b style={{ color: statusDot }}>{statusText}:</b>
        <span>
          {fmt(Math.abs(profitAndLoss.netProfit))} ({t("Sales")}{" "}
          {Math.abs(comparison.profitPercentOnSales)}%)
        </span>
      </div>
    );

    const kpiRow = (
      <KpiStrip
        lay={lay}
        items={[
          { title: t("Total sales"), value: fmt(profitAndLoss.totalSales) },
          {
            title: t("Total cost (COGS + expenses)"),
            value: fmt(comparison.totalCost),
          },
          {
            title: t("Net profit"),
            value: fmt(profitAndLoss.netProfit),
            dotColor: statusDot,
            color: profitAndLoss.netProfit < 0 ? C.RED : C.BLUE,
          },
          {
            title: t("Closing balance"),
            value: fmt(ledger.closingBalance),
            color: ledger.closingBalance < 0 ? C.RED : C.BLUE,
          },
          {
            title: t("Total receivables"),
            value: fmt(sales.totalReceivable),
            color: C.BLUE,
          },
          {
            title: t("All-time payables"),
            value: fmt(supplierAccount.totalPayable),
            color: C.RED,
          },
        ]}
      />
    );

    const overview = (
      <Split
        lay={lay}
        ratio={[13, 10]}
        left={
          <>
            <SectionHead
              title={t("Profit and loss overview")}
              sub={t("Sales to net profit")}
            />
            <SimpleBar data={plBars} lay={lay} />
          </>
        }
        right={
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <SectionHead title={t("Profit and loss")} />
              <KVList
                rows={[
                  { label: t("Total sales"), value: fmt(profitAndLoss.totalSales) },
                  {
                    label: t("Cost of goods sold"),
                    value: fmt(profitAndLoss.costOfGoodsSold),
                  },
                  {
                    label: t("Gross profit"),
                    value: fmt(profitAndLoss.grossProfit),
                    color: profitAndLoss.grossProfit < 0 ? C.RED : C.BLUE,
                  },
                  { label: t("Total expenses"), value: fmt(profitAndLoss.totalExpenses) },
                ]}
                total={{
                  label: t("Net profit"),
                  value: fmt(profitAndLoss.netProfit),
                  color: profitAndLoss.netProfit < 0 ? C.RED : C.BLUE,
                }}
              />
            </div>
            <div>
              <SectionHead title={t("Comparative analysis")} />
              <KVList
                rows={[
                  {
                    label: t("Total revenue"),
                    value: fmt(comparison.totalRevenue),
                  },
                  {
                    label: t("Total cost (COGS + expenses)"),
                    value: fmt(comparison.totalCost),
                  },
                  {
                    label: t("Gross margin (on sales)"),
                    value: `${Number(profitAndLoss.grossMargin ?? 0).toFixed(2)}%`,
                  },
                  {
                    label: t("Profit/loss on sales"),
                    value: `${Number(comparison.profitPercentOnSales ?? 0).toFixed(2)}%`,
                    color: statusDot,
                  },
                  {
                    label: t("Profit/loss on expenses"),
                    value: `${Number(comparison.profitPercentOnCost ?? 0).toFixed(2)}%`,
                    color: statusDot,
                  },
                  {
                    label: t("Cash position"),
                    value: <Mark color={cashDot}>{comparison.cashStatus}</Mark>,
                  },
                ]}
              />
            </div>
          </div>
        }
      />
    );

    const salesT = (
      <>
        <KpiStrip
          lay={lay}
          items={[
            { title: t("Total invoices"), value: num(sales.totalInvoices) },
            { title: t("Total sales"), value: fmt(sales.totalSales) },
            {
              title: t("Paid"),
              value: fmt(sales.totalPaid),
              dotColor: C.BLUE,
              color: C.BLUE,
            },
            {
              title: t("Remaining"),
              value: fmt(sales.totalRemaining),
              dotColor: C.AMBER,
            },
            {
              title: t("Unpaid"),
              value: fmt(sales.totalUnpaid),
              dotColor: C.RED,
              color: C.RED,
            },
          ]}
        />
        <Split
          lay={lay}
          left={
            <>
              <SectionHead
                title={t("Payment breakdown")}
                sub={`${t("Total sales")} ${fmt(sales.totalSales)}`}
              />
              <Donut data={salesPie} lay={lay} />
            </>
          }
          right={
            <>
              <SectionHead title={t("Collection status")} />
              <KVList
                rows={[
                  {
                    label: t("Total receivables"),
                    value: fmt(sales.totalReceivable),
                    color: C.BLUE,
                  },
                ]}
              />
              <div style={{ marginTop: 14 }}>
                <PRow
                  label={t("Paid")}
                  percent={pct(sales.totalPaid, sales.totalSales)}
                  color={C.BLUE}
                />
                <PRow
                  label={t("Remaining")}
                  percent={pct(sales.totalRemaining, sales.totalSales)}
                  color={C.AMBER}
                />
                <PRow
                  label={t("Unpaid")}
                  percent={pct(sales.totalUnpaid, sales.totalSales)}
                  color={C.RED}
                />
              </div>
            </>
          }
        />
      </>
    );

    const expensesT = (
      <Split
        lay={lay}
        ratio={[10, 14]}
        left={
          <>
            <SectionHead
              title={t("Expense breakdown")}
              sub={`${t("Total expenses")} ${fmt(expenses.totalExpenses)}`}
            />
            <Donut data={expensePie} lay={lay} palette={REDS} />
          </>
        }
        right={
          <>
            <SectionHead title={t("Expenses by category")} />
            {p ? (
              expenseRows.length ? (
                <div>
                  {expenseRows.map((e, i) => (
                    <div
                      key={e.key}
                      style={{
                        padding: "9px 0",
                        borderBottom:
                          i === expenseRows.length - 1
                            ? "none"
                            : `1px solid ${C.LINE}`,
                      }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          fontSize: 14,
                        }}>
                        <span>{e.name}</span>
                        <b>{fmt(e.amount)}</b>
                      </div>
                      <Progress
                        percent={pct(e.amount, expenses.totalExpenses)}
                        size="small"
                        strokeColor={C.RED}
                        trailColor={C.TRACK}
                      />
                    </div>
                  ))}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      paddingTop: 10,
                      borderTop: `2px solid ${C.INK}`,
                      fontWeight: 700,
                    }}>
                    <span>{t("Total")}</span>
                    <span style={{ color: C.RED }}>
                      {fmt(expenses.totalExpenses)}
                    </span>
                  </div>
                </div>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t("No expenses")}
                />
              )
            ) : (
              <Table
                size="small"
                pagination={false}
                rowKey="key"
                dataSource={expenseRows}
                columns={[
                  { title: t("Category"), dataIndex: "name" },
                  {
                    title: t("Amount"),
                    dataIndex: "amount",
                    align: "right",
                    render: (v: number) => fmt(v),
                  },
                  {
                    title: t("Share"),
                    dataIndex: "amount",
                    key: "share",
                    width: 190,
                    render: (v: number) => (
                      <Progress
                        percent={pct(v, expenses.totalExpenses)}
                        size="small"
                        strokeColor={C.RED}
                        trailColor={C.TRACK}
                      />
                    ),
                  },
                ]}
                summary={() => (
                  <Table.Summary.Row>
                    <Table.Summary.Cell index={0}>
                      <b>{t("Total")}</b>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={1} align="right">
                      <b style={{ color: C.RED }}>
                        {fmt(expenses.totalExpenses)}
                      </b>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={2} />
                  </Table.Summary.Row>
                )}
              />
            )}
          </>
        }
      />
    );

    const productsT = (
      <>
        <KpiStrip
          lay={lay}
          items={[
            { title: t("Total products (entries)"), value: num(products.totalProducts) },
            {
              title: t("Total product purchase value"),
              value: fmt(products.totalAmount),
            },
            { title: t("Current stock value"), value: fmt(products.stockValue) },
            {
              title: t("Current stock (units)"),
              value: num(products.remainingStockQuantity),
            },
          ]}
        />
        <Split
          lay={lay}
          left={
            <>
              <SectionHead
                title={t("Quantity")}
                sub={t("Units purchased, sold and remaining in this period")}
              />
              <SimpleBar
                lay={lay}
                data={[
                  {
                    name: t("Total purchased"),
                    value: products.totalQuantity,
                    color: C.INK,
                  },
                  {
                    name: t("Sold"),
                    value: products.totalSoldQuantity,
                    color: C.BLUE,
                  },
                  { name: t("Remaining"), value: periodRemaining, color: C.AMBER },
                ]}
              />
            </>
          }
          right={
            <>
              <SectionHead title={t("Stock status")} />
              <PRow
                label={t("Sold")}
                percent={pct(
                  products.totalSoldQuantity,
                  products.totalQuantity,
                )}
                color={C.BLUE}
              />
              <PRow
                label={t("In stock")}
                percent={pct(periodRemaining, products.totalQuantity)}
                color={C.AMBER}
              />
              <div style={{ marginTop: 8 }}>
                <KVList
                  rows={[
                    {
                      label: t("Total quantity purchased"),
                      value: num(products.totalQuantity),
                    },
                    {
                      label: t("Total quantity sold"),
                      value: num(products.totalSoldQuantity),
                      color: C.BLUE,
                    },
                  ]}
                />
              </div>
            </>
          }
        />
      </>
    );

    const supplierT = (
      <>
        <KpiStrip
          lay={lay}
          items={[
            { title: t("Suppliers"), value: num(supplierAccount.totalSuppliers) },
            { title: t("Total purchased"), value: fmt(supplierAccount.totalPurchase) },
            {
              title: t("Payments"),
              value: fmt(supplierAccount.totalPayment),
              color: C.BLUE,
            },
            {
              title: t("Returns"),
              value: fmt(supplierAccount.totalReturn),
              dotColor: C.AMBER,
            },
            {
              title: t("Payables in this period"),
              value: fmt(supplierAccount.periodPayable),
              color: C.RED,
            },
            {
              title: t("All-time payables"),
              value: fmt(supplierAccount.totalPayable),
              dotColor: C.RED,
              color: C.RED,
            },
          ]}
        />
        <Split
          lay={lay}
          left={
            <>
              <SectionHead
                title={t("Transaction types")}
                sub={`${t("Total")} ${fmt(transactions.byType.total)}`}
              />
              <SimpleBar data={trxTypeBars} lay={lay} />
            </>
          }
          right={
            <>
              <SectionHead
                title={t("Payment methods")}
                sub={`${t("Total")} ${fmt(transactions.byPaymentMethod.total)}`}
              />
              <Donut data={trxMethodPie} lay={lay} palette={BLUES} />
            </>
          }
        />
      </>
    );

    const ledgerSide = (
      entries: { head: string; amount: number }[],
      total: number,
      markColor: string,
      tint: string,
      title: string,
      totalLabel: string,
    ) => (
      <>
        <div
          style={{
            background: tint,
            borderLeft: `3px solid ${markColor}`,
            padding: "8px 12px",
            marginBottom: 10,
            borderRadius: 4,
            fontSize: 15,
          }}>
          <Mark color={markColor}>{title}</Mark>
        </div>
        {p ? (
          entries.length ? (
            <KVList
              rows={entries.map((e) => ({
                label: e.head,
                value: fmt(e.amount),
                color: markColor,
              }))}
              total={{
                label: totalLabel,
                value: fmt(total),
                color: markColor,
              }}
            />
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t("No entries")}
            />
          )
        ) : (
          <Table
            size="small"
            pagination={false}
            rowKey="head"
            dataSource={entries}
            columns={ledgerColumns(markColor)}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}>
                  <b>{totalLabel}</b>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">
                  <b style={{ color: markColor }}>{fmt(total)}</b>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
        )}
      </>
    );

    const ledgerT = (
      <>
        <Split
          lay={lay}
          left={ledgerSide(
            ledger.credit.entries,
            ledger.credit.total,
            C.BLUE,
            C.BLUE_BG,
            t("Credit (money in)"),
            t("Total credit"),
          )}
          right={ledgerSide(
            ledger.debit.entries,
            ledger.debit.total,
            C.RED,
            C.RED_BG,
            t("Debit (money out)"),
            t("Total debit"),
          )}
        />
        <div
          style={{
            background: isCredit ? C.BLUE_BG : C.RED_BG,
            borderTop: `1px solid ${C.LINE}`,
            borderBottom: `1px solid ${C.LINE}`,
            padding: `14px ${sp}px`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}>
          <div>
            <div style={{ fontSize: 12.5, color: C.MUTED }}>
              {t("Closing balance")}
            </div>
            <div
              style={{
                fontSize: p ? 22 : 26,
                fontWeight: 700,
                color: isCredit ? C.BLUE : C.RED,
              }}>
              {fmt(Math.abs(ledger.closingBalance))}
            </div>
          </div>
          <Mark color={isCredit ? C.BLUE : C.RED}>{ledger.balanceType}</Mark>
        </div>
      </>
    );

    return {
      banner,
      kpiRow,
      overview,
      salesT,
      expensesT,
      productsT,
      supplierT,
      ledgerT,
    };
  };

  const ui = build(live);
  const ex = exporting ? build(DESKTOP) : null;

  const tabs = [
    { key: "overview", label: t("Summary"), node: ui.overview },
    { key: "sales", label: t("Sales"), node: ui.salesT },
    { key: "expenses", label: t("Expenses"), node: ui.expensesT },
    { key: "products", label: t("Products & stock"), node: ui.productsT },
    { key: "supplier", label: t("Suppliers & transactions"), node: ui.supplierT },
    { key: "ledger", label: t("Ledger"), node: ui.ledgerT },
  ];
  const activeNode = (tabs.find((t) => t.key === tab) ?? tabs[0]).node;

  const exportSections = ex
    ? [
        { title: t("Sales"), content: ex.salesT },
        { title: t("Expenses"), content: ex.expensesT },
        { title: t("Products & stock"), content: ex.productsT },
        { title: t("Suppliers & transactions"), content: ex.supplierT },
        { title: t("Ledger"), content: ex.ledgerT },
      ]
    : [];

  const exportTitle = (t: string) => (
    <div
      style={{
        fontSize: 18,
        fontWeight: 700,
        borderBottom: `2px solid ${C.INK}`,
        paddingBottom: 6,
        marginBottom: 4,
      }}>
      {t}
    </div>
  );

  return (
    <ConfigProvider theme={theme}>
      <Spin spinning={isFetching}>
        <div
          style={{
            padding: phone ? "12px 0 24px" : "20px 24px 24px",
            overflowX: "hidden",
            color: C.INK,
          }}>
          {header}
          {ui.banner}
          {ui.kpiRow}
          <div style={{ padding: `0 ${phone ? SIDE : 0}px`, marginTop: 4 }}>
            <TabBar
              value={tab}
              onChange={setTab}
              items={tabs.map((t) => ({ key: t.key, label: t.label }))}
            />
          </div>
          {activeNode}
        </div>
      </Spin>

      {/* শুধু এক্সপোর্টের সময় স্ক্রিনের বাইরে রেন্ডার হয় (সবসময় ডেক্সটপ লেআউটে) */}
      {exporting && ex && (
        <div style={{ position: "fixed", left: -10000, top: 0 }} aria-hidden>
          <ExportContext.Provider value={true}>
            <div
              ref={exportRef}
              className="reports-export-light"
              style={{ width: 1200, background: "#fff", color: C.INK }}>
              <div data-pdf-page style={{ padding: 24, background: "#fff" }}>
                <div style={{ fontSize: 24, fontWeight: 700 }}>
                  {t("Financial report")}
                </div>
                <div style={{ fontSize: 13, color: C.MUTED }}>
                  {periodText}
                  {" | "}{t("Report generated at:")}{" "}
                  {dayjs().format("DD MMM YYYY, hh:mm A")}
                </div>
                <div style={{ marginTop: 12 }}>
                  {ex.banner}
                  {ex.kpiRow}
                  {exportTitle(t("Summary"))}
                  {ex.overview}
                </div>
              </div>

              {exportSections.map((s) => (
                <div
                  key={s.title}
                  data-pdf-page
                  style={{ padding: 24, background: "#fff" }}>
                  {exportTitle(s.title)}
                  {s.content}
                </div>
              ))}
            </div>
          </ExportContext.Provider>
        </div>
      )}
    </ConfigProvider>
  );
};

export default Reports;