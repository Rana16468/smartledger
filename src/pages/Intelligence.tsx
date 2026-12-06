import React, { useMemo, useRef, useState } from "react";
import {
  Button,
  Collapse,
  ConfigProvider,
  DatePicker,
  Dropdown,
  Empty,
  Grid,
  Pagination,
  Popover,
  Progress,
  Select,
  Spin,
  Table,
  Typography,
  message,
} from "antd";
import type { MenuProps } from "antd";
import type { ColumnsType, TableProps } from "antd/es/table";
import type { SorterResult } from "antd/es/table/interface";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import {
  DownloadOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  InfoCircleOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useGetWiningProductQuery } from "../redux/features/productApi";
import ErrorPage from "../components/Error/ErrorPage";

/*
  ডাউনলোডের জন্য দুটো প্যাকেজ লাগবে:
    npm i html2canvas jspdf
*/

const { Text } = Typography;
const { RangePicker } = DatePicker;

/* ---------------- types ---------------- */

type Flag = "BLUE" | "RED";
type SortBy = "rank" | "profit" | "margin" | "qtySold" | "daysInStock";
type SortOrder = "asc" | "desc";
type ExportKind = "pdf" | "png";

type Supplier = {
  name: string | null;
  phone: string | null;
  companyName: string;
};

type ProductRow = {
  rank: number;
  productName: string;
  suppliers: Supplier[];
  flag: Flag;
  reason: string;
  buyingPrice: number;
  sellingPrice: number;
  qtySold: number;
  revenue: number;
  productCost: number;
  profit: number;
  marginPercent: number;
  sellThroughPercent: number;
  unitsPerDay: number;
  stockLeft: number;
  stockValue: number;
  daysInStock: number;
  potentialProfit: number;
};

type Overview = {
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  overallMarginPercent: number;
  expectedExtraProfitFromStock: number;
  blueCount: number;
  redCount: number;
};

