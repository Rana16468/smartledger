import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  ConfigProvider,
  DatePicker,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import {
  useGetTransactionQuery,
  useDeleteTransactionMutation,
} from "../../../redux/features/transactionApi";
import ErrorPage from "../../../components/Error/ErrorPage";
import EditTransactionModal, { getErrorMessage } from "./EditTransactionModal";

const { RangePicker } = DatePicker;
const { Text } = Typography;

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

type TrxType = "PURCHASE" | "PAYMENT" | "RETURN";
type TDateRange = [Dayjs | null, Dayjs | null] | null;

interface ISupplier {
  name: string;
  phone: string;
  companyName: string;
}

interface ITransaction {
  id: string;
  supplierId: string;
  date: string;
  type: TrxType;
  amount: number;
  paymentMethod: string;
  note?: string;
  supplier?: ISupplier;
  createdAt: string; // not shown
  updatedAt: string; // not shown
}

interface ITypeBreakdown {
  _sum: { amount: number };
  type: TrxType;
}

/* -------------------------------------------------------------------------- */
/*                                 Constants                                  */
/* -------------------------------------------------------------------------- */

// প্রতি পেজে সবসময় ১০টা ডাটা (টেবিল ফিক্স)
const PAGE_SIZE = 10;
// টেবিল হেডারের উচ্চতা (px)
const HEADER_HEIGHT = 40;
// রো-এর উচ্চতা স্ক্রিন অনুযায়ী নিজে নিজে ঠিক হয়, তবে এই দুই সীমার বাইরে যাবে না
const MIN_ROW_HEIGHT = 40;
const MAX_ROW_HEIGHT = 56;
// নিচের দিকে সামান্য ফাঁকা (px), যাতে পেজ স্ক্রল না হয়
const DESKTOP_BOTTOM_GAP = 12;
// ফোনে ফিল্টার বারের বাম-ডানে ফাঁকা. 0 = পুরো স্ক্রিন জুড়ে
const MOBILE_SIDE_PAD = 0;

/* -------------------------------------------------------------------------- */
/*                      Theme: black & white (mostly white)                   */
/* -------------------------------------------------------------------------- */

const COLORS = {
  ink: "var(--app-text)",
  text: "var(--app-text)",
  muted: "var(--app-muted)",
  border: "var(--app-border)",
  surface: "var(--app-surface)",
  subtle: "var(--app-surface-muted)",
  accent: "#4f46e5",
};

const theme = {
  token: {
    colorPrimary: COLORS.accent,
    colorText: COLORS.text,
    colorTextSecondary: COLORS.muted,
    colorBorder: COLORS.border,
    colorBgContainer: COLORS.surface,
    borderRadius: 6,
    fontSize: 14,
    controlHeight: 36,
  },
  components: {
    Button: {
      primaryShadow: "none",
      defaultShadow: "none",
      defaultBorderColor: COLORS.border,
      defaultColor: COLORS.ink,
      defaultHoverBorderColor: COLORS.ink,
      defaultHoverColor: COLORS.ink,
      fontWeight: 500,
    },
    Table: {
      headerBg: COLORS.subtle,
      headerColor: COLORS.ink,
      headerSplitColor: "transparent",
      borderColor: COLORS.border,
      rowHoverBg: COLORS.subtle,
      cellPaddingBlock: 14,
    },
    Select: { optionSelectedBg: "var(--app-surface-muted)" },
  },
};

/* Types are told apart by tag style (not colour): solid / outline / grey */
const TYPE_META: Record<
  TrxType,
  { label: string; style: React.CSSProperties }
> = {
  PURCHASE: {
    label: "Purchase",
    style: { background: COLORS.ink, color: "#fff", border: `1px solid ${COLORS.ink}` },
  },
  PAYMENT: {
    label: "Payment",
    style: { background: COLORS.surface, color: COLORS.ink, border: `1px solid ${COLORS.ink}` },
  },
  RETURN: {
    label: "Return",
    style: { background: COLORS.subtle, color: COLORS.text, border: `1px solid ${COLORS.border}` },
  },
};

