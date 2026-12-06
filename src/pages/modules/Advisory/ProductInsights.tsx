import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
  Button,
  ConfigProvider,
  Dropdown,
  Empty,
  Grid,
  InputNumber,
  Pagination,
  Popover,
  Segmented,
  Skeleton,
  Space,
  Table,
  Tabs,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowRightOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  InfoCircleOutlined,
  PrinterOutlined,
} from "@ant-design/icons";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TOKEN_NAME } from "../../../components/utils/LocalStore";

const { Title, Text } = Typography;

const API_URL =
  "https://invoice-analytics-api-v4.onrender.com/api/v1/predict/product-insights";

/** Change this to your real route for the single-product analysis page */
const PRODUCT_ANALYSIS_ROUTE = (id: string) =>
  `/product-analysis/${encodeURIComponent(id.trim())}`;

const DAY_PRESETS = [7, 10, 20, 30, 60, 90];
const DEFAULT_DAYS = 90;
const PAGE_SIZE = 10;
const TABLE_HEAD_H = 36;
const MIN_ROW_H = 34;
const MAX_ROW_H = 48;
const BOTTOM_GAP = 12;

/* ---------- Types ---------- */
interface Product {
  productId: string;
  name: string;
  unitCost: number;
  unitsSold: number;
  revenue: number;
  cost: number;
  profit: number;
  marginPct: number;
  avgSellingPrice: number;
  stock: number;
  stockValueAtCost: number;
  coverDays: number | null;
  lastSale: string | null;
  daysSinceLastSale: number | null;
  action: string;
  actions?: string[];
  issue?: string;
  issues?: string[];
  valueTiedUp?: number;
  suggestedMinPrice?: number;
  suggestedClearancePrice?: number;
  reason: string;
}
interface Paged<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number };
}
interface NextAction {
  type: string;
  title: string;
  detail: string;
  estimatedValue: number | null;
  priority: number;
}
interface Insights {
  summary: {
    windowDays: number;
    productsAnalyzed: number;
    productsSold: number;
    revenue: number;
    profit: number;
    avgMarginPct: number;
    targetMarginPct: number;
    inventoryValueAtCost: number;
    deadStockValue: number;
    slowStockValue: number;
    deadStockPctOfInventory: number;
    cashReleasePotential: number;
  };
  topProducts: Paged<Product>;
  weakProducts: Paged<Product>;
  nextMonthActions: NextAction[];
}

type Lang = "bn" | "en";
type Tab = "best" | "weak" | "todo";
type Tone = "red" | "blue" | "gray";