type WinningProductResponse = {
  data: {
    filter: { startDate: string | null; endDate: string | null };
    overview: Overview;
    products: ProductRow[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
};

/* ---------------- constants / helpers ---------------- */

// লাল/নীল শুধু চিহ্ন (marker) হিসেবে। বাকি সব কালো-সাদা-ধূসর।
const C = {
  BLUE: "#1677ff",
  RED: "#ff4d4f",
  INK: "#141414",
  MUTED: "#6b6b6b",
  LINE: "#e4e4e4",
  ORANGE: "#d46b08",
};

const FONT = `"Noto Sans Bengali","Hind Siliguri","Segoe UI",Roboto,Arial,sans-serif`;

const COLUMN_TO_SORT: Record<string, SortBy> = {
  rank: "rank",
  profit: "profit",
  marginPercent: "margin",
  qtySold: "qtySold",
  daysInStock: "daysInStock",
};

const money = (n: number) =>
  `৳ ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n ?? 0)}`;

const num = (n: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n ?? 0);

const shortName = (v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v);

const profitColor = (v: number) => (v < 0 ? C.RED : C.INK);

const dot = (color: string): React.CSSProperties => ({
  width: 8,
  height: 8,
  borderRadius: "50%",
  background: color,
  display: "inline-block",
  flexShrink: 0,
});

const REASONS: Record<string, { text: string; tip: string }> = {
  "No sales in this period": {
    text: "এই সময়ে একটাও বিক্রি হয়নি",
    tip: "দাম একটু কমিয়ে বা অফার দিয়ে বিক্রি বাড়ানোর কথা ভাবতে পারেন।",
  },
  "Selling at a loss": {
    text: "লোকসানে বিক্রি হচ্ছে (কেনার চেয়ে কম দামে বিক্রি)",
    tip: "বিক্রির দাম বাড়ানো দরকার।",
  },
  "Low margin": {
    text: "লাভ খুব কম (১০০ টাকা বিক্রিতে ১০ টাকার কম)",
    tip: "দাম একটু বাড়ানো যায় কি না দেখুন।",
  },
  "Good sales and good margin": {
    text: "বিক্রিও ভালো, লাভও ভালো",
    tip: "মাল শেষ হওয়ার আগে আবার কিনে রাখতে পারেন।",
  },
};

/* ---------- ক্লিক করলে সহজ ভাষায় ব্যাখ্যা ---------- */

const HELP = {
  rank: {
    title: "ক্রম (র‍্যাঙ্ক)",
    text: "লাভের হিসাবে পণ্যের সিরিয়াল। ১ নম্বর মানে এই পণ্য থেকে আপনি সবচেয়ে বেশি লাভ করেছেন।",
  },
  status: {
    title: "অবস্থা",
    text: (
      <>
        <b>ভালো চলছে:</b> এই সময়ে বিক্রি হয়েছে এবং ১০০ টাকা বিক্রিতে অন্তত ১০
        টাকা লাভ হয়েছে।
        <br />
        <b>নজর দিন:</b> হয় বিক্রি হয়নি, নয়তো লোকসানে বা খুব কম লাভে বিক্রি
        হয়েছে।
      </>
    ),
  },
  supplier: {
    title: "সাপ্লায়ার",
    text: "এই পণ্য আপনি যার কাছ থেকে কিনেছেন, তার নাম ও ফোন নম্বর।",
  },
  buyingPrice: {
    title: "কেনা দাম (প্রতি পিস)",
    text: "একটা পণ্য গড়ে কত টাকায় কিনেছেন। যেমন ২৫ টাকায় কিনলে এখানে ৳ ২৫ দেখাবে।",
  },
  sellingPrice: {
    title: "বিক্রির দাম (প্রতি পিস)",
    text: "একটা পণ্য গড়ে কত টাকায় বিক্রি করেছেন (আপনার ইনভয়েস থেকে)। কিছু বিক্রি না হলে ০ দেখাবে।",
  },
  qtySold: {
    title: "কত পিস বিক্রি হয়েছে",
    text: "আপনার বাছাই করা সময়ে মোট কত পিস বিক্রি হয়েছে।",
  },
  revenue: {
    title: "মোট বিক্রি (টাকা)",
    text: "এই পণ্য বিক্রি করে মোট যত টাকা পেয়েছেন। যেমন ৩ পিস × ৫০ টাকা = ১৫০ টাকা।",
  },
  productCost: {
    title: "কেনা খরচ",
    text: "যে পিসগুলো বিক্রি হয়েছে, সেগুলো কিনতে মোট যত টাকা লেগেছিল। যেমন ৩ পিস × ২৫ টাকা = ৭৫ টাকা।",
  },
  profit: {
    title: "লাভ",
    text: "বিক্রির টাকা থেকে কেনার খরচ বাদ দিলে যা থাকে। যেমন ১৫০ − ৭৫ = ৭৫ টাকা লাভ। দোকান ভাড়া, বেতন ইত্যাদি খরচ এতে ধরা হয়নি। দাগ (−) থাকলে লোকসান।",
  },
  margin: {
    title: "লাভের হার",
    text: "১০০ টাকা বিক্রি করলে কত টাকা লাভ থাকে। যেমন ৫০% মানে ১০০ টাকা বিক্রিতে ৫০ টাকা লাভ। ১০% এর নিচে হলে লাল দেখায়।",
  },
  sellThrough: {
    title: "কেনা মালের কত অংশ বিক্রি হয়েছে",
    text: "যত পণ্য কিনেছিলেন তার কত শতাংশ এখন পর্যন্ত (সব সময়ে) বিক্রি হয়ে গেছে। যেমন ১০০ পিস কিনে ৪০ পিস বিক্রি হলে ৪০%।",
  },
  unitsPerDay: {
    title: "প্রতিদিন গড়ে কত পিস বিক্রি",
    text: "বাছাই করা সময়ে গড়ে প্রতিদিন কত পিস বিক্রি হয়। এটা দেখে বুঝবেন কতদিনে মাল শেষ হতে পারে।",
  },
  stockLeft: {
    title: "স্টকে আছে",
    text: "এখনো দোকানে বা গুদামে যত পিস বিক্রি না হয়ে পড়ে আছে।",
  },
  stockValue: {
    title: "স্টকের দাম",
    text: "পড়ে থাকা মালগুলো কিনতে যত টাকা লেগেছিল। অর্থাৎ এই টাকা এখন মালের মধ্যে আটকে আছে।",
  },
  daysInStock: {
    title: "কতদিন ধরে পড়ে আছে",
    text: "সবচেয়ে পুরোনো যে মাল এখনো বিক্রি হয়নি, সেটা কত দিন ধরে পড়ে আছে। ৩০ দিনের বেশি হলে কমলা রঙ দেখায়।",
  },
  potentialProfit: {
    title: "সম্ভাব্য আরও লাভ",
    text: "পড়ে থাকা মাল যদি এখনকার মতো লাভে বিক্রি হয়, তাহলে আরও প্রায় কত টাকা লাভ হতে পারে। এটা শুধু অনুমান, নিশ্চিত নয়।",
  },
  totalRevenue: {
    title: "মোট বিক্রি",
    text: "বাছাই করা সময়ে সব পণ্য বিক্রি করে আপনি মোট যত টাকা পেয়েছেন।",
  },
  totalCost: {
    title: "বিক্রি হওয়া মালের কেনা খরচ",
    text: "যে মালগুলো বিক্রি হয়েছে সেগুলো কিনতে মোট যত টাকা লেগেছিল। দোকান ভাড়া, বেতন, বিদ্যুৎ বিল ইত্যাদি এতে ধরা হয়নি।",
  },
  totalProfit: {
    title: "মোট লাভ",
    text: "মোট বিক্রি থেকে কেনা খরচ বাদ দিলে যা থাকে। দাগ (−) থাকলে মোট লোকসান। দোকান ভাড়া, বেতন ইত্যাদি খরচ বাদ দেওয়ার আগের লাভ।",
  },
  overallMargin: {
    title: "মোট লাভের হার",
    text: "সব পণ্য মিলিয়ে ১০০ টাকা বিক্রি করলে গড়ে কত টাকা লাভ থাকে।",
  },
  extraProfit: {
    title: "স্টকের মাল বিক্রি হলে সম্ভাব্য লাভ",
    text: "এখন যে মাল পড়ে আছে, সেটা যদি এখনকার মতো লাভে বিক্রি হয়, তাহলে আরও প্রায় কত টাকা লাভ হতে পারে। এটা শুধু অনুমান।",
  },
  periodChart: {
    title: "পণ্য অনুযায়ী লাভ",
    text: "প্রতিটা পণ্য থেকে কত টাকা লাভ হয়েছে। নীল মানে ভালো চলছে, লাল মানে নজর দেওয়া দরকার। শুধু এই পেজে যে পণ্যগুলো দেখা যাচ্ছে সেগুলো আছে।",
  },
  pieChart: {
    title: "ভালো বনাম নজর দেওয়ার পণ্য",
    text: "আপনার মোট কয়টা পণ্য ভালো চলছে আর কয়টার দিকে নজর দেওয়া দরকার, তার ভাগ।",
  },
} as const;

type HelpKey = keyof typeof HELP;

const helpContent = (k: HelpKey) => (
  <div style={{ maxWidth: "min(280px, 75vw)", lineHeight: 1.7, fontSize: 13 }}>
    {HELP[k].text}
  </div>
);

const HelpIcon = ({ k }: { k: HelpKey }) => (
  <Popover trigger="click" title={HELP[k].title} content={helpContent(k)}>
    <span
      role="button"
      aria-label={`${HELP[k].title} কী?`}
      onClick={(e) => e.stopPropagation()}
      style={{
        cursor: "pointer",
        color: C.MUTED,
        marginLeft: 5,
        fontSize: 12,
      }}>
      <QuestionCircleOutlined />
    </span>
  </Popover>
);

const Label = ({ text, k }: { text: string; k: HelpKey }) => (
  <Popover trigger="click" title={HELP[k].title} content={helpContent(k)}>
    <span style={{ cursor: "pointer" }}>
      {text} <QuestionCircleOutlined style={{ color: C.MUTED, fontSize: 11 }} />
    </span>
  </Popover>
);

const colTitle = (text: string, k: HelpKey) => (
  <span style={{ whiteSpace: "nowrap" }}>
    {text}
    <HelpIcon k={k} />
  </span>
);

/* লাল/নীল শুধু ছোট গোল চিহ্ন, লেখা কালো */
const StatusMark = ({ flag }: { flag: Flag }) => {
  const good = flag === "BLUE";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        whiteSpace: "nowrap",
      }}>
      <span style={dot(good ? C.BLUE : C.RED)} />
      <span style={{ fontWeight: 600, color: C.INK }}>
        {good ? "ভালো চলছে" : "নজর দিন"}
      </span>
    </span>
  );
};

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "rank:asc", label: "ক্রম (সেরা আগে)" },
  { value: "rank:desc", label: "ক্রম (শেষের পণ্য আগে)" },
  { value: "profit:desc", label: "লাভ: বেশি থেকে কম" },
  { value: "profit:asc", label: "লাভ: কম থেকে বেশি" },
  { value: "margin:desc", label: "লাভের হার: বেশি থেকে কম" },
  { value: "margin:asc", label: "লাভের হার: কম থেকে বেশি" },
  { value: "qtySold:desc", label: "বিক্রি: বেশি থেকে কম" },
  { value: "qtySold:asc", label: "বিক্রি: কম থেকে বেশি" },
  { value: "daysInStock:desc", label: "বেশিদিন পড়ে থাকা মাল আগে" },
  { value: "daysInStock:asc", label: "কমদিন পড়ে থাকা মাল আগে" },
];