const METHOD_STYLE: React.CSSProperties = {
  background: COLORS.subtle,
  color: COLORS.text,
  border: `1px solid ${COLORS.border}`,
};

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const money = (n?: number) =>
  typeof n === "number"
    ? `৳ ${n.toLocaleString("en-BD", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : "—";

const fmtDate = (d?: string) => (d ? dayjs(d).format("DD MMM YYYY") : "—");

// Invoice number: last 8 characters of the id
const invoiceNo = (trx: ITransaction) =>
  `INV-${trx.id.slice(-8).toUpperCase()}`;

const currentMonthRange = (): [Dayjs, Dayjs] => [
  dayjs().startOf("month"),
  dayjs().endOf("month"),
];

/** Opens the invoice in a new window; "Save as PDF" in the print dialog downloads it */
const downloadInvoice = (
  trx: ITransaction,
  translate: (key: string) => string,
) => {
  const win = window.open("", "_blank", "width=820,height=950");
  if (!win) {
    message.error(
      translate("Pop-up blocked. Allow pop-ups to download the invoice."),
    );
    return;
  }
  const typeLabel = translate(TYPE_META[trx.type]?.label ?? trx.type);
  const row = (label: string, value: string) =>
    `<tr><td class="l">${label}</td><td>${value}</td></tr>`;

  win.document.write(`<!doctype html><html><head><meta charset="utf-8" />
  <title>${invoiceNo(trx)}</title>
  <style>
    *{box-sizing:border-box}
    body{font-family:Arial,Helvetica,sans-serif;color:#1f2937;padding:40px;max-width:740px;margin:auto}
    h1{margin:0 0 4px;font-size:28px;letter-spacing:1px}
    .muted{color:#6b7280;font-size:13px}
    .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1f2937;padding-bottom:16px;margin-bottom:24px}
    .box{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin-bottom:24px}
    .box h3{margin:0 0 8px;font-size:13px;color:#6b7280;font-weight:600}
    .box div{margin:2px 0;font-size:14px}
    table{width:100%;border-collapse:collapse}
    td{padding:11px 8px;border-bottom:1px solid #e5e7eb;font-size:14px}
    td.l{width:38%;color:#6b7280}
    .total{margin-top:24px;display:flex;justify-content:space-between;align-items:center;background:#111;color:#fff;padding:16px 20px;border-radius:8px}
    .total b{font-size:22px}
    .foot{margin-top:48px;text-align:center;color:#9ca3af;font-size:12px}
  </style></head><body>
    <div class="head">
      <div><h1>${translate("INVOICE")}</h1><div class="muted">${invoiceNo(trx)}</div></div>
      <div style="text-align:right">
        <div><b>${typeLabel}</b></div>
        <div class="muted">${fmtDate(trx.date)}</div>
      </div>
    </div>

    <div class="box">
      <h3>${translate("Supplier")}</h3>
      <div><b>${trx.supplier?.name ?? "—"}</b></div>
      <div>${trx.supplier?.companyName ?? ""}</div>
      <div class="muted">${trx.supplier?.phone ?? ""}</div>
    </div>

    <table>
      ${row(translate("Transaction type"), typeLabel)}
      ${row(translate("Payment method"), trx.paymentMethod)}
      ${row(translate("Date"), fmtDate(trx.date))}
      ${row(translate("Note"), trx.note ?? "—")}
    </table>

    <div class="total"><span>${translate("Total amount")}</span><b>${money(trx.amount)}</b></div>
    <div class="foot">${translate("Thank you for your business.")}</div>
    <script>window.onload=()=>setTimeout(()=>window.print(),300)</script>
  </body></html>`);
  win.document.close();
};

/* Shared inline styles */
const styles: Record<string, React.CSSProperties> = {
  page: { display: "flex", flexDirection: "column", gap: 12, padding: 20 },
  pageMobile: { display: "flex", flexDirection: "column", gap: 12, padding: 0 },
  title: {
    margin: 0,
    fontSize: 20,
    fontWeight: 600,
    color: COLORS.ink,
    letterSpacing: "-0.01em",
  },
  subtitle: { margin: "4px 0 0", fontSize: 13, color: COLORS.muted },
  statsGrid: {
    display: "grid",
    gap: 8,
  },
  stat: {
    background: COLORS.surface,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 8,
    padding: "8px 12px",
  },
  statLabel: { fontSize: 13, color: COLORS.muted, display: "block" },
  statValue: {
    fontSize: 20,
    fontWeight: 700,
    color: COLORS.ink,
    fontVariantNumeric: "tabular-nums",
    marginTop: 2,
    display: "block",
  },
  card: {
    background: COLORS.surface,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 8,
  },
  cardMobile: {
    background: COLORS.surface,
    borderTop: `1px solid ${COLORS.border}`,
    borderBottom: `1px solid ${COLORS.border}`,
    borderRadius: 0,
  },
  toolbar: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    alignItems: "center",
    padding: 10,
  },
  actionBtn: { width: 32, height: 32, padding: 0 },
  amountCell: { fontVariantNumeric: "tabular-nums", fontWeight: 600, color: COLORS.ink },
  tag: { marginInlineEnd: 0, borderRadius: 4, fontWeight: 500 },
  // mobile: one card, rows separated by a divider (no cards inside cards)
  cardList: { display: "flex", flexDirection: "column" },
  trxCard: {
    borderTop: `1px solid ${COLORS.border}`,
    padding: "10px 12px",
    background: COLORS.surface,
  },
  cardTop: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  cardInvoice: { fontWeight: 600, color: COLORS.accent, fontSize: 15 },
  cardAmount: {
    fontWeight: 700,
    color: COLORS.ink,
    fontSize: 16,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  cardMeta: { display: "flex", flexDirection: "column", gap: 4, marginTop: 8 },
  cardRow: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 },
  cardLabel: { color: COLORS.muted, flexShrink: 0 },
  cardValue: { textAlign: "right", wordBreak: "break-word" },
  cardActions: {
    display: "flex",
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTop: `1px solid ${COLORS.border}`,
  },
};

/* -------------------------------------------------------------------------- */
/*                                 Component                                  */
/* -------------------------------------------------------------------------- */

const ExpensePage = () => {
  const { t } = useTranslation();
  // phones (< 768px) get cards, everything else gets the table
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;

  /* ------------------------------- UI state -------------------------------- */
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [type, setType] = useState<TrxType | undefined>();
  const [range, setRange] = useState<TDateRange>(currentMonthRange());
  const [page, setPage] = useState(1);
  const limit = PAGE_SIZE; // সবসময় ১০টা
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  /* ---------- এক স্ক্রিনে ফিট: পেজের উচ্চতা ও রো-এর উচ্চতা নিজে নিজে হিসাব ---------- */
  const rootRef = useRef<HTMLDivElement>(null);
  const tableBoxRef = useRef<HTMLDivElement>(null);
  const [pageHeight, setPageHeight] = useState<number | undefined>(undefined);
  const [rowH, setRowH] = useState(48);

  // পেজের উপরের অংশ (লেআউটের হেডার ইত্যাদি) বাদ দিয়ে বাকি পুরো উচ্চতা নেয়
  useLayoutEffect(() => {
    if (isMobile) {
      setPageHeight(undefined);
      return;
    }
    const calc = () => {
      const el = rootRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setPageHeight(
        Math.max(window.innerHeight - top - DESKTOP_BOTTOM_GAP, 560),
      );
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [isMobile]);

  // টেবিল বক্সের উচ্চতা থেকে ১০টা রো-এর উচ্চতা বের করে
  useLayoutEffect(() => {
    if (isMobile) return;
    const box = tableBoxRef.current;
    if (!box) return;
    const calc = () => {
      // 16px নিচের স্ক্রলবার + 6px নিরাপদ ফাঁকা
      const free = box.clientHeight - HEADER_HEIGHT - 22;
      const next = Math.floor(free / PAGE_SIZE);
      setRowH(Math.min(MAX_ROW_HEIGHT, Math.max(MIN_ROW_HEIGHT, next)));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(box);
    return () => ro.disconnect();
  }, [isMobile, pageHeight]);

  /* ------------------------------ Data fetching ----------------------------- */

  // call the API 400ms after typing stops
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  // empty filters are not sent
  const queryArgs = useMemo(() => {
    const args: Record<string, string | number> = { page, limit };
    if (searchTerm) args.searchTerm = searchTerm;
    if (type) args.type = type;
    if (range?.[0]) args.startDate = range[0].format("YYYY-MM-DD");
    if (range?.[1]) args.endDate = range[1].format("YYYY-MM-DD");
    return args;
  }, [page, limit, searchTerm, type, range]);

  // পেজে ঢুকলেই / ট্যাবে ফিরলেই / নেট এলেই নতুন ডাটা আনবে (পুরনো cache দেখাবে না)
  const { data, isLoading, isFetching, error, refetch } =
    useGetTransactionQuery(queryArgs, {
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    });
  const [deleteTransaction] = useDeleteTransactionMutation();

  if (error) {
    return <ErrorPage error={error} />;
  }

  const allTransaction: ITransaction[] = data?.data?.data ?? [];
  const meta = data?.data?.meta;
  const summary = data?.data?.summary;
  const breakdown: ITypeBreakdown[] = summary?.typeWiseBreakdown ?? [];

  const sumOf = (t: TrxType) =>
    breakdown.find((b) => b.type === t)?._sum?.amount ?? 0;

  const stats = [
    { label: t("Total amount"), value: summary?.totalAmount ?? 0 },
    { label: t("Payment"), value: sumOf("PAYMENT") },
    { label: t("Purchase"), value: sumOf("PURCHASE") },
    { label: t("Return"), value: sumOf("RETURN") },
  ];

  /* -------------------------------- Handlers -------------------------------- */

  const handleEdit = (record: ITransaction) => setEditingId(record.id);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteTransaction(id).unwrap();
      message.success(t("Transaction deleted"));
      // if the only row of the last page was deleted, go back one page
      if (allTransaction.length === 1 && page > 1) setPage(page - 1);
    } catch (err) {
      message.error(
        getErrorMessage(err, t("Could not delete the transaction. Try again.")),
      );
    } finally {
      setDeletingId(null);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setType(undefined);
    setRange(currentMonthRange());
    setPage(1);
  };

  // ফোনে দুটো আলাদা তারিখ বাছাই (From / To): একটা RangePicker এর দুই প্যানেল ফোনের স্ক্রিনে ধরে না
  const startDate = range?.[0] ?? null;
  const endDate = range?.[1] ?? null;
  const setStart = (v: Dayjs | null) => {
    setRange(v || endDate ? [v, endDate] : null);
    setPage(1);
  };
  const setEnd = (v: Dayjs | null) => {
    setRange(v || startDate ? [startDate, v] : null);
    setPage(1);
  };

  const renderTypeTag = (v: TrxType) => (
    <Tag style={{ ...styles.tag, ...TYPE_META[v]?.style }}>
      {t(TYPE_META[v]?.label ?? v)}
    </Tag>
  );

  const renderMethodTag = (v: string) => (
    <Tag style={{ ...styles.tag, ...METHOD_STYLE }}>{v}</Tag>
  );

  const deleteConfirmProps = (id: string) => ({
    title: t("Delete this transaction?"),
    description: t("This can't be undone."),
    okText: t("Delete"),
    cancelText: t("Cancel"),
    onConfirm: () => handleDelete(id),
  });

  /* --------------------------------- Columns -------------------------------- */

  // every column has a fixed width, so the table never gets squeezed; it scrolls sideways instead
  const columns: ColumnsType<ITransaction> = [
    {
      title: "#",
      key: "sl",
      width: 60,
      fixed: "left",
      align: "center",
      render: (_v, _r, i) => (
        <span style={{ color: COLORS.muted }}>{(page - 1) * limit + i + 1}</span>
      ),
    },
    {
      title: t("Invoice"),
      key: "invoice",
      width: 140,
      fixed: "left",
      render: (_v, r) => <Text strong>{invoiceNo(r)}</Text>,
    },
    { title: t("Date"), dataIndex: "date", key: "date", width: 120, render: fmtDate },
    {
      title: t("Supplier"),
      key: "supplier",
      width: 200,
      render: (_v, r) => (
        <div style={{ lineHeight: 1.35 }}>
          <Text strong>{r.supplier?.name ?? "—"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.supplier?.phone ?? ""}
          </Text>
        </div>
      ),
    },
    {
      title: t("Company"),
      key: "companyName",
      width: 190,
      ellipsis: true,
      render: (_v, r) => r.supplier?.companyName ?? "—",
    },
    {
      title: t("Type"),
      dataIndex: "type",
      key: "type",
      width: 110,
      render: renderTypeTag,
    },
    {
      title: t("Amount"),
      dataIndex: "amount",
      key: "amount",
      align: "right",
      width: 140,
      render: (v: number) => <span style={styles.amountCell}>{money(v)}</span>,
    },
    {
      title: t("Method"),
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      width: 110,
      render: renderMethodTag,
    },
    {
      // long notes stay on one line with "..."; hover shows the full note
      title: t("Note"),
      dataIndex: "note",
      key: "note",
      width: 260,
      ellipsis: { showTitle: false },
      render: (v?: string) =>
        v ? (
          <Tooltip
            placement="topLeft"
            overlayInnerStyle={{
              maxWidth: 420,
              maxHeight: 240,
              overflowY: "auto",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
            title={v}>
            <span>{v}</span>
          </Tooltip>
        ) : (
          "—"
        ),
    },
    {
      title: t("Actions"),
      key: "actions",
      fixed: "right",
      width: 150,
      align: "center",
      render: (_v, record) => (
        <Space size={8}>
          <Tooltip title={t("Download invoice")}>
            <Button
              size="small"
              aria-label={t("Download invoice")}
              style={styles.actionBtn}
              icon={<DownloadOutlined />}
              onClick={() => downloadInvoice(record, t)}
            />
          </Tooltip>
          <Tooltip title={t("Edit")}>
            <Button
              size="small"
              aria-label={t("Edit transaction")}
              style={styles.actionBtn}
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm {...deleteConfirmProps(record.id)}>
            <Tooltip title={t("Delete")}>
              <Button
                size="small"
                aria-label={t("Delete transaction")}
                style={styles.actionBtn}
                icon={<DeleteOutlined />}
                loading={deletingId === record.id}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // sum of column widths = minimum table width
  const tableWidth = columns.reduce((sum, c) => sum + (Number(c.width) || 0), 0);

  /* ------------------------------ Mobile card ------------------------------ */

  const renderCard = (r: ITransaction) => (
    <div key={r.id} style={styles.trxCard}>
      <div style={styles.cardTop}>
        <div>
          <div style={styles.cardInvoice}>{invoiceNo(r)}</div>
          <div style={{ marginTop: 6 }}>{renderTypeTag(r.type)}</div>
        </div>
        <span style={styles.cardAmount}>{money(r.amount)}</span>
      </div>

      <div style={styles.cardMeta}>
        <div style={styles.cardRow}>
          <span style={styles.cardLabel}>{t("Supplier")}</span>
          <span style={styles.cardValue}>
            <Text strong>{r.supplier?.name ?? "—"}</Text>
            {r.supplier?.phone && (
              <div style={{ color: COLORS.muted, fontSize: 12 }}>{r.supplier.phone}</div>
            )}
          </span>
        </div>
        <div style={styles.cardRow}>
          <span style={styles.cardLabel}>{t("Company")}</span>
          <span style={styles.cardValue}>{r.supplier?.companyName ?? "—"}</span>
        </div>
        <div style={styles.cardRow}>
          <span style={styles.cardLabel}>{t("Date")}</span>
          <span style={styles.cardValue}>{fmtDate(r.date)}</span>
        </div>
        <div style={styles.cardRow}>
          <span style={styles.cardLabel}>{t("Method")}</span>
          <span style={styles.cardValue}>{renderMethodTag(r.paymentMethod)}</span>
        </div>
        {r.note && (
          <div style={styles.cardRow}>
            <span style={styles.cardLabel}>{t("Note")}</span>
            <span style={styles.cardValue}>{r.note}</span>
          </div>
        )}
      </div>

      <div style={styles.cardActions}>
        <Button size="middle" block icon={<DownloadOutlined />} onClick={() => downloadInvoice(r, t)}>
          {t("Invoice")}
        </Button>
        <Button size="middle" block icon={<EditOutlined />} onClick={() => handleEdit(r)}>
          {t("Edit")}
        </Button>
        <Popconfirm {...deleteConfirmProps(r.id)}>
          <Button size="middle" block icon={<DeleteOutlined />} loading={deletingId === r.id}>
            {t("Delete")}
          </Button>
        </Popconfirm>
      </div>
    </div>
  );

  /* ------------------------------ Filter fields ----------------------------- */

  const searchField = (
    <Input
      size={isMobile ? "middle" : "small"}
      allowClear
      prefix={<SearchOutlined style={{ color: COLORS.muted }} />}
      placeholder={t("Search supplier, company, phone")}
      style={{ width: isMobile ? "100%" : 280 }}
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
    />
  );

  const typeField = (
    <Select<TrxType>
      size={isMobile ? "middle" : "small"}
      allowClear
      placeholder={t("All types")}
      style={{ width: isMobile ? "100%" : 150 }}
      value={type}
      onChange={(v) => {
        setType(v);
        setPage(1);
      }}
      options={(Object.keys(TYPE_META) as TrxType[]).map((k) => ({
        value: k,
        label: t(TYPE_META[k].label),
      }))}
    />
  );

  const actionButtons = (
    <div
      style={{
        display: "flex",
        gap: 12,
        width: isMobile ? "100%" : undefined,
        marginLeft: isMobile ? 0 : "auto",
      }}>
      <Button size={isMobile ? "middle" : "small"} icon={<ReloadOutlined />} onClick={resetFilters} block={isMobile}>
        {t("Reset")}
      </Button>
      <Button size={isMobile ? "middle" : "small"} onClick={() => refetch()} block={isMobile}>
        {t("Refresh")}
      </Button>
    </div>
  );

  /* ---------------------------------- Render -------------------------------- */

  return (
    <ConfigProvider theme={theme}>
      <style>{`
        .expense-table .ant-table-cell { white-space: nowrap; vertical-align: middle; }
        .expense-table .ant-table-thead > tr > th {
          font-weight: 600;
          border-bottom: 1px solid ${COLORS.border};
          height: ${HEADER_HEIGHT}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .expense-table .ant-table-tbody > tr > td {
          height: ${rowH}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .expense-table .ant-table-tbody > tr.ant-table-placeholder > td {
          height: ${rowH * PAGE_SIZE}px;
        }
        .expense-table .ant-table-content {
          min-height: ${HEADER_HEIGHT + rowH * PAGE_SIZE}px;
        }
        .expense-table .ant-table { background: transparent; }
      `}</style>

      <div
        ref={rootRef}
        style={
          isMobile
            ? styles.pageMobile
            : {
                ...styles.page,
                gap: 12,
                padding: "16px 24px 0",
                boxSizing: "border-box",
                overflow: "hidden",
                height: pageHeight,
              }
        }>
        {/* Header */}
        <div
          style={{
            flex: "none",
            ...(isMobile ? { padding: "12px 12px 0" } : {}),
          }}>
          <h1 style={styles.title}>{t("Expenses")}</h1>
          <p style={styles.subtitle}>
            {t("Supplier purchases, payments and returns for the selected period.")}
          </p>
        </div>

        {/* Summary */}
        <div
          style={{
            ...styles.statsGrid,
            flex: "none",
            gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)",
            ...(isMobile ? { gap: 0, background: COLORS.surface, borderTop: `1px solid ${COLORS.border}` } : {}),
          }}>
          {stats.map((s, i) => (
            <div
              key={s.label}
              style={
                isMobile
                  ? {
                      padding: 12,
                      borderBottom: i < 2 ? `1px solid ${COLORS.border}` : "none",
                      borderRight: i % 2 === 0 ? `1px solid ${COLORS.border}` : "none",
                    }
                  : styles.stat
              }>
              <span style={styles.statLabel}>{s.label}</span>
              <span style={{ ...styles.statValue, color: i === 0 ? COLORS.accent : COLORS.ink }}>
                {money(s.value)}
              </span>
            </div>
          ))}
        </div>

        {/* Filters + data in one card */}
        <div
          style={{
            ...(isMobile ? styles.cardMobile : styles.card),
            ...(isMobile
              ? {}
              : {
                  flex: 1,
                  minHeight: 0,
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                }),
          }}>
          {isMobile ? (
            /* ---------- ফোনের ফিল্টার: প্রতিটা আলাদা লাইনে, তারিখ দুটো পাশাপাশি ---------- */
            <div
              style={{
                display: "grid",
                gap: 10,
                padding: `12px ${MOBILE_SIDE_PAD}px`,
              }}>
              {searchField}
              {typeField}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                  gap: 10,
                }}>
                <DatePicker
                  size="middle"
                  inputReadOnly
                  placeholder={t("From date")}
                  format="DD MMM YY"
                  style={{ width: "100%" }}
                  value={startDate}
                  disabledDate={(d) => !!endDate && d.isAfter(endDate, "day")}
                  onChange={setStart}
                />
                <DatePicker
                  size="middle"
                  inputReadOnly
                  placeholder={t("To date")}
                  format="DD MMM YY"
                  style={{ width: "100%" }}
                  value={endDate}
                  disabledDate={(d) => !!startDate && d.isBefore(startDate, "day")}
                  onChange={setEnd}
                />
              </div>
              {actionButtons}
            </div>
          ) : (
            <div style={{ ...styles.toolbar, flex: "none" }}>
              {searchField}
              {typeField}
              <RangePicker
                size="small"
                value={range as any}
                onChange={(v) => {
                  setRange(v as TDateRange);
                  setPage(1);
                }}
              />
              {actionButtons}
            </div>
          )}

          {isMobile ? (
            <Spin spinning={isLoading || isFetching}>
              <div style={styles.cardList}>
                {allTransaction.length === 0 && !isLoading ? (
                  <Empty description={t("No transactions match these filters.")} />
                ) : (
                  allTransaction.map(renderCard)
                )}
                <Pagination
                  align="center"
                  size="small"
                  current={meta?.page ?? page}
                  pageSize={PAGE_SIZE}
                  total={meta?.total ?? 0}
                  showSizeChanger={false}
                  style={{ padding: 12, borderTop: `1px solid ${COLORS.border}` }}
                  onChange={(p) => {
                    setPage(p);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              </div>
            </Spin>
          ) : (
            <>
              {/* টেবিল বক্স: বাকি সব জায়গা নেয়, ১০টা রো এর ভেতরেই ধরে যায় */}
              <div
                ref={tableBoxRef}
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowX: "hidden",
                  overflowY: "auto",
                }}>
                <Table<ITransaction>
                  className="expense-table"
                  rowKey="id"
                  size="middle"
                  tableLayout="fixed"
                  columns={columns}
                  dataSource={allTransaction}
                  loading={isLoading || isFetching}
                  scroll={{ x: tableWidth }}
                  locale={{ emptyText: t("No transactions match these filters.") }}
                  pagination={false}
                />
              </div>

              {/* পেজিনেশন: এক লাইনে, বামে তথ্য ডানে পেজ নম্বর */}
              <div
                style={{
                  flex: "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 16px",
                  borderTop: `1px solid ${COLORS.border}`,
                }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {meta?.total
                    ? t("{{from}}–{{to}} of {{count}}", {
                        from: ((meta.page ?? page) - 1) * PAGE_SIZE + 1,
                        to: Math.min((meta.page ?? page) * PAGE_SIZE, meta.total),
                        count: meta.total,
                      })
                    : t("0 transactions")}
                </Text>
                <Pagination
                  size="small"
                  current={meta?.page ?? page}
                  pageSize={PAGE_SIZE}
                  total={meta?.total ?? 0}
                  showSizeChanger={false}
                  onChange={(p) => setPage(p)}
                />
              </div>
            </>
          )}
        </div>

        <EditTransactionModal
          open={!!editingId}
          transactionId={editingId}
          onClose={() => setEditingId(null)}
        />
      </div>
    </ConfigProvider>
  );
};

export default ExpensePage;