/* ---------- Labels ---------- */
const T = {
  bn: {
    title: "পণ্যের বিশ্লেষণ রিপোর্ট",
    sub: (d: number) => `গত ${d} দিনের বিক্রি, লাভ ও স্টকের হিসাব`,
    guideTitle: "এই পেজে আপনি যা দেখতে পাবেন",
    guide:
      "ওপরে মোট বিক্রি, লাভ ও স্টকের সারসংক্ষেপ। নিচে বামে স্টকের অবস্থা ও পণ্যভিত্তিক লাভের চার্ট। ডানে তিনটি ট্যাব: ভালো চলা পণ্য, সমস্যাযুক্ত পণ্য ও এখনই যা করবেন। যেকোনো সারির বাম পাশের তীরে চাপ দিলে পণ্যের পুরো হিসাব দেখা যাবে।",
    rangeLabel: "কত দিনের তথ্য",
    daysUnit: "দিন",
    custom: "অন্য",
    apply: "দেখুন",
    download: "ডাউনলোড",
    dlCsv: "Excel / CSV ফাইল",
    dlPrint: "প্রিন্ট / PDF",
    analyzed: "বিশ্লেষণ করা পণ্য",
    soldCount: "বিক্রি হওয়া পণ্য",
    revenue: "মোট বিক্রি",
    profit: "মোট লাভ",
    margin: "গড় লাভের হার",
    target: "লক্ষ্য",
    stockValue: "গুদামে মোট মাল",
    stockValueFull: "গুদামে মোট মাল (কেনা দামে)",
    deadValue: "একদম বিক্রি নেই",
    deadPct: "স্টকের মধ্যে",
    slowValue: "ধীরে বিক্রি",
    stuck: "ফিরিয়ে আনা সম্ভব",
    stuckHint:
      "যে মাল বিক্রি হচ্ছে না বা খুব ধীরে বিক্রি হচ্ছে, তাতে আটকে থাকা টাকা। ছাড়ে বিক্রি করলে এই টাকা ফিরে পাবেন।",
    stockSplit: "স্টকের অবস্থা",
    good: "ঠিকঠাক চলছে",
    slow: "ধীরে বিক্রি",
    dead: "একদম বিক্রি নেই",
    todo: "এখনই যা করবেন",
    priority: "অগ্রাধিকার",
    tabBest: "ভালো চলছে",
    tabWeak: "সমস্যা আছে",
    best: "যেসব পণ্যে ভালো লাভ হচ্ছে",
    worst: "যেসব পণ্যে সমস্যা আছে",
    bestHint: "এগুলো সামনে সাজান, বেশি বিক্রি করুন।",
    worstHint: "এগুলোতে লোকসান হচ্ছে অথবা মাল পড়ে আছে।",
    todoHint: "অগ্রাধিকার অনুযায়ী সাজানো পরামর্শ",
    product: "পণ্য",
    sold: "বিক্রি",
    pcs: "টি",
    rev: "বিক্রি (টাকা)",
    revShort: "বিক্রি",
    cost: "খরচ",
    prof: "লাভ",
    marg: "লাভের হার",
    unitCost: "কেনা দাম (প্রতি পিস)",
    avgPrice: "গড় বিক্রি দাম",
    inStock: "স্টকে আছে",
    stockWorth: "স্টকের মূল্য",
    cover: "স্টক চলবে",
    tied: "আটকে থাকা টাকা",
    lastSale: "শেষ বিক্রি",
    daysAgo: (n: number) => (n === 0 ? "আজ" : `${n} দিন আগে`),
    never: "বিক্রি হয়নি",
    advice: "পরামর্শ",
    sellAtLeast: "কমপক্ষে এই দামে বিক্রি করুন",
    clearAt: "ছাড়ে বিক্রির দাম",
    stuckMoney: "আটকে আছে",
    chart: "কোন পণ্যে কত লাভ",
    chartHint: "সবচেয়ে বেশি ও সবচেয়ে কম লাভের পণ্য",
    profitWord: "লাভ",
    lossWord: "লোকসান",
    loadErr: "তথ্য আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।",
    noData: "দেখানোর মতো তথ্য নেই",
    cur: "৳",
    analysis: "প্রোডাক্ট অ্যানালাইসিস",
    moreInfo: "বিস্তারিত",
    lessInfo: "লুকান",
    cur2: "টাকা",
    actionName: {
      PUSH: "বেশি বিক্রি করুন",
      REPRICE: "দাম ঠিক করুন",
      RETURN_TO_SUPPLIER: "সরবরাহকারীকে ফেরত দিন",
      DISCOUNT_CLEARANCE: "ছাড়ে বিক্রি করুন",
      STOP_REORDER: "আর কিনবেন না",
      CASH_RELEASE: "টাকা ফিরিয়ে আনুন",
      FESTIVAL_PREP: "উৎসবের প্রস্তুতি",
    } as Record<string, string>,
    issueName: {
      LOSS_MAKING: "লোকসান",
      SLOW_MOVING: "ধীরে বিক্রি",
      DEAD_STOCK: "বিক্রি নেই",
    } as Record<string, string>,
  },
  en: {
    title: "Product Insights Report",
    sub: (d: number) => `Sales, profit and stock summary for the last ${d} days`,
    guideTitle: "What you can see on this page",
    guide:
      "Top strip: overall sales, profit and stock. Below on the left: stock health and profit by product. On the right there are three tabs: top products, products needing attention, and what to do now. Press the arrow at the start of any row to see the full numbers for that product.",
    rangeLabel: "Days of data",
    daysUnit: "days",
    custom: "Other",
    apply: "Apply",
    download: "Download",
    dlCsv: "Excel / CSV file",
    dlPrint: "Print / PDF",
    analyzed: "Products analysed",
    soldCount: "Products sold",
    revenue: "Total sales",
    profit: "Total profit",
    margin: "Avg profit margin",
    target: "Target",
    stockValue: "Stock in hand",
    stockValueFull: "Stock in hand (at cost)",
    deadValue: "Not selling at all",
    deadPct: "of inventory",
    slowValue: "Slow-moving",
    stuck: "Cash you can release",
    stuckHint:
      "Money locked in items that sell slowly or not at all. Selling them at a discount brings this cash back.",
    stockSplit: "Stock health",
    good: "Selling well",
    slow: "Selling slowly",
    dead: "Not selling",
    todo: "What to do now",
    priority: "Priority",
    tabBest: "Top products",
    tabWeak: "Needs attention",
    best: "Products making good profit",
    worst: "Products that need attention",
    bestHint: "Display these up front and sell more of them.",
    worstHint: "These are losing money or sitting unsold.",
    todoHint: "Recommendations ordered by priority",
    product: "Product",
    sold: "Sold",
    pcs: "pcs",
    rev: "Sales",
    revShort: "Sales",
    cost: "Cost",
    prof: "Profit",
    marg: "Margin",
    unitCost: "Unit cost",
    avgPrice: "Avg selling price",
    inStock: "In stock",
    stockWorth: "Stock value",
    cover: "Stock lasts",
    tied: "Cash tied up",
    lastSale: "Last sale",
    daysAgo: (n: number) => (n === 0 ? "Today" : `${n} days ago`),
    never: "No sale yet",
    advice: "Advice",
    sellAtLeast: "Sell for at least",
    clearAt: "Clearance price",
    stuckMoney: "Stuck",
    chart: "Profit by product",
    chartHint: "Highest and lowest profit products",
    profitWord: "Profit",
    lossWord: "Loss",
    loadErr: "Could not load data. Check your internet and try again.",
    noData: "Nothing to show",
    cur: "৳",
    analysis: "Product Analysis",
    moreInfo: "Details",
    lessInfo: "Hide",
    cur2: "BDT",
    actionName: {
      PUSH: "Sell more",
      REPRICE: "Fix the price",
      RETURN_TO_SUPPLIER: "Return to supplier",
      DISCOUNT_CLEARANCE: "Sell at a discount",
      STOP_REORDER: "Stop buying",
      CASH_RELEASE: "Free up cash",
      FESTIVAL_PREP: "Festival prep",
    } as Record<string, string>,
    issueName: {
      LOSS_MAKING: "Loss",
      SLOW_MOVING: "Slow",
      DEAD_STOCK: "Not selling",
    } as Record<string, string>,
  },
};

