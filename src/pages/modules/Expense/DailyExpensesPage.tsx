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
  Dropdown,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tooltip,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
  useDeleteExpensesMutation,
  useGetExpensesQuery,
} from "../../../redux/features/expensesApi";
import ErrorPage from "../../../components/Error/ErrorPage";
import AddExpenseModal from "./AddExpenseModal";
import EditExpenseModal from "./EditExpenseModal";

const { RangePicker } = DatePicker;
const { Text } = Typography;

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

type TExpense = {
  id: string;
  expenseName: string;
  amount: number;
  category: string;
  date: string;
  createdAt: string;
  updatedAt: string;
};

type TDateRange = [Dayjs | null, Dayjs | null] | null;

/* -------------------------------------------------------------------------- */
/*                         Constants & helper functions                       */
/* -------------------------------------------------------------------------- */

const CATEGORIES = [
  "SALARY_AND_WAGES",
  "FACTORY_RENT",
  "OFFICE_RENT",
  "UTILITIES",
  "MAINTENANCE_AND_REPAIR",
  "TRANSPORTATION",
  "OFFICE_SUPPLIES",
  "MARKETING_AND_SALES",
  "TAXES_AND_FEES",
  "MISCELLANEOUS",
  "Others",
];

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

const categoryLabel = (c: string) =>
  c
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");

const formatMoney = (n: number) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = (d: string) => dayjs(d).format("DD MMM YYYY");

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
  danger: "#b42318",
  accent: "#4f46e5",
};

const ADD_BUTTON_COLOR = COLORS.accent; // light blue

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