/* ---------------- ছোট কম্পোনেন্ট ---------------- */

const FieldLabel = ({ children }: { children: React.ReactNode }) => (
  <div
    style={{ fontSize: 12, color: C.MUTED, marginBottom: 3, lineHeight: 1.3 }}>
    {children}
  </div>
);

const Field = ({
  label,
  k,
  children,
}: {
  label: string;
  k: HelpKey;
  children: React.ReactNode;
}) => (
  <div style={{ minWidth: 0 }}>
    <FieldLabel>
      <Label text={label} k={k} />
    </FieldLabel>
    <div
      style={{
        fontWeight: 600,
        fontSize: 14,
        wordBreak: "break-word",
        color: C.INK,
      }}>
      {children}
    </div>
  </div>
);

const SectionHead = ({
  title,
  sub,
  k,
}: {
  title: string;
  sub?: string;
  k?: HelpKey;
}) => (
  <div style={{ marginBottom: 8 }}>
    <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>
      {k ? <Label text={title} k={k} /> : title}
    </div>
    {sub && <div style={{ fontSize: 12.5, color: C.MUTED }}>{sub}</div>}
  </div>
);

type KpiItem = {
  title: string;
  k: HelpKey;
  value: string;
  danger?: boolean;
  dotColor?: string;
  caption?: string;
};