/* ---------- Design tokens: neutral only. Red and blue appear only as small markers ---------- */
const C = {
  text: "#171717",
  sub: "#737373",
  line: "#e5e5e5",
  ink: "#171717",
  mid: "#a3a3a3",
  red: "#c0392b",
  blue: "#2f6fdb",
};
const TONE: Record<Tone, string> = { red: C.red, blue: C.blue, gray: C.mid };

const ACTION_TONE: Record<string, Tone> = {
  PUSH: "blue",
  CASH_RELEASE: "blue",
  FESTIVAL_PREP: "blue",
  REPRICE: "red",
  STOP_REORDER: "red",
  RETURN_TO_SUPPLIER: "red",
  DISCOUNT_CLEARANCE: "gray",
};
const actionTone = (a: string): Tone => ACTION_TONE[a] ?? "gray";

const issueTone = (i: string): Tone =>
  i === "LOSS_MAKING" || i === "DEAD_STOCK" ? "red" : "gray";

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/* ---------- Small pieces (defined outside so they don't remount) ---------- */
const Dot: React.FC<{ tone: Tone }> = ({ tone }) => (
  <span
    style={{
      display: "inline-block",
      flex: "none",
      width: 7,
      height: 7,
      borderRadius: "50%",
      background: TONE[tone],
      marginRight: 6,
    }}
  />
);

const Mark: React.FC<{ tone: Tone; children: React.ReactNode }> = ({ tone, children }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      whiteSpace: "nowrap",
      fontSize: 12,
      color: C.text,
      marginRight: 10,
    }}
  >
    <Dot tone={tone} />
    {children}
  </span>
);

const Label: React.FC<{ children: React.ReactNode; hint?: React.ReactNode }> = ({ children, hint }) => (
  <div style={{ fontSize: 13, fontWeight: 600, color: C.text, lineHeight: 1.3 }}>
    {children}
    {hint && <div style={{ fontSize: 12, fontWeight: 400, color: C.sub, marginTop: 1 }}>{hint}</div>}
  </div>
);

const Metric: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ minWidth: 0 }}>
    <div style={{ fontSize: 11, color: C.sub }}>{label}</div>
    <div style={{ fontSize: 13, fontWeight: 600, color: C.text, wordBreak: "break-word" }}>{children}</div>
  </div>
);