/* Shared inline styles — kept in one place so the JSX stays readable */
const styles: Record<string, React.CSSProperties> = {
  page: { display: "flex", flexDirection: "column", gap: 12 },
  pageMobile: { display: "flex", flexDirection: "column", gap: 12 },
  cardMobile: {
    background: COLORS.surface,
    borderTop: `1px solid ${COLORS.border}`,
    borderBottom: `1px solid ${COLORS.border}`,
    borderRadius: 0,
  },
  header: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 16,
  },
  title: {
    margin: 0,
    fontSize: 20,
    fontWeight: 600,
    color: COLORS.ink,
    letterSpacing: "-0.01em",
  },
  subtitle: { margin: "4px 0 0", fontSize: 13, color: COLORS.muted },
  totalBox: {
    textAlign: "right",
    padding: "6px 12px",
    border: `1px solid ${COLORS.border}`,
    borderRadius: 8,
    background: COLORS.surface,
  },
  totalLabel: { fontSize: 12, color: COLORS.muted, display: "block" },
  totalValue: {
    fontSize: 20,
    fontWeight: 700,
    color: COLORS.accent,
    fontVariantNumeric: "tabular-nums",
  },
  card: {
    background: COLORS.surface,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 8,
  },
  toolbar: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    alignItems: "center",
    padding: 16,
  },
  toolbarActions: { marginLeft: "auto", display: "flex", gap: 8 },
  toolbarActionsMobile: { display: "flex", gap: 8, width: "100%" },
  amountCell: { fontVariantNumeric: "tabular-nums", fontWeight: 500 },
  actionBtn: { width: 32, height: 32, padding: 0 },
  // mobile: one card, rows separated by a divider (no cards inside cards)
  cardList: { display: "flex", flexDirection: "column" },
  expenseCard: {
    borderTop: `1px solid ${COLORS.border}`,
    padding: "10px 12px",
    background: COLORS.surface,
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  cardName: { fontWeight: 600, color: COLORS.ink, fontSize: 15 },
  cardAmount: {
    fontWeight: 700,
    color: COLORS.accent,
    fontSize: 16,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  cardMeta: { display: "flex", flexDirection: "column", gap: 4, marginTop: 8 },
  cardRow: { display: "flex", justifyContent: "space-between", fontSize: 13 },
  cardLabel: { color: COLORS.muted },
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

const DailyExpensesPage = () => {
  const { t } = useTranslation();
  // phones (< 768px) get cards, everything else gets the table
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;

  /* ------------------------------- UI state -------------------------------- */
  const [page, setPage] = useState(1);
  const limit = PAGE_SIZE; // সবসময় ১০টা
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<string | undefined>();
  const [range, setRange] = useState<TDateRange>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const categoryOptions = CATEGORIES.map((c) => ({
    value: c,
    label: t(categoryLabel(c)),
  }));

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
        Math.max(window.innerHeight - top - DESKTOP_BOTTOM_GAP, 520),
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

  // wait 500ms after typing stops before calling the API
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 500);
    return () => clearTimeout(t);
  }, [searchInput]);

  // empty filters are not sent
  const queryParams = useMemo(() => {
    const params: Record<string, string | number> = { page, limit };
    if (searchTerm) params.searchTerm = searchTerm;
    if (category) params.category = category;
    if (range?.[0]) params.startDate = range[0].format("YYYY-MM-DD");
    if (range?.[1]) params.endDate = range[1].format("YYYY-MM-DD");
    return params;
  }, [page, limit, searchTerm, category, range]);

  // পেজে ঢুকলেই / ট্যাবে ফিরলেই / নেট এলেই নতুন ডাটা আনবে (পুরনো cache দেখাবে না)
  const { data, isLoading, isFetching, error } = useGetExpensesQuery(
    queryParams,
    {
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    },
  );
  const [deleteExpenses] = useDeleteExpensesMutation();

  if (error) {
    return <ErrorPage error={error} />;
  }

  const allExpenses: TExpense[] = data?.data?.data ?? [];
  const meta = data?.data?.meta;
  const totalAmount: number = data?.data?.totalAmount ?? 0;

  /* -------------------------------- Handlers -------------------------------- */

  const handleAdd = () => setIsAddOpen(true);
  const handleEdit = (record: TExpense) => setEditId(record.id);

  // called only after the user confirms in the popup
  const handleDelete = async (record: TExpense) => {
    setDeletingId(record.id);
    try {
      await deleteExpenses(record.id).unwrap();
      message.success(t("Expense deleted successfully"));
      // if the last row of a page was deleted, go back one page
      if (allExpenses.length === 1 && page > 1) setPage(page - 1);
    } catch (err: any) {
      message.error(err?.data?.message || t("Failed to delete expense"));
    } finally {
      setDeletingId(null);
    }
  };

  const handleCategoryChange = (value?: string) => {
    setCategory(value);
    setPage(1);
  };

  const handleRangeChange = (value: TDateRange) => {
    setRange(value);
    setPage(1);
  };

  // ফোনে তারিখ দুটো আলাদা: ওপরে Start date, নিচে End date (একটা RangePicker এর দুই প্যানেল ফোনে ধরে না)
  const startDate = range?.[0] ?? null;
  const endDate = range?.[1] ?? null;
  const setStart = (v: Dayjs | null) =>
    handleRangeChange(v || endDate ? [v, endDate] : null);
  const setEnd = (v: Dayjs | null) =>
    handleRangeChange(v || startDate ? [startDate, v] : null);

  /* ------------- Export (uses the data already shown in the table) ---------- */

  const fileName = `expenses-${dayjs().format("YYYY-MM-DD")}`;

  const getExportRows = () =>
    allExpenses.map((e, i) => ({
      "#": (page - 1) * limit + i + 1,
      [t("Expense Name")]: e.expenseName,
      [t("Category")]: t(categoryLabel(e.category)),
      [t("Amount")]: e.amount,
      [t("Date")]: formatDate(e.date),
    }));

  const exportCSV = () => {
    const rows = getExportRows();
    if (!rows.length) return message.warning(t("No expenses to export"));
    const headers = Object.keys(rows[0]);
    const escape = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [
      headers.map(escape).join(","),
      ...rows.map((r) => headers.map((h) => escape((r as any)[h])).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = () => {
    const rows = getExportRows();
    if (!rows.length) return message.warning(t("No expenses to export"));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows),
      t("Expenses"),
    );
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  };

  const exportPDF = () => {
    const rows = getExportRows();
    if (!rows.length) return message.warning(t("No expenses to export"));
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(t("Daily Expenses"), 14, 16);
    autoTable(doc, {
      startY: 24,
      head: [["#", t("Expense Name"), t("Category"), t("Amount (৳)"), t("Date")]],
      body: rows.map((r) => [
        r["#"],
        r[t("Expense Name")],
        r[t("Category")],
        formatMoney(Number(r[t("Amount")])),
        r[t("Date")],
      ]),
      styles: { textColor: 20 },
      headStyles: { fillColor: [17, 17, 17] },
      columnStyles: { 3: { halign: "right" } },
    });
    doc.save(`${fileName}.pdf`);
  };

  const exportItems = [
    {
      key: "csv",
      icon: <FileTextOutlined />,
      label: t("Download CSV"),
      onClick: exportCSV,
    },
    {
      key: "excel",
      icon: <FileExcelOutlined />,
      label: t("Download Excel"),
      onClick: exportExcel,
    },
    {
      key: "pdf",
      icon: <FilePdfOutlined />,
      label: t("Download PDF"),
      onClick: exportPDF,
    },
  ];

  /* --------------------------------- Columns -------------------------------- */

  const columns: ColumnsType<TExpense> = [
    {
      title: "#",
      key: "index",
      width: 60,
      render: (_v, _r, i) => (
        <span style={{ color: COLORS.muted }}>
          {(page - 1) * limit + i + 1}
        </span>
      ),
    },
    {
      title: t("Expense Name"),
      dataIndex: "expenseName",
      key: "expenseName",
      render: (name: string) => (
        <span style={{ fontWeight: 500, color: COLORS.ink }}>{name}</span>
      ),
    },
    {
      title: t("Category"),
      dataIndex: "category",
      key: "category",
      render: (c: string) => categoryLabel(c),
    },
    {
      title: t("Amount (৳)"),
      dataIndex: "amount",
      key: "amount",
      align: "right",
      render: (a: number) => (
        <span style={styles.amountCell}>{formatMoney(a)}</span>
      ),
    },
    {
      title: t("Date"),
      dataIndex: "date",
      key: "date",
      render: (d: string) => formatDate(d),
    },
    {
      title: t("Actions"),
      key: "action",
      align: "center",
      width: 110,
      render: (_v, record) => (
        <Space size={6}>
          <Tooltip title={t("Edit")}>
            <Button
              size="small"
              aria-label={t("Edit expense")}
              style={styles.actionBtn}
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>

          <Popconfirm
            title={t("Delete this expense?")}
            description={t("This action cannot be undone.")}
            okText={t("Delete")}
            cancelText={t("Cancel")}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record)}>
            <Tooltip title={t("Delete")}>
              <Button
                size="small"
                aria-label={t("Delete expense")}
                className="expense-delete-btn"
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

  /* ------------------------------ Filter fields ----------------------------- */

  const searchField = (
    <Input
      size={isMobile ? "middle" : "small"}
      allowClear
      prefix={<SearchOutlined style={{ color: COLORS.muted }} />}
      placeholder={t("Search expenses")}
      style={{ width: isMobile ? "100%" : 260 }}
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
    />
  );

  const categoryField = (
    <Select
      size={isMobile ? "middle" : "small"}
      allowClear
      placeholder={t("All categories")}
      style={{ width: isMobile ? "100%" : 220 }}
      options={categoryOptions}
      value={category}
      onChange={handleCategoryChange}
    />
  );

  const actionButtons = (
    <div
      style={isMobile ? styles.toolbarActionsMobile : styles.toolbarActions}>
      <Dropdown menu={{ items: exportItems }} trigger={["click"]}>
        <Button size={isMobile ? "middle" : "small"} icon={<DownloadOutlined />} block={isMobile}>
          {t("Download")}
        </Button>
      </Dropdown>
      {/* Add Expense keeps the original (default blue) primary colour */}
      <ConfigProvider theme={{ token: { colorPrimary: ADD_BUTTON_COLOR } }}>
        <Button
          size="middle"
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleAdd}
          block={isMobile}>
          Add Expense
        </Button>
      </ConfigProvider>
    </div>
  );

  /* ---------------------------------- Render -------------------------------- */

  return (
    <ConfigProvider theme={theme}>
      {/* only styling that antd tokens can't express */}
      <style>{`
        .expense-delete-btn:not(:disabled):hover {
          color: ${COLORS.danger} !important;
          border-color: ${COLORS.danger} !important;
          background: var(--app-red-surface) !important;
        }
        .expenses-table .ant-table-cell { white-space: nowrap; vertical-align: middle; }
        .expenses-table .ant-table-thead > tr > th {
          font-weight: 600;
          border-bottom: 1px solid ${COLORS.border};
          height: ${HEADER_HEIGHT}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .expenses-table .ant-table-tbody > tr > td {
          height: ${rowH}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .expenses-table .ant-table-tbody > tr.ant-table-placeholder > td {
          height: ${rowH * PAGE_SIZE}px;
        }
        .expenses-table .ant-table-content {
          min-height: ${HEADER_HEIGHT + rowH * PAGE_SIZE}px;
        }
        .expenses-table .ant-table { background: transparent; }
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
            ...styles.header,
            flex: "none",
            ...(isMobile ? { padding: "12px 12px 0" } : {}),
          }}>
          <div>
            <h1 style={styles.title}>{t("Daily Expenses")}</h1>
            <p style={styles.subtitle}>
              {t("Track, filter and export your day-to-day business costs.")}
            </p>
          </div>
          <div style={styles.totalBox}>
            <span style={styles.totalLabel}>{t("Total expenses")}</span>
            <span style={styles.totalValue}>
              ৳ {totalAmount.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Toolbar + table in one card */}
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
            /* ---------- ফোনের ফিল্টার: সব এক কলামে, ওপরে Start date নিচে End date ---------- */
            <div
              style={{
                display: "grid",
                gap: 10,
                padding: `12px ${MOBILE_SIDE_PAD}px`,
              }}>
              {searchField}
              {categoryField}
              <DatePicker
                size="middle"
                inputReadOnly
                placeholder={t("Start date")}
                format="DD MMM YYYY"
                style={{ width: "100%" }}
                value={startDate}
                disabledDate={(d) => !!endDate && d.isAfter(endDate, "day")}
                onChange={setStart}
              />
              <DatePicker
                size="middle"
                inputReadOnly
                placeholder={t("End date")}
                format="DD MMM YYYY"
                style={{ width: "100%" }}
                value={endDate}
                disabledDate={(d) =>
                  !!startDate && d.isBefore(startDate, "day")
                }
                onChange={setEnd}
              />
              {actionButtons}
            </div>
          ) : (
            <div style={{ ...styles.toolbar, flex: "none" }}>
              {searchField}
              {categoryField}
              <RangePicker
                size="small"
                value={range as any}
                onChange={(v) => handleRangeChange(v as TDateRange)}
              />
              {actionButtons}
            </div>
          )}

          {isMobile ? (
            <Spin spinning={isLoading || isFetching}>
              <div style={styles.cardList}>
                {allExpenses.length === 0 && !isLoading ? (
                  <Empty description={t("No expenses found")} />
                ) : (
                  allExpenses.map((e) => (
                    <div key={e.id} style={styles.expenseCard}>
                      <div style={styles.cardTop}>
                        <span style={styles.cardName}>{e.expenseName}</span>
                        <span style={styles.cardAmount}>
                          ৳ {formatMoney(e.amount)}
                        </span>
                      </div>

                      <div style={styles.cardMeta}>
                        <div style={styles.cardRow}>
                          <span style={styles.cardLabel}>{t("Category")}</span>
                          <span>{t(categoryLabel(e.category))}</span>
                        </div>
                        <div style={styles.cardRow}>
                          <span style={styles.cardLabel}>{t("Date")}</span>
                          <span>{formatDate(e.date)}</span>
                        </div>
                      </div>

                      <div style={styles.cardActions}>
                        <Button
                          size="middle"
                          block
                          icon={<EditOutlined />}
                          onClick={() => handleEdit(e)}>
                          {t("Edit")}
                        </Button>
                        <Popconfirm
                          title={t("Delete this expense?")}
                          description={t("This action cannot be undone.")}
                          okText={t("Delete")}
                          cancelText={t("Cancel")}
                          okButtonProps={{ danger: true }}
                          onConfirm={() => handleDelete(e)}>
                          <Button
                            size="middle"
                            block
                            className="expense-delete-btn"
                            icon={<DeleteOutlined />}
                            loading={deletingId === e.id}>
                            {t("Delete")}
                          </Button>
                        </Popconfirm>
                      </div>
                    </div>
                  ))
                )}

                <Pagination
                  align="center"
                  size="small"
                  current={meta?.page ?? page}
                  pageSize={PAGE_SIZE}
                  total={meta?.total ?? 0}
                  showSizeChanger={false}
                  style={{
                    padding: 12,
                    borderTop: `1px solid ${COLORS.border}`,
                  }}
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
                <Table<TExpense>
                  className="expenses-table"
                  rowKey="id"
                  columns={columns}
                  dataSource={allExpenses}
                  loading={isLoading || isFetching}
                  scroll={{ x: 800 }}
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
                    : t("0 expenses")}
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

        <AddExpenseModal open={isAddOpen} onClose={() => setIsAddOpen(false)} />
        <EditExpenseModal
          open={!!editId}
          expenseId={editId}
          onClose={() => setEditId(null)}
        />
      </div>
    </ConfigProvider>
  );
};

export default DailyExpensesPage;