const KpiStrip = ({
  items,
  lg,
  mobile,
}: {
  items: KpiItem[];
  lg: boolean;
  mobile: boolean;
}) => {
  const cols = lg ? items.length : mobile ? 2 : 4;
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
            padding: mobile ? "10px 12px" : "12px 16px",
            borderRight:
              (i + 1) % cols !== 0 && i !== items.length - 1
                ? `1px solid ${C.LINE}`
                : "none",
            borderBottom:
              !lg && i < lastRowStart ? `1px solid ${C.LINE}` : "none",
            minWidth: 0,
          }}>
          <div
            style={{
              fontSize: 12.5,
              color: C.MUTED,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}>
            {it.dotColor && <span style={dot(it.dotColor)} />}
            <Label text={it.title} k={it.k} />
          </div>
          <div
            style={{
              fontSize: mobile ? 18 : 22,
              fontWeight: 700,
              lineHeight: 1.3,
              color: it.danger ? C.RED : C.INK,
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
  value: "ALL" | Flag;
  onChange: (v: "ALL" | Flag) => void;
  items: {
    value: "ALL" | Flag;
    label: string;
    count: number;
    dotColor?: string;
  }[];
}) => (
  <div
    style={{
      display: "flex",
      gap: 22,
      overflowX: "auto",
      whiteSpace: "nowrap",
    }}>
    {items.map((it) => {
      const active = it.value === value;
      return (
        <button
          key={it.value}
          type="button"
          onClick={() => onChange(it.value)}
          style={{
            background: "none",
            border: "none",
            borderBottom: `2px solid ${active ? C.INK : "transparent"}`,
            padding: "8px 0",
            cursor: "pointer",
            fontSize: 14.5,
            fontWeight: active ? 700 : 500,
            color: active ? C.INK : C.MUTED,
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            fontFamily: "inherit",
          }}>
          {it.dotColor && <span style={dot(it.dotColor)} />}
          {it.label} ({it.count})
        </button>
      );
    })}
  </div>
);

const expandIcon = ({
  expanded,
  onExpand,
  record,
}: {
  expanded: boolean;
  onExpand: (r: ProductRow, e: React.MouseEvent<HTMLElement>) => void;
  record: ProductRow;
}) => (
  <span
    role="button"
    aria-label={expanded ? "বন্ধ করুন" : "আরও তথ্য"}
    onClick={(e) => onExpand(record, e)}
    style={{
      width: 22,
      height: 22,
      border: `1px solid ${C.LINE}`,
      borderRadius: "50%",
      display: "inline-grid",
      placeItems: "center",
      cursor: "pointer",
      fontSize: 14,
      lineHeight: 1,
      userSelect: "none",
    }}>
    {expanded ? "−" : "+"}
  </span>
);

const SupplierList = ({ list }: { list: Supplier[] }) =>
  list?.length ? (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {list.map((s) => (
        <div key={`${s.companyName}-${s.phone}`} style={{ lineHeight: 1.4 }}>
          <div style={{ fontWeight: 600 }}>{s.companyName}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {[s.name, s.phone].filter(Boolean).join(" · ")}
          </Text>
        </div>
      ))}
    </div>
  ) : (
    <Text type="secondary">—</Text>
  );

/* ফোন/ট্যাবলেটের জন্য কার্ড */
const ProductCard = ({ p }: { p: ProductRow }) => {
  const reason = REASONS[p.reason];
  const perPiece = p.sellingPrice - p.buyingPrice;

  return (
    <div
      style={{
        borderBottom: `1px solid ${C.LINE}`,
        padding: "12px 12px 6px",
        background: "#fff",
      }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          alignItems: "flex-start",
        }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: C.MUTED }}>
            <Label text={`ক্রম #${p.rank}`} k="rank" />
          </div>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              wordBreak: "break-word",
              lineHeight: 1.3,
            }}>
            {p.productName}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0, fontSize: 13 }}>
          <StatusMark flag={p.flag} />
          <div style={{ fontSize: 12, marginTop: 2 }}>
            <Label text="এটা কী?" k="status" />
          </div>
        </div>
      </div>

      <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6 }}>
        <b>{reason?.text ?? p.reason}</b>
        {reason?.tip && <div style={{ color: C.MUTED }}>{reason.tip}</div>}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "10px 12px",
          marginTop: 10,
          paddingTop: 10,
          borderTop: `1px dashed ${C.LINE}`,
        }}>
        <Field label="কত পিস বিক্রি" k="qtySold">
          {p.qtySold} পিস
        </Field>
        <Field label="মোট বিক্রি" k="revenue">
          {money(p.revenue)}
        </Field>
        <Field label="কেনা খরচ" k="productCost">
          {money(p.productCost)}
        </Field>
        <Field label="লাভ" k="profit">
          <span style={{ color: profitColor(p.profit) }}>
            {money(p.profit)}
          </span>
        </Field>
        <Field label="কেনা দাম (প্রতি পিস)" k="buyingPrice">
          {money(p.buyingPrice)}
        </Field>
        <Field label="বিক্রির দাম (প্রতি পিস)" k="sellingPrice">
          {money(p.sellingPrice)}
        </Field>
      </div>

      <div style={{ marginTop: 10 }}>
        <FieldLabel>
          <Label text="লাভের হার" k="margin" />
        </FieldLabel>
        <Progress
          percent={Math.max(0, Math.min(100, p.marginPercent))}
          size={["100%", 8] as unknown as "small"}
          format={() => `${num(p.marginPercent)}%`}
          strokeColor={p.marginPercent >= 10 ? C.INK : C.RED}
        />
        {p.qtySold > 0 && (
          <div style={{ fontSize: 12, color: C.MUTED }}>
            প্রতি পিসে {perPiece >= 0 ? "লাভ" : "লোকসান"}{" "}
            {money(Math.abs(perPiece))}
          </div>
        )}
      </div>

      <Collapse
        ghost
        size="small"
        style={{ marginTop: 4 }}
        items={[
          {
            key: "more",
            label: (
              <span style={{ fontSize: 13, color: C.MUTED }}>
                স্টক ও সাপ্লায়ারের তথ্য
              </span>
            ),
            children: (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "10px 12px",
                }}>
                <Field label="স্টকে আছে" k="stockLeft">
                  {p.stockLeft} পিস
                </Field>
                <Field label="স্টকের দাম" k="stockValue">
                  {money(p.stockValue)}
                </Field>
                <Field label="কতদিন ধরে পড়ে আছে" k="daysInStock">
                  <span
                    style={{ color: p.daysInStock > 30 ? C.ORANGE : C.INK }}>
                    {p.daysInStock} দিন
                  </span>
                </Field>
                <Field label="প্রতিদিন গড়ে বিক্রি" k="unitsPerDay">
                  {num(p.unitsPerDay)} পিস
                </Field>
                <Field label="কেনা মালের কত অংশ বিক্রি" k="sellThrough">
                  {num(p.sellThroughPercent)}%
                </Field>
                <Field label="সম্ভাব্য আরও লাভ" k="potentialProfit">
                  {money(p.potentialProfit)}
                </Field>
                <div style={{ gridColumn: "1 / -1" }}>
                  <Field label="সাপ্লায়ার" k="supplier">
                    <SupplierList list={p.suppliers} />
                  </Field>
                </div>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};

/* ---------------- ডাউনলোডের জন্য রিপোর্ট শিট (স্ক্রিনের বাইরে রেন্ডার হয়) ---------------- */

const PAGE_W = 1123; // A4 landscape @96dpi
const PAGE_H = 794;
const FIRST_PAGE_ROWS = 11;
const OTHER_PAGE_ROWS = 16;

const ExportSheet = ({
  rootRef,
  products,
  overview,
  periodText,
  flagText,
}: {
  rootRef: React.RefObject<HTMLDivElement>;
  products: ProductRow[];
  overview?: Overview;
  periodText: string;
  flagText: string;
}) => {
  const chunks: ProductRow[][] = [products.slice(0, FIRST_PAGE_ROWS)];
  for (let i = FIRST_PAGE_ROWS; i < products.length; i += OTHER_PAGE_ROWS) {
    chunks.push(products.slice(i, i + OTHER_PAGE_ROWS));
  }
  const total = chunks.length;
  const generated = new Date().toLocaleString("en-GB");

  const widths = [50, 230, 125, 90, 110, 110, 110, 80, 70, 68];
  const heads = [
    "ক্রম",
    "পণ্য",
    "অবস্থা",
    "বিক্রি",
    "মোট বিক্রি",
    "কেনা খরচ",
    "লাভ",
    "লাভের হার",
    "স্টক",
    "দিন",
  ];
  const right = [false, false, false, true, true, true, true, true, true, true];

  const cell: React.CSSProperties = {
    height: 34,
    padding: "0 8px",
    borderBottom: `1px solid ${C.LINE}`,
    fontSize: 13,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  };

  const kpis: { label: string; value: string; danger?: boolean }[] = [
    { label: "মোট বিক্রি", value: money(overview?.totalRevenue ?? 0) },
    { label: "কেনা খরচ", value: money(overview?.totalCost ?? 0) },
    {
      label: "মোট লাভ",
      value: money(overview?.totalProfit ?? 0),
      danger: (overview?.totalProfit ?? 0) < 0,
    },
    {
      label: "লাভের হার",
      value: `${num(overview?.overallMarginPercent ?? 0)}%`,
    },
    {
      label: "স্টক বিক্রি হলে সম্ভাব্য লাভ",
      value: money(overview?.expectedExtraProfitFromStock ?? 0),
    },
  ];

  return (
    <div
      style={{ position: "fixed", left: -10000, top: 0, zIndex: -1 }}
      aria-hidden>
      <div
        id="export-root"
        ref={rootRef}
        style={{
          width: PAGE_W,
          background: "#fff",
          fontFamily: FONT,
          color: C.INK,
        }}>
        {chunks.map((rows, pi) => (
          <div
            key={pi}
            data-page
            style={{
              width: PAGE_W,
              height: PAGE_H,
              boxSizing: "border-box",
              padding: "32px 40px",
              position: "relative",
              background: "#fff",
              overflow: "hidden",
            }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                borderBottom: `2px solid ${C.INK}`,
                paddingBottom: 8,
              }}>
              <div style={{ fontSize: 22, fontWeight: 700 }}>
                পণ্য লাভ-লোকসান রিপোর্ট
              </div>
              <div style={{ fontSize: 13, color: C.MUTED }}>
                সময়: {periodText} · ধরন: {flagText}
              </div>
            </div>

            {pi === 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, 1fr)",
                  gap: 10,
                  margin: "14px 0 16px",
                }}>
                {kpis.map((k) => (
                  <div
                    key={k.label}
                    style={{
                      border: `1px solid ${C.LINE}`,
                      borderRadius: 6,
                      padding: "8px 12px",
                    }}>
                    <div style={{ fontSize: 12, color: C.MUTED }}>
                      {k.label}
                    </div>
                    <div
                      style={{
                        fontSize: 18,
                        fontWeight: 700,
                        color: k.danger ? C.RED : C.INK,
                      }}>
                      {k.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                tableLayout: "fixed",
                marginTop: pi === 0 ? 0 : 14,
              }}>
              <colgroup>
                {widths.map((w, i) => (
                  <col key={i} style={{ width: w }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  {heads.map((h, i) => (
                    <th
                      key={h}
                      style={{
                        ...cell,
                        height: 36,
                        fontWeight: 700,
                        textAlign: right[i] ? "right" : "left",
                        borderBottom: `2px solid ${C.INK}`,
                      }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.productName}>
                    <td style={{ ...cell, fontWeight: 700 }}>#{p.rank}</td>
                    <td style={{ ...cell, fontWeight: 600 }}>
                      {p.productName}
                    </td>
                    <td style={cell}>
                      <StatusMark flag={p.flag} />
                    </td>
                    <td style={{ ...cell, textAlign: "right" }}>
                      {p.qtySold} পিস
                    </td>
                    <td style={{ ...cell, textAlign: "right" }}>
                      {money(p.revenue)}
                    </td>
                    <td style={{ ...cell, textAlign: "right" }}>
                      {money(p.productCost)}
                    </td>
                    <td
                      style={{
                        ...cell,
                        textAlign: "right",
                        fontWeight: 700,
                        color: profitColor(p.profit),
                      }}>
                      {money(p.profit)}
                    </td>
                    <td
                      style={{
                        ...cell,
                        textAlign: "right",
                        color: p.marginPercent < 10 ? C.RED : C.INK,
                      }}>
                      {num(p.marginPercent)}%
                    </td>
                    <td style={{ ...cell, textAlign: "right" }}>
                      {p.stockLeft}
                    </td>
                    <td
                      style={{
                        ...cell,
                        textAlign: "right",
                        color: p.daysInStock > 30 ? C.ORANGE : C.INK,
                      }}>
                      {p.daysInStock}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div
              style={{
                position: "absolute",
                left: 40,
                right: 40,
                bottom: 18,
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11,
                color: C.MUTED,
                borderTop: `1px solid ${C.LINE}`,
                paddingTop: 6,
              }}>
              <span>তৈরির সময়: {generated}</span>
              <span>
                পৃষ্ঠা {pi + 1} / {total}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ---------------- page ---------------- */

const Intelligence = () => {
  const screens = Grid.useBreakpoint();
  const mobile = !screens.md; // ফোন
  const lg = !!screens.lg; // ল্যাপটপ/ডেস্কটপ
  const useCards = !lg; // ফোন/ট্যাবলেটে কার্ড, ল্যাপটপ/ডেস্কটপে টেবিল
  const pad = mobile ? 12 : lg ? 24 : 16;

  const [startDate, setStartDate] = useState<Dayjs | null>(null);
  const [endDate, setEndDate] = useState<Dayjs | null>(null);
  const [flag, setFlag] = useState<"ALL" | Flag>("ALL");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState<SortBy>("rank");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [exporting, setExporting] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  const params = useMemo(
    () => ({
      page,
      limit,
      sortBy,
      sortOrder,
      ...(flag !== "ALL" && { flag }),
      ...(startDate && { startDate: startDate.format("YYYY-MM-DD") }),
      ...(endDate && { endDate: endDate.format("YYYY-MM-DD") }),
    }),
    [page, limit, sortBy, sortOrder, flag, startDate, endDate],
  );

  const { data, isLoading, isFetching, error } =
    useGetWiningProductQuery(params);

  if (error) return <ErrorPage error={error} />;

  const result = (data as WinningProductResponse | undefined)?.data;
  const overview = result?.overview;
  const products = result?.products ?? [];
  const pagination = result?.pagination;

  const periodText =
    startDate || endDate
      ? `${startDate?.format("DD MMM YYYY") ?? "শুরু"} থেকে ${endDate?.format("DD MMM YYYY") ?? "আজ"}`
      : "সব সময়";
  const flagText =
    flag === "ALL" ? "সব পণ্য" : flag === "BLUE" ? "ভালো চলছে" : "নজর দিন";

  const resetFilters = () => {
    setStartDate(null);
    setEndDate(null);
    setFlag("ALL");
    setPage(1);
    setLimit(10);
    setSortBy("rank");
    setSortOrder("asc");
  };

  const handleTableChange: TableProps<ProductRow>["onChange"] = (
    _pag,
    _filters,
    sorter,
  ) => {
    const s = (
      Array.isArray(sorter) ? sorter[0] : sorter
    ) as SorterResult<ProductRow>;
    const nextSort =
      s?.order && s.columnKey ? COLUMN_TO_SORT[String(s.columnKey)] : undefined;

    if (nextSort && s.order) {
      setSortBy(nextSort);
      setSortOrder(s.order === "ascend" ? "asc" : "desc");
    } else {
      setSortBy("rank");
      setSortOrder("asc");
    }
    setPage(1);
  };

  const sortState = (key: string) =>
    COLUMN_TO_SORT[key] === sortBy
      ? sortOrder === "asc"
        ? "ascend"
        : "descend"
      : null;

  /* ---------- ডাউনলোড (শুধু এই পেজের পণ্যের ডেটা, PDF বা PNG) ---------- */

  const handleExport = async (kind: ExportKind) => {
    if (!products.length) {
      message.warning("ডাউনলোড করার মতো কোনো পণ্য নেই");
      return;
    }
    setExporting(true);
    const hide = message.loading("ফাইল তৈরি হচ্ছে...", 0);
    try {
      await new Promise((r) => setTimeout(r, 200));
      const root = sheetRef.current;
      if (!root) throw new Error("export sheet not ready");

      const html2canvas = (await import("html2canvas")).default;
      const opts = {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        onclone: (doc: Document) => {
          const wrap = doc.getElementById("export-root")?.parentElement;
          if (wrap) wrap.style.left = "0px";
        },
      };
      const stamp = new Date().toISOString().slice(0, 10);

      if (kind === "png") {
        const canvas = await html2canvas(root, opts);
        const blob: Blob | null = await new Promise((res) =>
          canvas.toBlob(res, "image/png"),
        );
        if (!blob) throw new Error("png failed");
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `winning-products_${stamp}.png`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({
          orientation: "landscape",
          unit: "pt",
          format: "a4",
        });
        const pw = pdf.internal.pageSize.getWidth();
        const ph = pdf.internal.pageSize.getHeight();
        const pages = Array.from(
          root.querySelectorAll<HTMLElement>("[data-page]"),
        );
        for (let i = 0; i < pages.length; i += 1) {
          const canvas = await html2canvas(pages[i], opts);
          if (i > 0) pdf.addPage();
          pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pw, ph);
        }
        pdf.save(`winning-products_${stamp}.pdf`);
      }
      message.success("ডাউনলোড শুরু হয়েছে");
    } catch (e) {
      console.error(e);
      message.error("ডাউনলোড করা যায়নি, আবার চেষ্টা করুন");
    } finally {
      hide();
      setExporting(false);
    }
  };

  const downloadItems: MenuProps["items"] = [
    { key: "pdf", icon: <FilePdfOutlined />, label: "PDF হিসেবে ডাউনলোড" },
    {
      key: "png",
      icon: <FileImageOutlined />,
      label: "PNG ছবি হিসেবে ডাউনলোড",
    },
  ];

  /* ---------- টেবিল কলাম (ল্যাপটপ/ডেস্কটপ) ---------- */

  const columns: ColumnsType<ProductRow> = [
    {
      title: "পণ্য",
      dataIndex: "productName",
      key: "productName",
      width: 270,
      render: (v: string, r) => (
        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "baseline",
            minWidth: 0,
          }}>
          <span style={{ color: C.MUTED, fontSize: 12, flexShrink: 0 }}>
            {r.rank}
          </span>
          <b style={{ wordBreak: "break-word" }}>{v}</b>
        </div>
      ),
    },
    {
      title: colTitle("বিক্রি", "qtySold"),
      dataIndex: "qtySold",
      key: "qtySold",
      width: 120,
      align: "right",
      sorter: true,
      sortDirections: ["descend", "ascend"],
      sortOrder: sortState("qtySold"),
      render: (v: number) => num(v),
    },
    {
      title: colTitle("মোট বিক্রি", "revenue"),
      dataIndex: "revenue",
      key: "revenue",
      width: 150,
      align: "right",
      render: (v: number) => money(v),
    },
    {
      title: colTitle("লাভ", "profit"),
      dataIndex: "profit",
      key: "profit",
      width: 150,
      align: "right",
      sorter: true,
      sortDirections: ["descend", "ascend"],
      sortOrder: sortState("profit"),
      render: (v: number) => (
        <b style={{ color: profitColor(v) }}>{money(v)}</b>
      ),
    },
    {
      title: colTitle("লাভের হার", "margin"),
      dataIndex: "marginPercent",
      key: "marginPercent",
      width: 140,
      align: "right",
      sorter: true,
      sortDirections: ["descend", "ascend"],
      sortOrder: sortState("marginPercent"),
      render: (v: number) => (
        <span style={{ color: v < 10 ? C.RED : C.INK }}>{num(v)}%</span>
      ),
    },
    {
      title: colTitle("স্টকে আছে", "stockLeft"),
      dataIndex: "stockLeft",
      key: "stockLeft",
      width: 130,
      align: "right",
      render: (v: number) => num(v),
    },
    {
      title: colTitle("অবস্থা", "status"),
      dataIndex: "flag",
      key: "flag",
      width: 340,
      render: (v: Flag, r) => {
        const text = REASONS[r.reason]?.text ?? r.reason;
        return (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              maxWidth: "100%",
            }}
            title={text}>
            <span style={dot(v === "BLUE" ? C.BLUE : C.RED)} />
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}>
              {text}
            </span>
          </span>
        );
      },
    },
  ];

  /* ---------- চার্ট ও সারাংশ ---------- */

  const blue = overview?.blueCount ?? 0;
  const red = overview?.redCount ?? 0;
  const totalCount = blue + red;
  const hasFlags = totalCount > 0;
  const flagSplit = [
    { name: "ভালো চলছে", value: blue, color: C.BLUE },
    { name: "নজর দিন", value: red, color: C.RED },
  ];
  const pct = (n: number) =>
    totalCount ? Math.round((n / totalCount) * 100) : 0;

  const summary = (() => {
    if (!overview) return null;
    if (!overview.totalRevenue) {
      return "এই সময়ে কোনো বিক্রি পাওয়া যায়নি। তারিখ বদলে দেখতে পারেন।";
    }
    const profit = overview.totalProfit;
    const word = profit >= 0 ? "লাভ" : "লোকসান";
    return `এই সময়ে ${money(overview.totalRevenue)} টাকার পণ্য বিক্রি হয়েছে, কেনা খরচ ${money(overview.totalCost)}। ${word} ${money(Math.abs(profit))}। ১০০ টাকা বিক্রিতে গড়ে প্রায় ${money(Math.abs(overview.overallMarginPercent))} ${word}।${
      (overview.expectedExtraProfitFromStock ?? 0) > 0
        ? ` স্টকের মাল একই লাভে বিক্রি হলে আরও প্রায় ${money(overview.expectedExtraProfitFromStock)} লাভ হতে পারে।`
        : ""
    }`;
  })();

  const kpis: KpiItem[] = [
    {
      title: "মোট বিক্রি",
      k: "totalRevenue",
      value: money(overview?.totalRevenue ?? 0),
    },
    {
      title: "কেনা খরচ",
      k: "totalCost",
      value: money(overview?.totalCost ?? 0),
    },
    {
      title: "মোট লাভ",
      k: "totalProfit",
      value: money(overview?.totalProfit ?? 0),
      danger: (overview?.totalProfit ?? 0) < 0,
    },
    {
      title: "লাভের হার",
      k: "overallMargin",
      value: `${num(overview?.overallMarginPercent ?? 0)}%`,
    },
    {
      title: "স্টক বিক্রি হলে সম্ভাব্য লাভ",
      k: "extraProfit",
      value: money(overview?.expectedExtraProfitFromStock ?? 0),
    },
    {
      title: "ভালো চলছে",
      k: "status",
      value: `${blue} টি`,
      dotColor: C.BLUE,
      caption: hasFlags ? `মোট পণ্যের ${pct(blue)}%` : undefined,
    },
    {
      title: "নজর দিন",
      k: "status",
      value: `${red} টি`,
      dotColor: C.RED,
      caption: hasFlags ? `মোট পণ্যের ${pct(red)}%` : undefined,
    },
  ];

  if (isLoading) {
    return (
      <div style={{ display: "grid", placeItems: "center", minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  const chartHeight = Math.max(200, Math.min(products.length * 28 + 20, 360));

  const pager = (
    <Pagination
      size="small"
      current={pagination?.page ?? page}
      pageSize={pagination?.limit ?? limit}
      total={pagination?.total ?? 0}
      showSizeChanger={!mobile}
      showLessItems
      pageSizeOptions={[10, 20, 50, 100]}
      onChange={(p, s) => {
        setPage(p);
        setLimit(s);
      }}
    />
  );

  const guide = (
    <div
      style={{ maxWidth: "min(340px, 80vw)", lineHeight: 1.75, fontSize: 13 }}>
      {summary && (
        <div style={{ marginBottom: 8 }}>
          <b>এক নজরে: </b>
          {summary}
        </div>
      )}
      <div>
        <span style={dot(C.BLUE)} /> <b>ভালো চলছে:</b> বিক্রি হয়েছে এবং ১০০
        টাকা বিক্রিতে অন্তত ১০ টাকা লাভ।
      </div>
      <div>
        <span style={dot(C.RED)} /> <b>নজর দিন:</b> বিক্রি হয়নি, অথবা লোকসানে
        বা খুব কম লাভে বিক্রি হয়েছে।
      </div>
      <div>
        <b>লাভ</b> মানে বিক্রির টাকা থেকে শুধু কেনা খরচ বাদ। দোকান ভাড়া, বেতন
        ইত্যাদি ধরা হয়নি।
      </div>
      <div>
        <QuestionCircleOutlined /> চিহ্নে ক্লিক বা ট্যাপ করলে যেকোনো শব্দের মানে
        সহজ ভাষায় দেখা যাবে।
      </div>
    </div>
  );

  const downloadBtn = (
    <Dropdown
      menu={{
        items: downloadItems,
        onClick: ({ key }) => handleExport(key as ExportKind),
      }}
      trigger={["click"]}
      disabled={exporting || !products.length}>
      <Button type="primary" icon={<DownloadOutlined />} loading={exporting}>
        ডাউনলোড
      </Button>
    </Dropdown>
  );

  /* ---------- বাঁ পাশের অংশ: ডোনাট + লাভের বার ---------- */

  const donutBlock = (
    <div>
      <SectionHead
        title="ভালো বনাম নজর দেওয়ার পণ্য"
        sub={`মোট ${totalCount} টি পণ্য`}
        k="pieChart"
      />
      {hasFlags ? (
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <PieChart width={132} height={132}>
            <Pie
              data={flagSplit}
              dataKey="value"
              nameKey="name"
              innerRadius={40}
              outerRadius={64}
              stroke="#fff"
              strokeWidth={2}
              isAnimationActive={false}>
              {flagSplit.map((s) => (
                <Cell key={s.name} fill={s.color} />
              ))}
            </Pie>
            <ChartTooltip />
          </PieChart>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {flagSplit.map((s) => (
              <div key={s.name}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 14,
                  }}>
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      background: s.color,
                      display: "inline-block",
                      borderRadius: 2,
                    }}
                  />
                  {s.name}
                </div>
                <div style={{ fontSize: 13, color: C.MUTED, paddingLeft: 17 }}>
                  {s.value} টি · {pct(s.value)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="এই ফিল্টারে কোনো তথ্য নেই"
        />
      )}
    </div>
  );

  const barBlock = (
    <div>
      <SectionHead
        title="কোন পণ্যে কত লাভ"
        sub="এই পেজের পণ্য · নীল ভালো, লাল নজর দিন"
        k="periodChart"
      />
      {products.length ? (
        <ResponsiveContainer width="100%" height={chartHeight}>
          <BarChart
            data={products}
            layout="vertical"
            margin={{ left: 0, right: 8, top: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="productName"
              width={mobile ? 96 : 118}
              tick={{ fontSize: 12.5, fill: C.INK }}
              tickFormatter={shortName}
              axisLine={false}
              tickLine={false}
            />
            <ChartTooltip
              formatter={(v: number) => money(v)}
              cursor={{ fill: "transparent" }}
            />
            <Bar
              dataKey="profit"
              name="লাভ"
              radius={[0, 3, 3, 0]}
              barSize={13}
              isAnimationActive={false}>
              {products.map((p) => (
                <Cell
                  key={p.productName}
                  fill={p.flag === "BLUE" ? C.BLUE : C.RED}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="এই ফিল্টারে কোনো তথ্য নেই"
        />
      )}
    </div>
  );

  const tabItems = [
    { value: "ALL" as const, label: "সব পণ্য", count: totalCount },
    {
      value: "BLUE" as const,
      label: "ভালো চলছে",
      count: blue,
      dotColor: C.BLUE,
    },
    { value: "RED" as const, label: "নজর দিন", count: red, dotColor: C.RED },
  ];

  const sortSelect = (
    <Select
      style={{ width: mobile ? "100%" : 230 }}
      value={`${sortBy}:${sortOrder}`}
      options={SORT_OPTIONS}
      onChange={(v) => {
        const [sb, so] = v.split(":");
        setSortBy(sb as SortBy);
        setSortOrder(so as SortOrder);
        setPage(1);
      }}
    />
  );

  return (
    <ConfigProvider
      theme={{
        token: {
          fontSize: 14,
          colorPrimary: "#141414",
          borderRadius: 6,
          colorText: "#141414",
          controlHeight: mobile ? 38 : 34,
        },
        components: {
          Table: {
            cellPaddingBlockSM: 9,
            cellPaddingInlineSM: 10,
            headerBg: "#ffffff",
            headerColor: "#6b6b6b",
            headerSplitColor: "transparent",
            headerSortActiveBg: "#ffffff",
            headerSortHoverBg: "#ffffff",
            borderColor: "#ececec",
            fontSize: 13.5,
          },
        },
      }}>
      <div style={{ fontSize: 14, color: C.INK }}>
        {/* হেডার */}
        <div
          style={{
            display: "flex",
            flexDirection: mobile ? "column" : "row",
            justifyContent: "space-between",
            alignItems: mobile ? "stretch" : "flex-end",
            gap: mobile ? 12 : 16,
            padding: `${mobile ? 12 : 20}px ${pad}px ${mobile ? 12 : 14}px`,
          }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 10,
            }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    fontSize: mobile ? 19 : 24,
                    fontWeight: 700,
                    lineHeight: 1.3,
                  }}>
                  কোন পণ্যে লাভ, কোন পণ্যে সমস্যা
                </span>
                <Popover
                  trigger="click"
                  title="এই পাতা কীভাবে পড়বেন?"
                  content={guide}>
                  <InfoCircleOutlined
                    style={{ cursor: "pointer", color: C.MUTED, fontSize: 15 }}
                  />
                </Popover>
              </div>
              <div style={{ fontSize: 13, color: C.MUTED }}>
                সময়: {periodText}
              </div>
            </div>
            {mobile && <div style={{ flexShrink: 0 }}>{downloadBtn}</div>}
          </div>

          {mobile ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                <FieldLabel>শুরুর তারিখ</FieldLabel>
                <DatePicker
                  style={{ width: "100%" }}
                  value={startDate}
                  format="DD/MM/YYYY"
                  placeholder="শুরুর তারিখ বেছে নিন"
                  inputReadOnly
                  disabledDate={(d) =>
                    endDate ? d.isAfter(endDate, "day") : false
                  }
                  onChange={(d) => {
                    setStartDate(d);
                    setPage(1);
                  }}
                />
              </div>
              <div>
                <FieldLabel>শেষের তারিখ</FieldLabel>
                <DatePicker
                  style={{ width: "100%" }}
                  value={endDate}
                  format="DD/MM/YYYY"
                  placeholder="শেষের তারিখ বেছে নিন"
                  inputReadOnly
                  disabledDate={(d) =>
                    startDate ? d.isBefore(startDate, "day") : false
                  }
                  onChange={(d) => {
                    setEndDate(d);
                    setPage(1);
                  }}
                />
              </div>
              <Button icon={<ReloadOutlined />} onClick={resetFilters} block>
                সব ফিল্টার মুছুন
              </Button>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}>
              <span style={{ color: C.MUTED, fontSize: 13 }}>
                কোন তারিখের তথ্য
              </span>
              <RangePicker
                style={{ width: 280 }}
                value={[startDate, endDate] as [Dayjs | null, Dayjs | null]}
                allowEmpty={[true, true]}
                format="DD/MM/YYYY"
                placeholder={["শুরুর তারিখ", "শেষের তারিখ"]}
                presets={[
                  {
                    label: "গত ৭ দিন",
                    value: [dayjs().subtract(6, "day"), dayjs()],
                  },
                  {
                    label: "গত ৩০ দিন",
                    value: [dayjs().subtract(29, "day"), dayjs()],
                  },
                  {
                    label: "গত ৯০ দিন",
                    value: [dayjs().subtract(89, "day"), dayjs()],
                  },
                ]}
                onChange={(values) => {
                  setStartDate(values?.[0] ?? null);
                  setEndDate(values?.[1] ?? null);
                  setPage(1);
                }}
              />
              <Button icon={<ReloadOutlined />} onClick={resetFilters}>
                মুছুন
              </Button>
              {downloadBtn}
            </div>
          )}
        </div>

        {/* মূল সংখ্যার সারি */}
        <div style={{ padding: `0 ${mobile ? 0 : pad}px` }}>
          <KpiStrip items={kpis} lg={lg} mobile={mobile} />
        </div>

        {/* ট্যাবলেট/ফোনে এক নজরে লেখা */}
        {!lg && summary && (
          <div
            style={{
              padding: `10px ${pad}px`,
              fontSize: 13.5,
              lineHeight: 1.75,
              borderBottom: `1px solid ${C.LINE}`,
            }}>
            <b>এক নজরে: </b>
            {summary}
          </div>
        )}

        {/* মূল অংশ */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: lg ? "340px minmax(0, 1fr)" : "1fr",
            padding: `0 ${mobile ? 0 : pad}px`,
          }}>
          {/* বাঁ পাশ */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: !lg && !mobile ? "1fr 1fr" : "1fr",
              gap: lg ? 24 : mobile ? 18 : 24,
              alignContent: "start",
              padding: lg ? "18px 24px 18px 0" : `16px ${mobile ? pad : 0}px`,
              borderRight: lg ? `1px solid ${C.LINE}` : "none",
              borderBottom: lg ? "none" : `1px solid ${C.LINE}`,
              minWidth: 0,
            }}>
            {donutBlock}
            {barBlock}
          </div>

          {/* ডান পাশ */}
          <div
            style={{
              minWidth: 0,
              padding: lg ? "14px 0 12px 24px" : `12px ${mobile ? 0 : 0}px`,
            }}>
            <div
              style={{
                display: "flex",
                flexDirection: mobile ? "column" : "row",
                justifyContent: "space-between",
                alignItems: mobile ? "stretch" : "center",
                gap: 8,
                padding: mobile ? `0 ${pad}px` : 0,
                borderBottom: mobile ? "none" : `1px solid ${C.LINE}`,
              }}>
              <TabBar
                value={flag}
                items={tabItems}
                onChange={(v) => {
                  setFlag(v);
                  setPage(1);
                }}
              />
              {sortSelect}
            </div>
            {mobile && (
              <div
                style={{ borderBottom: `1px solid ${C.LINE}`, marginTop: 6 }}
              />
            )}

            {useCards ? (
              <Spin spinning={isFetching}>
                {products.length ? (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: mobile
                        ? "1fr"
                        : "repeat(auto-fill, minmax(360px, 1fr))",
                    }}>
                    {products.map((p) => (
                      <ProductCard key={p.productName} p={p} />
                    ))}
                  </div>
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="এই ফিল্টারে কোনো পণ্য পাওয়া যায়নি"
                  />
                )}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    padding: "12px 4px",
                  }}>
                  {pager}
                </div>
              </Spin>
            ) : (
              <>
                <Table<ProductRow>
                  size="small"
                  rowKey="productName"
                  columns={columns}
                  dataSource={products}
                  loading={isFetching}
                  onChange={handleTableChange}
                  pagination={false}
                  scroll={{ x: 1280, y: "max(320px, calc(100vh - 400px))" }}
                  expandable={{
                    expandIcon,
                    expandIconColumnIndex: 0,
                    columnWidth: 48,
                    expandedRowRender: (r) => (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                          gap: "14px 20px",
                          padding: "4px 4px 6px",
                        }}>
                        <Field label="কেনা দাম (প্রতি পিস)" k="buyingPrice">
                          {money(r.buyingPrice)}
                        </Field>
                        <Field label="বিক্রির দাম (প্রতি পিস)" k="sellingPrice">
                          {money(r.sellingPrice)}
                        </Field>
                        <Field label="কেনা খরচ" k="productCost">
                          {money(r.productCost)}
                        </Field>
                        <Field label="স্টকের দাম" k="stockValue">
                          {money(r.stockValue)}
                        </Field>
                        <Field label="কতদিন ধরে পড়ে আছে" k="daysInStock">
                          <span
                            style={{
                              color: r.daysInStock > 30 ? C.ORANGE : C.INK,
                            }}>
                            {r.daysInStock} দিন
                          </span>
                        </Field>
                        <Field label="প্রতিদিন গড়ে বিক্রি" k="unitsPerDay">
                          {num(r.unitsPerDay)} পিস
                        </Field>
                        <Field label="কেনা মালের কত অংশ বিক্রি" k="sellThrough">
                          {num(r.sellThroughPercent)}%
                        </Field>
                        <Field label="সম্ভাব্য আরও লাভ" k="potentialProfit">
                          {money(r.potentialProfit)}
                        </Field>
                        <div style={{ gridColumn: "1 / 3" }}>
                          <Field label="করণীয়" k="status">
                            {REASONS[r.reason]?.tip ?? "—"}
                          </Field>
                        </div>
                        <div style={{ gridColumn: "3 / 5" }}>
                          <Field label="সাপ্লায়ার" k="supplier">
                            <SupplierList list={r.suppliers} />
                          </Field>
                        </div>
                      </div>
                    ),
                  }}
                  locale={{
                    emptyText: (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="এই ফিল্টারে কোনো পণ্য পাওয়া যায়নি"
                      />
                    ),
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    paddingTop: 10,
                    borderTop: `1px solid ${C.LINE}`,
                  }}>
                  <span style={{ fontSize: 12.5, color: C.MUTED }}>
                    হেডারে ক্লিক করলে সাজানো যাবে, + চাপলে আরও তথ্য ও সাপ্লায়ার
                    দেখা যাবে।
                  </span>
                  {pager}
                </div>
              </>
            )}
          </div>
        </div>

        {exporting && (
          <ExportSheet
            rootRef={sheetRef}
            products={products}
            overview={overview}
            periodText={periodText}
            flagText={flagText}
          />
        )}
      </div>
    </ConfigProvider>
  );
};

export default Intelligence;