const Kpi: React.FC<{
  label: string;
  value: string;
  tone?: Tone;
  negative?: boolean;
  foot?: React.ReactNode;
  hint?: string;
  index: number;
  cols: number;
  pad: number;
}> = ({ label, value, tone, negative, foot, hint, index, cols, pad }) => (
  <div
    title={hint}
    style={{
      padding: `10px ${pad}px`,
      minWidth: 0,
      borderLeft: index % cols === 0 ? "none" : `1px solid ${C.line}`,
      borderTop: index >= cols ? `1px solid ${C.line}` : "none",
    }}
  >
    <div style={{ fontSize: 12, color: C.sub, display: "flex", alignItems: "center", whiteSpace: "nowrap" }}>
      {tone && <Dot tone={tone} />}
      <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
    </div>
    <div
      style={{
        fontSize: 17,
        fontWeight: 600,
        lineHeight: 1.35,
        color: negative ? C.red : C.text,
        fontVariantNumeric: "tabular-nums",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      {value}
    </div>
    <div style={{ fontSize: 11, color: C.sub, minHeight: 15, whiteSpace: "nowrap" }}>{foot ?? "\u00A0"}</div>
  </div>
);

/* ---------- Main ---------- */
const ProductInsights: React.FC = () => {
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const phone = !screens.md; // phones: edge-to-edge, no side margin
  const desktop = !!screens.lg; // desktop: everything fits one screen
  const pad = phone ? 12 : 20;

  const [lang, setLang] = useState<Lang>("bn");
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [draftDays, setDraftDays] = useState<number | null>(DEFAULT_DAYS);
  const [data, setData] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab>("best");
  const [pages, setPages] = useState({ best: 1, weak: 1 });
  const [openIds, setOpenIds] = useState<string[]>([]); // phone: expanded cards
  const t = T[lang];

  const locale = lang === "bn" ? "bn-BD" : "en-US";
  const money = (n: number | null | undefined) => `${t.cur}${Math.round(n ?? 0).toLocaleString(locale)}`;
  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });
  const pct = (n: number) => `${num(n)}%`;
  const fmtDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : "—";

  /* ---------- fit to one screen (desktop) ---------- */
  const rootRef = useRef<HTMLDivElement>(null);
  const tableBoxRef = useRef<HTMLDivElement>(null);
  const [pageHeight, setPageHeight] = useState<number | undefined>();
  const [rowH, setRowH] = useState(40);

  useLayoutEffect(() => {
    if (!desktop) {
      setPageHeight(undefined);
      return;
    }
    const calc = () => {
      const el = rootRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setPageHeight(Math.max(window.innerHeight - top - BOTTOM_GAP, 560));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [desktop]);

  useLayoutEffect(() => {
    if (!desktop) return;
    const box = tableBoxRef.current;
    if (!box) return;
    const calc = () => {
      const free = box.clientHeight - TABLE_HEAD_H - 6;
      setRowH(Math.min(MAX_ROW_H, Math.max(MIN_ROW_H, Math.floor(free / PAGE_SIZE))));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(box);
    return () => ro.disconnect();
  }, [desktop, pageHeight, loading, data]);

  /* ---------- data ---------- */
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setPages({ best: 1, weak: 1 });
    axios
      .get<Insights>(API_URL, {
        params: { days, lang, page: 1, limit: 50 },
        headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_NAME)}` },
      })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [days, lang]);

  const s = data?.summary;

  const stockSplit = useMemo(() => {
    if (!s) return [];
    const good = Math.max(s.inventoryValueAtCost - s.deadStockValue - s.slowStockValue, 0);
    return [
      { name: t.good, value: good, color: C.ink },
      { name: t.slow, value: s.slowStockValue, color: C.mid },
      { name: t.dead, value: s.deadStockValue, color: C.red },
    ];
  }, [s, t]);

  // highest 5 and lowest 5 by profit, so the chart stays small
  const profitChart = useMemo(() => {
    if (!data) return [];
    const all = [...data.topProducts.data, ...data.weakProducts.data]
      .filter((p) => p.unitsSold > 0)
      .reduce<Product[]>((acc, p) => (acc.find((x) => x.productId === p.productId) ? acc : [...acc, p]), [])
      .sort((a, b) => b.profit - a.profit)
      .map((p) => ({ name: p.name, profit: Math.round(p.profit) }));
    return all.length <= 10 ? all : [...all.slice(0, 5), ...all.slice(-5)];
  }, [data]);

  const sortedActions = useMemo(
    () => [...(data?.nextMonthActions || [])].sort((a, b) => a.priority - b.priority),
    [data]
  );

  const applyDays = (d: number | null) => {
    if (!d || d < 1) return;
    const v = Math.min(Math.round(d), 365);
    setDraftDays(v);
    setDays(v);
  };

  /* ---------- download ---------- */
  const downloadCsv = () => {
    if (!data || !s) return;
    const rows: unknown[][] = [];
    rows.push([t.title], [t.sub(s.windowDays)], []);
    rows.push([t.analyzed, s.productsAnalyzed], [t.soldCount, s.productsSold]);
    rows.push([t.revenue, s.revenue], [t.profit, s.profit]);
    rows.push([t.margin, `${s.avgMarginPct}%`], [t.target, `${s.targetMarginPct}%`]);
    rows.push([t.stockValueFull, s.inventoryValueAtCost]);
    rows.push([t.deadValue, s.deadStockValue], [`${t.deadValue} (${t.deadPct})`, `${s.deadStockPctOfInventory}%`]);
    rows.push([t.slowValue, s.slowStockValue], [t.stuck, s.cashReleasePotential], []);

    rows.push([t.todo]);
    rows.push([t.priority, t.advice, t.todo, "", t.stuckMoney]);
    sortedActions.forEach((a) =>
      rows.push([a.priority, t.actionName[a.type] || a.type, a.title, a.detail, a.estimatedValue ?? ""])
    );
    rows.push([]);

    const head = [
      t.product, t.sold, t.rev, t.cost, t.prof, t.marg, t.unitCost, t.avgPrice, t.inStock,
      t.stockWorth, t.cover, t.tied, t.lastSale, t.advice, t.sellAtLeast, t.clearAt, t.worst,
    ];
    const productRow = (p: Product) => [
      p.name, p.unitsSold, p.revenue, p.cost, p.profit, `${p.marginPct}%`, p.unitCost, p.avgSellingPrice,
      p.stock, p.stockValueAtCost, p.coverDays ?? "", p.valueTiedUp ?? "", fmtDate(p.lastSale),
      (p.actions || [p.action]).map((a) => t.actionName[a] || a).join(" / ") + " — " + p.reason,
      p.suggestedMinPrice ?? "", p.suggestedClearancePrice ?? "",
      (p.issues || []).map((i) => t.issueName[i] || i).join(" / "),
    ];
    rows.push([t.best], head, ...data.topProducts.data.map(productRow), []);
    rows.push([t.worst], head, ...data.weakProducts.data.map(productRow));

    const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `product-insights-${s.windowDays}days-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const goAnalysis = (p: Product) => navigate(PRODUCT_ANALYSIS_ROUTE(p.productId));

  /* ---------- shared renderers ---------- */
  const profitText = (v: number) => (
    <span style={{ fontWeight: 600, color: v < 0 ? C.red : C.text, fontVariantNumeric: "tabular-nums" }}>
      {v < 0 ? "−" : ""}
      {money(Math.abs(v))}
    </span>
  );

  const actionMarks = (p: Product, limit?: number) => {
    const list = p.actions || [p.action];
    return (
      <>
        {(limit ? list.slice(0, limit) : list).map((a) => (
          <Mark key={a} tone={actionTone(a)}>
            {t.actionName[a] || a}
          </Mark>
        ))}
        {limit && list.length > limit ? <Text type="secondary" style={{ fontSize: 12 }}>+{list.length - limit}</Text> : null}
      </>
    );
  };

  const issueMarks = (p: Product) =>
    (p.issues || []).map((i) => (
      <Mark key={i} tone={issueTone(i)}>
        {t.issueName[i] || i}
      </Mark>
    ));

  const lastSaleText = (p: Product) =>
    p.daysSinceLastSale === null ? t.never : `${t.daysAgo(p.daysSinceLastSale)} · ${fmtDate(p.lastSale)}`;

  const detailGrid = (p: Product, cols: string) => (
    <>
      <div style={{ display: "grid", gridTemplateColumns: cols, gap: "10px 16px" }}>
        <Metric label={t.cost}>{money(p.cost)}</Metric>
        <Metric label={t.unitCost}>{money(p.unitCost)}</Metric>
        <Metric label={t.avgPrice}>{money(p.avgSellingPrice)}</Metric>
        <Metric label={t.stockWorth}>{money(p.stockValueAtCost)}</Metric>
        <Metric label={t.cover}>{p.coverDays === null ? "—" : `${num(p.coverDays)} ${t.daysUnit}`}</Metric>
        <Metric label={t.tied}>
          {p.valueTiedUp ? <span style={{ color: C.red }}>{money(p.valueTiedUp)}</span> : "—"}
        </Metric>
        <Metric label={t.lastSale}>{lastSaleText(p)}</Metric>
        {p.suggestedMinPrice ? <Metric label={t.sellAtLeast}>{money(p.suggestedMinPrice)}</Metric> : null}
        {p.suggestedClearancePrice ? <Metric label={t.clearAt}>{money(p.suggestedClearancePrice)}</Metric> : null}
      </div>
      <div style={{ marginTop: 10, fontSize: 12.5, color: C.text, lineHeight: 1.5 }}>
        <div style={{ marginBottom: 4 }}>{actionMarks(p)}</div>
        <Text style={{ color: C.sub, fontSize: 12.5 }}>{p.reason}</Text>
      </div>
    </>
  );

  /* ---------- desktop table ---------- */
  const columns: ColumnsType<Product> = [
    {
      title: t.product,
      dataIndex: "name",
      width: 214,
      ellipsis: true,
      render: (name: string, p) => (
        <div style={{ display: "flex", alignItems: "center", minWidth: 0, gap: 8 }}>
          <Text strong ellipsis={{ tooltip: name }} style={{ minWidth: 0 }}>
            {name}
          </Text>
          <span style={{ flex: "none" }}>{issueMarks(p).slice(0, 1)}</span>
        </div>
      ),
    },
    { title: t.sold, dataIndex: "unitsSold", width: 74, align: "right", render: (v: number) => num(v) },
    { title: t.revShort, dataIndex: "revenue", width: 92, align: "right", render: (v: number) => money(v) },
    { title: t.prof, dataIndex: "profit", width: 92, align: "right", render: (v: number) => profitText(v) },
    {
      title: t.marg,
      dataIndex: "marginPct",
      width: 76,
      align: "right",
      render: (v: number) => <span style={{ color: v < 0 ? C.red : C.text }}>{pct(v)}</span>,
    },
    { title: t.inStock, dataIndex: "stock", width: 74, align: "right", render: (v: number) => num(v) },
    {
      title: t.advice,
      key: "advice",
      width: 170,
      render: (_: unknown, p) => <div style={{ overflow: "hidden" }}>{actionMarks(p, 1)}</div>,
    },
    {
      key: "analysis",
      width: 124,
      align: "right",
      render: (_: unknown, p) => (
        <Button type="link" size="small" onClick={() => goAnalysis(p)} style={{ padding: 0, fontWeight: 500 }}>
          {t.analysis} <ArrowRightOutlined />
        </Button>
      ),
    },
  ];

  const tabItems = [
    { key: "best", label: `${t.tabBest} (${data?.topProducts.data.length ?? 0})` },
    { key: "weak", label: `${t.tabWeak} (${data?.weakProducts.data.length ?? 0})` },
    { key: "todo", label: `${t.todo} (${sortedActions.length})` },
  ];
  const tabHint = tab === "best" ? t.bestHint : tab === "weak" ? t.worstHint : t.todoHint;
  const currentList = tab === "best" ? data?.topProducts.data ?? [] : tab === "weak" ? data?.weakProducts.data ?? [] : [];
  const currentPage = tab === "todo" ? 1 : pages[tab];
  const slice = currentList.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const setPage = (p: number) => tab !== "todo" && setPages((prev) => ({ ...prev, [tab]: p }));

  const todoList = (
    <div>
      {sortedActions.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.noData} style={{ padding: 24 }} />
      ) : (
        sortedActions.map((a, i) => (
          <div
            key={`${a.type}-${i}`}
            style={{
              display: "grid",
              gridTemplateColumns: "28px minmax(0,1fr) auto",
              gap: 10,
              padding: `10px ${desktop ? 4 : pad}px`,
              borderTop: i === 0 ? "none" : `1px solid ${C.line}`,
              alignItems: "start",
            }}
          >
            <span style={{ fontSize: 12, color: C.sub, paddingTop: 2, fontVariantNumeric: "tabular-nums" }}>
              {num(a.priority)}.
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}>
                <Mark tone={actionTone(a.type)}>{t.actionName[a.type] || a.type}</Mark>
                <Text strong style={{ fontSize: 13 }}>
                  {a.title}
                </Text>
              </div>
              <Text style={{ fontSize: 12.5, color: C.sub }}>{a.detail}</Text>
            </div>
            {a.estimatedValue ? (
              <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <div style={{ fontSize: 11, color: C.sub }}>{t.stuckMoney}</div>
                <div style={{ fontWeight: 600, color: C.red, fontSize: 13 }}>{money(a.estimatedValue)}</div>
              </div>
            ) : (
              <span />
            )}
          </div>
        ))
      )}
    </div>
  );

  /* ---------- phone / tablet product row ---------- */
  const flowRow = (p: Product) => {
    const open = openIds.includes(p.productId);
    return (
      <div key={p.productId} style={{ padding: `12px ${pad}px`, borderTop: `1px solid ${C.line}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
          <div style={{ minWidth: 0 }}>
            <Text strong style={{ fontSize: 14, wordBreak: "break-word" }}>
              {p.name}
            </Text>
            <div style={{ marginTop: 2 }}>{issueMarks(p)}</div>
          </div>
          <div style={{ textAlign: "right", flex: "none" }}>
            <div style={{ fontSize: 11, color: C.sub }}>{t.prof}</div>
            <div style={{ fontSize: 15 }}>{profitText(p.profit)}</div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 10, marginTop: 10 }}>
          <Metric label={t.sold}>{num(p.unitsSold)}</Metric>
          <Metric label={t.revShort}>{money(p.revenue)}</Metric>
          <Metric label={t.marg}>
            <span style={{ color: p.marginPct < 0 ? C.red : C.text }}>{pct(p.marginPct)}</span>
          </Metric>
          <Metric label={t.inStock}>{num(p.stock)}</Metric>
        </div>

        {open && (
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px dashed ${C.line}` }}>
            {detailGrid(p, "repeat(2, minmax(0,1fr))")}
          </div>
        )}

        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <Button
            size="small"
            onClick={() =>
              setOpenIds((ids) => (ids.includes(p.productId) ? ids.filter((x) => x !== p.productId) : [...ids, p.productId]))
            }
          >
            {open ? t.lessInfo : t.moreInfo}
          </Button>
          <Button size="small" type="primary" onClick={() => goAnalysis(p)} style={{ flex: 1 }}>
            {t.analysis} <ArrowRightOutlined />
          </Button>
        </div>
      </div>
    );
  };

  /* ---------- controls ---------- */
  const daysControl = (
    <Space size={8} wrap style={{ width: phone ? "100%" : undefined }}>
      <Segmented
        size="small"
        block={phone}
        value={DAY_PRESETS.includes(days) ? days : -1}
        onChange={(v) => applyDays(v as number)}
        options={DAY_PRESETS.map((d) => ({ label: phone ? `${d}` : `${d} ${t.daysUnit}`, value: d }))}
        style={phone ? { width: "100%" } : undefined}
      />
      <Space.Compact size="small">
        <InputNumber
          size="small"
          min={1}
          max={365}
          value={draftDays}
          onChange={(v) => setDraftDays(v)}
          onPressEnter={() => applyDays(draftDays)}
          placeholder={t.custom}
          style={{ width: 64 }}
        />
        <Button size="small" onClick={() => applyDays(draftDays)}>
          {t.apply}
        </Button>
      </Space.Compact>
    </Space>
  );

  const header = (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        padding: desktop ? "0 0 10px" : `12px ${pad}px`,
        flex: "none",
      }}
    >
      <div style={{ minWidth: 0 }}>
        <Space size={6} align="center">
          <Title level={phone ? 5 : 4} style={{ margin: 0, fontWeight: 600 }}>
            {t.title}
          </Title>
          <Popover
            placement="bottomLeft"
            title={t.guideTitle}
            content={<div style={{ maxWidth: 320, fontSize: 13, lineHeight: 1.55 }}>{t.guide}</div>}
          >
            <InfoCircleOutlined style={{ color: C.sub, cursor: "pointer" }} />
          </Popover>
        </Space>
        <div style={{ fontSize: 12.5, color: C.sub }}>{t.sub(s?.windowDays ?? days)}</div>
      </div>

      <div
        className="no-print"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          width: phone ? "100%" : undefined,
        }}
      >
        {!phone && <Text style={{ fontSize: 12.5, color: C.sub }}>{t.rangeLabel}</Text>}
        {daysControl}
        <Segmented
          size="small"
          value={lang}
          onChange={(v) => setLang(v as Lang)}
          options={[
            { label: "বাংলা", value: "bn" },
            { label: "English", value: "en" },
          ]}
        />
        <Dropdown
          disabled={!data}
          trigger={["click"]}
          menu={{
            items: [
              { key: "csv", icon: <FileExcelOutlined />, label: t.dlCsv },
              { key: "print", icon: <PrinterOutlined />, label: t.dlPrint },
            ],
            onClick: ({ key }) => (key === "csv" ? downloadCsv() : window.print()),
          }}
        >
          <Button type="primary" size="small" icon={<DownloadOutlined />}>
            {t.download}
          </Button>
        </Dropdown>
      </div>
    </div>
  );

  /* ---------- KPI strip ---------- */
  const kpiCols = phone ? 2 : screens.xl ? 8 : 4;
  const kpiPad = phone ? 12 : 14;
  const marginOk = s ? s.avgMarginPct >= s.targetMarginPct : true;

  const kpiStrip = s && (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${kpiCols}, minmax(0, 1fr))`,
        borderTop: `1px solid ${C.line}`,
        borderBottom: `1px solid ${C.line}`,
        flex: "none",
      }}
    >
      <Kpi index={0} cols={kpiCols} pad={kpiPad} label={t.revenue} value={money(s.revenue)} />
      <Kpi
        index={1}
        cols={kpiCols}
        pad={kpiPad}
        label={t.profit}
        value={`${s.profit < 0 ? "−" : ""}${money(Math.abs(s.profit))}`}
        negative={s.profit < 0}
        tone={s.profit < 0 ? "red" : undefined}
      />
      <Kpi
        index={2}
        cols={kpiCols}
        pad={kpiPad}
        label={t.margin}
        value={pct(s.avgMarginPct)}
        tone={marginOk ? "blue" : "red"}
        foot={`${t.target}: ${pct(s.targetMarginPct)}`}
      />
      <Kpi
        index={3}
        cols={kpiCols}
        pad={kpiPad}
        label={t.soldCount}
        value={`${num(s.productsSold)} / ${num(s.productsAnalyzed)}`}
        foot={t.analyzed}
      />
      <Kpi index={4} cols={kpiCols} pad={kpiPad} label={t.stockValue} value={money(s.inventoryValueAtCost)} />
      <Kpi
        index={5}
        cols={kpiCols}
        pad={kpiPad}
        label={t.deadValue}
        value={money(s.deadStockValue)}
        tone="red"
        foot={`${pct(s.deadStockPctOfInventory)} ${t.deadPct}`}
      />
      <Kpi index={6} cols={kpiCols} pad={kpiPad} label={t.slowValue} value={money(s.slowStockValue)} tone="gray" />
      <Kpi index={7} cols={kpiCols} pad={kpiPad} label={t.stuck} value={money(s.cashReleasePotential)} tone="red" hint={t.stuckHint} />
    </div>
  );

  /* ---------- left column: stock health + chart ---------- */
  const tooltipStyle = {
    background: "#fff",
    border: `1px solid ${C.line}`,
    borderRadius: 6,
    boxShadow: "none",
    fontSize: 12,
    color: C.text,
  };

  const stockBlock = s && (
    <div>
      <Label hint={`${t.stockValueFull}: ${money(s.inventoryValueAtCost)}`}>{t.stockSplit}</Label>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 8 }}>
        <div style={{ width: 104, height: 104, flex: "none" }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={stockSplit} dataKey="value" innerRadius={32} outerRadius={50} paddingAngle={2} stroke="none">
                {stockSplit.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <RTooltip formatter={(v: number) => money(v)} contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          {stockSplit.map((d) => (
            <div key={d.name} style={{ fontSize: 12.5 }}>
              <div style={{ display: "flex", alignItems: "center", color: C.sub }}>
                <span
                  style={{ width: 8, height: 8, borderRadius: 2, background: d.color, marginRight: 6, flex: "none" }}
                />
                {d.name}
              </div>
              <div style={{ fontWeight: 600, marginLeft: 14, fontVariantNumeric: "tabular-nums" }}>{money(d.value)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const chartBlock = (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: desktop ? 1 : undefined }}>
      <Label hint={t.chartHint}>{t.chart}</Label>
      {profitChart.length ? (
        <div style={{ flex: desktop ? 1 : undefined, height: desktop ? undefined : 220, minHeight: 150, marginTop: 6 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={profitChart} layout="vertical" margin={{ left: 0, right: 8, top: 0, bottom: 0 }}>
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="name"
                width={96}
                interval={0}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: C.text }}
                tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)}
              />
              <RTooltip
                formatter={(v: number) => [money(v), v < 0 ? t.lossWord : t.profitWord]}
                cursor={{ fill: "rgba(0,0,0,0.04)" }}
                contentStyle={tooltipStyle}
              />
              <Bar dataKey="profit" radius={[0, 3, 3, 0]} barSize={12}>
                {profitChart.map((d) => (
                  <Cell key={d.name} fill={d.profit < 0 ? C.red : C.ink} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.noData} />
      )}
    </div>
  );

  /* ---------- right panel (tabs) ---------- */
  const tabs = (
    <Tabs
      size="small"
      activeKey={tab}
      onChange={(k) => setTab(k as Tab)}
      items={tabItems}
      tabBarStyle={{ margin: 0, padding: phone ? `0 ${pad}px` : 0 }}
    />
  );

  const showFooter = tab !== "todo" && currentList.length > 0;
  const pagination = showFooter && (
    <Pagination
      simple={phone}
      size="small"
      current={currentPage}
      pageSize={PAGE_SIZE}
      total={currentList.length}
      onChange={setPage}
      showSizeChanger={false}
      hideOnSinglePage
    />
  );

  const desktopPanel = (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 }}>
      {tabs}
      <div ref={tableBoxRef} style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        {tab === "todo" ? (
          todoList
        ) : (
          <Table<Product>
            className="pi-table"
            rowKey="productId"
            size="small"
            columns={columns}
            dataSource={slice}
            pagination={false}
            tableLayout="fixed"
            scroll={{ x: 900 }}
            expandable={{
              columnWidth: 36,
              expandedRowRender: (p) => <div className="pi-detail">{detailGrid(p, "repeat(4, minmax(0,1fr))")}</div>,
            }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.noData} /> }}
          />
        )}
      </div>
      <div
        style={{
          flex: "none",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          padding: "6px 0 0",
          borderTop: `1px solid ${C.line}`,
          minHeight: 34,
        }}
      >
        <Text style={{ fontSize: 12, color: C.sub }} ellipsis>
          {tabHint}
        </Text>
        {pagination}
      </div>
    </div>
  );

  const flowPanel = (
    <div>
      {tabs}
      <div style={{ fontSize: 12, color: C.sub, padding: `8px ${pad}px` }}>{tabHint}</div>
      {tab === "todo" ? todoList : slice.length ? slice.map(flowRow) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.noData} style={{ padding: 24 }} />
      )}
      {showFooter && (
        <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 16px", borderTop: `1px solid ${C.line}` }}>
          {pagination}
        </div>
      )}
    </div>
  );

  /* ---------- render ---------- */
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: C.ink,
          colorLink: C.ink,
          colorLinkHover: C.sub,
          colorBgContainer: "transparent",
          colorText: C.text,
          colorBorder: C.line,
          borderRadius: 6,
          fontSize: 13,
          fontFamily: `"Hind Siliguri","Noto Sans Bengali",-apple-system,"Segoe UI",Roboto,sans-serif`,
        },
        components: {
          Table: {
            headerBg: "transparent",
            headerColor: C.sub,
            headerSplitColor: "transparent",
            rowHoverBg: "rgba(0,0,0,0.025)",
            borderColor: C.line,
            cellPaddingBlockSM: 0,
            cellPaddingInlineSM: 8,
          },
          Tabs: {
            inkBarColor: C.ink,
            itemSelectedColor: C.ink,
            itemHoverColor: C.ink,
            itemActiveColor: C.ink,
            horizontalItemGutter: 24,
            titleFontSizeSM: 13,
          },
          Segmented: { itemSelectedBg: C.ink, itemSelectedColor: "#fff" },
          Button: { defaultShadow: "none", primaryShadow: "none" },
        },
      }}
    >
      <style>{`
        @media print { .no-print { display: none !important; } }
        .pi-table .ant-table-cell { white-space: nowrap; vertical-align: middle; }
        .pi-table .ant-table-thead > tr > th {
          height: ${TABLE_HEAD_H}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
          font-weight: 500;
          font-size: 12px;
        }
        .pi-table .ant-table-tbody > tr > td {
          height: ${rowH}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .pi-table .ant-table-tbody > tr.ant-table-expanded-row > td { height: auto; background: transparent; }
        .pi-table .ant-table-tbody > tr.ant-table-expanded-row > td.ant-table-cell { padding: 0 !important; }
        .pi-table .ant-table-content { min-height: ${TABLE_HEAD_H + rowH * PAGE_SIZE}px; }
        .pi-detail { padding: 10px 12px 12px 44px; border-bottom: 1px solid ${C.line}; white-space: normal; }
      `}</style>

      <div
        ref={rootRef}
        style={{
          boxSizing: "border-box",
          width: "100%",
          padding: desktop ? "4px 20px 0" : 0,
          display: "flex",
          flexDirection: "column",
          overflow: desktop ? "hidden" : undefined,
          height: desktop ? pageHeight : undefined,
        }}
      >
        {header}

        {error && (
          <div style={{ padding: `8px ${desktop ? 0 : pad}px`, fontSize: 13 }}>
            <Mark tone="red">{t.loadErr}</Mark>
          </div>
        )}

        {loading && !data ? (
          <div style={{ padding: `16px ${desktop ? 0 : pad}px` }}>
            <Skeleton active paragraph={{ rows: 8 }} />
          </div>
        ) : data && s ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: desktop ? 1 : undefined,
              minHeight: 0,
              opacity: loading ? 0.5 : 1,
              transition: "opacity .2s",
              pointerEvents: loading ? "none" : "auto",
            }}
          >
            {kpiStrip}

            {desktop ? (
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  display: "grid",
                  gridTemplateColumns: "280px minmax(0, 1fr)",
                  gap: 24,
                  paddingTop: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                    minHeight: 0,
                    paddingRight: 24,
                    borderRight: `1px solid ${C.line}`,
                  }}
                >
                  {stockBlock}
                  {chartBlock}
                </div>
                {desktopPanel}
              </div>
            ) : (
              <>
                <div style={{ padding: `14px ${pad}px`, borderBottom: `1px solid ${C.line}` }}>{stockBlock}</div>
                <div style={{ padding: `14px ${pad}px`, borderBottom: `1px solid ${C.line}` }}>{chartBlock}</div>
                {flowPanel}
              </>
            )}
          </div>
        ) : null}
      </div>
    </ConfigProvider>
  );
};

export default ProductInsights;