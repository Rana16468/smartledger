import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  ConfigProvider,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  message,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  useDeleteSupplierMutation,
  useGetSupplierQuery,
} from "../../../redux/features/supplierApi";
import ErrorPage from "../../../components/Error/ErrorPage";
import AddSupplierModal from "./AddSupplierModal";
import EditSupplierModal from "./EditSupplierModal";
import PaymentModal from "./PaymentModal";
import { getApiErrorMessage } from "./getApiErrorMessage";
import { useAppDispatch } from "../../../redux/hooks";
import { setSupplierId } from "../../../redux/slices/productSlice";
import { useTranslation } from "react-i18next";

interface ISupplierAccount {
  totalPurchase: number;
  totalPaid: number;
  totalReturn: number;
  payable: number;
  advance: number;
}

interface ISupplier {
  id: string;
  companyName: string;
  name: string | null;
  phone: string;
  address: string;
  createdAt: string;
  updatedAt: string;
  account?: ISupplierAccount;
}

interface ISupplierSummary {
  totalPurchase: number;
  totalPaid: number;
  totalReturn: number;
  totalPayable: number;
}


const PAGE_SIZE = 10;
const HEADER_HEIGHT = 40;

const MIN_ROW_HEIGHT = 40;
const MAX_ROW_HEIGHT = 56;

const DESKTOP_BOTTOM_GAP = 12;
const MOBILE_SIDE_PAD = 0;

/* ---------- helpers ---------- */

const formatMoney = (value?: number | null) =>
  `৳ ${Number(value ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

let sharedCtx: CanvasRenderingContext2D | null = null;

const colorToRgba = (color: string) => {
  if (!sharedCtx) {
    sharedCtx = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
  }
  const ctx = sharedCtx!;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = "#000";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a: a / 255 };
};

const detectTheme = (el: HTMLElement | null) => {
  let node: HTMLElement | null = el;
  while (node) {
    const bg = getComputedStyle(node).backgroundColor;
    const { r, g, b, a } = colorToRgba(bg);
    if (a > 0.5) {
      return {
        isDark: (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5,
        bg: `rgb(${r}, ${g}, ${b})`,
      };
    }
    node = node.parentElement;
  }
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  return { isDark: dark, bg: dark ? "#141414" : "#ffffff" };
};

const useAppTheme = (ref: React.RefObject<HTMLElement>) => {
  const [appTheme, setAppTheme] = useState({ isDark: false, bg: "#ffffff" });

  useLayoutEffect(() => {
    const update = () => {
      const next = detectTheme(ref.current);
      setAppTheme((prev) =>
        prev.isDark === next.isDark && prev.bg === next.bg ? prev : next,
      );
    };
    update();

    const timers: number[] = [];
    // theme বদলালে (transition শেষ হওয়ার জন্য) কিছুক্ষণ পর আবার check
    const onChange = () => {
      update();
      timers.push(window.setTimeout(update, 80));
      timers.push(window.setTimeout(update, 450));
    };

    const observer = new MutationObserver(onChange);
    const opts = {
      attributes: true,
      subtree: true,
      attributeFilter: ["class", "style", "data-theme", "data-mode"],
    };
    observer.observe(document.documentElement, opts);
    observer.observe(document.body, opts);

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    mql.addEventListener("change", onChange);

    return () => {
      observer.disconnect();
      mql.removeEventListener("change", onChange);
      timers.forEach(clearTimeout);
    };
  }, [ref]);

  return appTheme;
};

const SummaryStrip = ({
  summary,
  loading,
  isMobile,
}: {
  summary?: ISupplierSummary;
  loading: boolean;
  isMobile: boolean;
}) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();

  const items = [
    { label: t("Total purchase"), value: summary?.totalPurchase },
    {
      label: t("Total paid"),
      value: summary?.totalPaid,
      color: token.colorSuccess,
    },
    { label: t("Total return"), value: summary?.totalReturn },
    {
      label: t("Total payable"),
      value: summary?.totalPayable,
      color: token.colorError,
    },
  ];

  const line = `1px solid ${token.colorBorderSecondary}`;

  return (
    <div
      style={{
        display: isMobile ? "grid" : "inline-flex",
        gridTemplateColumns: isMobile ? "1fr 1fr" : undefined,
        border: line,
        borderRadius: isMobile ? 0 : 8,
        ...(isMobile ? { borderLeft: "none", borderRight: "none" } : {}),
        overflow: "hidden",
        minWidth: 0,
      }}>
      {items.map((item, i) => (
        <div
          key={item.label}
          style={{
            padding: isMobile ? "6px 12px" : "4px 16px",
            minWidth: 0,
            borderLeft: isMobile
              ? i % 2 === 1
                ? line
                : "none"
              : i === 0
                ? "none"
                : line,
            borderTop: isMobile && i >= 2 ? line : "none",
          }}>
          <div
            style={{
              fontSize: 11,
              lineHeight: 1.3,
              whiteSpace: "nowrap",
              color: token.colorTextSecondary,
            }}>
            {item.label}
          </div>
          <div
            style={{
              fontSize: isMobile ? 15 : 16,
              fontWeight: 600,
              lineHeight: 1.35,
              color: item.color,
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}>
            {loading && !summary ? "—" : formatMoney(item.value)}
          </div>
        </div>
      ))}
    </div>
  );
};

const PayableTag = ({ account }: { account?: ISupplierAccount }) => {
  const { t } = useTranslation();
  const payable = account?.payable ?? 0;
  const advance = account?.advance ?? 0;

  if (advance > 0) {
    return (
      <Tag color="blue" style={{ marginInlineEnd: 0 }}>
        {t("Advance")} {formatMoney(advance)}
      </Tag>
    );
  }
  if (payable > 0) {
    return (
      <Tag color="error" style={{ marginInlineEnd: 0 }}>
        {formatMoney(payable)}
      </Tag>
    );
  }
  return (
    <Tag color="success" style={{ marginInlineEnd: 0 }}>
      {t("Settled")}
    </Tag>
  );
};

/* ---------- main content ---------- */

const SupplierContent = ({ solidBg }: { solidBg: string }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { token } = theme.useToken();
  const screens = Grid.useBreakpoint();
  // md (≥768px) এর নিচে হলে টেবিলের বদলে কার্ড লিস্ট
  const isMobile = !screens.md;

  const [page, setPage] = useState(1);
  const limit = PAGE_SIZE; // সবসময় ১০টা
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [paymentSupplier, setPaymentSupplier] = useState<ISupplier | null>(
    null,
  );
  const [messageApi, contextHolder] = message.useMessage();
  const [deleteSupplier] = useDeleteSupplierMutation();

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
      // 2px বর্ডার + 16px নিচের স্ক্রলবার + 4px নিরাপদ ফাঁকা
      const free = box.clientHeight - HEADER_HEIGHT - 22;
      const next = Math.floor(free / PAGE_SIZE);
      setRowH(Math.min(MAX_ROW_HEIGHT, Math.max(MIN_ROW_HEIGHT, next)));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(box);
    return () => ro.disconnect();
  }, [isMobile, pageHeight]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // refetchOnMountOrArgChange: পেজে ঢুকলেই নতুন ডাটা আনবে (পুরনো cache দেখাবে না)
  // refetchOnFocus / refetchOnReconnect: অন্য ট্যাব থেকে ফিরলে বা নেট এলে আবার আনবে
  const { data, isLoading, isFetching, isError, error, refetch } =
    useGetSupplierQuery(
      {
        page,
        limit,
        searchTerm,
      },
      {
        refetchOnMountOrArgChange: true,
        refetchOnFocus: true,
        refetchOnReconnect: true,
      },
    );

  const allSuppliers: ISupplier[] = data?.data?.data ?? [];
  const meta = data?.data?.meta;
  const summary: ISupplierSummary | undefined = data?.data?.summary;
  const totalPage = meta?.totalPage || 1;

  const handleEdit = (id: string) => {
    setEditId(id);
    setIsEditOpen(true);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteSupplier(id).unwrap();
      messageApi.success(t("Supplier deleted successfully"));

      if (allSuppliers.length === 1 && page > 1) {
        setPage(page - 1);
      }
    } catch (err) {
      messageApi.error(getApiErrorMessage(err, t("Failed to delete supplier.")));
    } finally {
      setDeletingId(null);
    }
  };

  const handleProducts = (id: string) => {
    dispatch(setSupplierId(id));
    navigate("/m/supplier-products", { state: { supplierId: id } });
  };

  if (error) {
    return <ErrorPage error={error} />;
  }

  // block = মোবাইল কার্ডে ২x২ গ্রিড, না হলে টেবিলে এক লাইনে (রো-এর উচ্চতা ঠিক রাখতে wrap নেই)
  const renderActions = (record: ISupplier, block = false) => {
    const content = [
      <Button
        key="edit"
        size="small"
        block={block}
        disabled={deletingId === record.id}
        onClick={() => handleEdit(record.id)}>
        {t("Edit")}
      </Button>,
      <Button
        key="products"
        size="small"
        block={block}
        disabled={deletingId === record.id}
        onClick={() => handleProducts(record.id)}>
        {t("Products")}
      </Button>,
      <Button
        key="payment"
        size="small"
        type="primary"
        ghost
        block={block}
        disabled={deletingId === record.id}
        onClick={() => setPaymentSupplier(record)}>
        {t("Payment")}
      </Button>,
      <Popconfirm
        key="delete"
        title={t("Delete this supplier?")}
        description={t('"{{name}}" will be removed.', { name: record.companyName })}
        okText={t("Delete")}
        okButtonProps={{ danger: true }}
        onConfirm={() => handleDelete(record.id)}>
        <Button
          size="small"
          danger
          block={block}
          loading={deletingId === record.id}>
          {t("Delete")}
        </Button>
      </Popconfirm>,
    ];

    if (block) {
      return (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 8,
          }}>
          {content}
        </div>
      );
    }
    return <Space size={6}>{content}</Space>;
  };

  const moneyCell = (value?: number, color?: string) => (
    <span style={{ color, fontVariantNumeric: "tabular-nums" }}>
      {formatMoney(value)}
    </span>
  );

  const fixedCell = () => ({ style: { backgroundColor: solidBg } });

  /* ---------- Table columns (মোট প্রস্থ ১৪৬০px; বামে SL+Company আর ডানে Actions ফিক্সড) ---------- */
  const columns: ColumnsType<ISupplier> = [
    {
      title: "SL",
      key: "serial",
      width: 50,
      fixed: "left",
      align: "center",
      onCell: fixedCell,
      onHeaderCell: fixedCell,
      render: (_v, _r, index) => (page - 1) * limit + index + 1,
    },
    {
      title: t("Company"),
      key: "company",
      width: 220,
      fixed: "left",
      onCell: fixedCell,
      onHeaderCell: fixedCell,
      render: (_v, record) => (
        <div style={{ minWidth: 0 }}>
          <Typography.Text
            strong
            ellipsis
            style={{ display: "block", lineHeight: 1.3 }}>
            {record.companyName}
          </Typography.Text>
          <Typography.Text
            type="secondary"
            ellipsis
            style={{ display: "block", fontSize: 12, lineHeight: 1.3 }}>
            {record.name || "—"}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: t("Phone"),
      dataIndex: "phone",
      key: "phone",
      width: 130,
      render: (value: string | null) =>
        value ? <a href={`tel:${value}`}>{value}</a> : "—",
    },
    {
      title: t("Address"),
      dataIndex: "address",
      key: "address",
      width: 180,
      ellipsis: true,
      render: (value: string | null) => value || "—",
    },
    {
      title: t("Purchase"),
      key: "totalPurchase",
      width: 120,
      align: "right",
      render: (_v, r) => moneyCell(r.account?.totalPurchase),
    },
    {
      title: t("Paid"),
      key: "totalPaid",
      width: 110,
      align: "right",
      render: (_v, r) => moneyCell(r.account?.totalPaid, token.colorSuccess),
    },
    {
      title: t("Return"),
      key: "totalReturn",
      width: 110,
      align: "right",
      render: (_v, r) =>
        moneyCell(
          r.account?.totalReturn,
          (r.account?.totalReturn ?? 0) > 0 ? token.colorWarning : undefined,
        ),
    },
    {
      title: t("Due / Advance"),
      key: "payable",
      width: 150,
      align: "right",
      render: (_v, r) => <PayableTag account={r.account} />,
    },
    {
      title: t("Created"),
      dataIndex: "createdAt",
      key: "createdAt",
      width: 100,
      render: (value: string) => new Date(value).toLocaleDateString("en-GB"),
    },
    {
      title: t("Actions"),
      key: "actions",
      width: 290,
      fixed: "right",
      onCell: fixedCell,
      onHeaderCell: fixedCell,
      render: (_v, record) => renderActions(record),
    },
  ];

  const tableWidth = columns.reduce(
    (sum, c) => sum + (Number(c.width) || 0),
    0,
  );

  const stat = (label: string, value: React.ReactNode) => (
    <div style={{ minWidth: 0 }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {label}
      </Typography.Text>
      <div style={{ fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
        {value}
      </div>
    </div>
  );

  const line = `1px solid ${token.colorBorderSecondary}`;

  /* ---------- মোবাইলের জন্য কার্ড (পুরো স্ক্রিন জুড়ে, বাম-ডানে কোনো মার্জিন/প্যাডিং নেই) ---------- */
  const renderMobileList = () => {
    if (isLoading) {
      return (
        <div style={{ textAlign: "center", padding: 32 }}>
          <Spin />
        </div>
      );
    }
    if (allSuppliers.length === 0) {
      return <Empty description={t("No suppliers found")} />;
    }

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          opacity: isFetching ? 0.6 : 1,
          transition: "opacity .2s",
        }}>
        {allSuppliers.map((record, index) => (
          <div
            key={record.id}
            style={{
              borderTop: line,
              borderBottom: line,
              borderLeft: "none",
              borderRight: "none",
              borderRadius: 0,
              padding: 12,
            }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                alignItems: "flex-start",
              }}>
              <div style={{ minWidth: 0 }}>
                <Typography.Text
                  strong
                  style={{ fontSize: 16, wordBreak: "break-word" }}>
                  {(page - 1) * limit + index + 1}. {record.companyName}
                </Typography.Text>
                <div>
                  <Typography.Text type="secondary">
                    {record.name || "—"}
                  </Typography.Text>
                </div>
              </div>
              <PayableTag account={record.account} />
            </div>

            <div style={{ marginTop: 8, fontSize: 13 }}>
              {record.phone && (
                <a href={`tel:${record.phone}`}>{record.phone}</a>
              )}
              {record.address && (
                <div
                  style={{
                    color: token.colorTextSecondary,
                    wordBreak: "break-word",
                  }}>
                  {record.address}
                </div>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: 8,
                margin: "12px 0",
                padding: "10px 0",
                borderTop: `1px dashed ${token.colorBorderSecondary}`,
                borderBottom: `1px dashed ${token.colorBorderSecondary}`,
                fontSize: 13,
              }}>
              {stat(t("Purchase"), formatMoney(record.account?.totalPurchase))}
              {stat(
                t("Paid"),
                <span style={{ color: token.colorSuccess }}>
                  {formatMoney(record.account?.totalPaid)}
                </span>,
              )}
              {stat(t("Return"), formatMoney(record.account?.totalReturn))}
            </div>

            {renderActions(record, true)}
          </div>
        ))}
      </div>
    );
  };

  const searchBox = (
    <Input.Search
      allowClear
      placeholder={t("Search by company, name or phone")}
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      onSearch={(value) => {
        setSearchTerm(value.trim());
        setPage(1);
      }}
      style={{ flex: 1, minWidth: isMobile ? 0 : 200 }}
    />
  );

  const sidePad: React.CSSProperties = isMobile
    ? { paddingLeft: MOBILE_SIDE_PAD, paddingRight: MOBILE_SIDE_PAD }
    : {};

  return (
    <div
      ref={rootRef}
      className="supplier-page"
      style={{
        boxSizing: "border-box",
        padding: isMobile ? "12px 0 16px" : "12px 24px 0",
        overflow: "hidden",
        // ডেক্সটপে: পুরো স্ক্রিনের উচ্চতা জুড়ে, ভেতরের অংশ flex দিয়ে ভাগ হয়
        ...(isMobile
          ? {}
          : {
              height: pageHeight,
              display: "flex",
              flexDirection: "column",
            }),
      }}>
      {contextHolder}

      {/* ডেক্সটপ টেবিল: রো-এর উচ্চতা স্ক্রিন অনুযায়ী ঠিক হয়, রো কম থাকলেও টেবিল ও পেজিনেশন নড়বে না */}
      <style>{`
        .supplier-table .ant-table-cell { white-space: nowrap; vertical-align: middle; }
        .supplier-table .ant-table-thead > tr > th {
          height: ${HEADER_HEIGHT}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .supplier-table .ant-table-tbody > tr > td {
          height: ${rowH}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .supplier-table .ant-table-tbody > tr.ant-table-placeholder > td {
          height: ${rowH * PAGE_SIZE}px;
        }
        .supplier-table .ant-table-content {
          min-height: ${HEADER_HEIGHT + rowH * PAGE_SIZE}px;
        }
        .supplier-table .ant-table-cell-fix-left,
        .supplier-table .ant-table-cell-fix-right {
          background-color: ${solidBg} !important;
          z-index: 4 !important;
        }
        .supplier-table .ant-table-tbody > tr.ant-table-row:hover > td.ant-table-cell-fix-left,
        .supplier-table .ant-table-tbody > tr.ant-table-row:hover > td.ant-table-cell-fix-right {
          background-image: linear-gradient(${token.colorFillTertiary}, ${token.colorFillTertiary});
        }
      `}</style>

      {isMobile ? (
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          {/* স্ট্যাট স্ট্রিপ: পুরো প্রস্থে */}
          <SummaryStrip summary={summary} loading={isLoading} isMobile />

          {/* সার্চ + Add বাটন */}
          <div
            style={{
              display: "grid",
              gap: 10,
              ...sidePad,
            }}>
            {searchBox}
            <Button type="primary" block onClick={() => setIsAddOpen(true)}>
              + {t("Add supplier")}
            </Button>
            {isError && (
              <span style={{ color: token.colorError }}>
                {t("Failed to load suppliers. Please try again.")}
              </span>
            )}
          </div>

          {renderMobileList()}

          {/* পেজিনেশন */}
          {(meta?.total ?? 0) > 0 && (
            <div style={{ textAlign: "center", ...sidePad }}>
              <Pagination
                simple
                current={meta?.page ?? page}
                pageSize={PAGE_SIZE}
                total={meta?.total ?? 0}
                showSizeChanger={false}
                onChange={(p) => {
                  setPage(p);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
              <div style={{ marginTop: 6 }}>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t("Page {{page}} of {{totalPage}} · {{count}} suppliers", {
                    page: meta?.page ?? 1,
                    totalPage,
                    count: meta?.total ?? 0,
                  })}
                </Typography.Text>
              </div>
            </div>
          )}
        </Space>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            flex: 1,
            minHeight: 0,
          }}>
          {/* এক লাইনে: স্ট্যাট স্ট্রিপ + সার্চ + Add বাটন */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 12,
              flex: "none",
            }}>
            <SummaryStrip
              summary={summary}
              loading={isLoading}
              isMobile={false}
            />
            {searchBox}
            <Button type="primary" onClick={() => setIsAddOpen(true)}>
              + {t("Add supplier")}
            </Button>
          </div>

          {isError && (
            <p style={{ color: token.colorError, margin: 0, flex: "none" }}>
              {t("Failed to load suppliers. Please try again.")}
            </p>
          )}

          {/* টেবিল বক্স: বাকি সব জায়গা নেয়, ১০টা রো এর ভেতরেই ধরে যায় */}
          <div
            ref={tableBoxRef}
            style={{
              border: line,
              borderRadius: 12,
              overflowX: "hidden",
              overflowY: "auto",
              flex: 1,
              minHeight: 0,
            }}>
            <Table<ISupplier>
              className="supplier-table"
              rowKey="id"
              columns={columns}
              dataSource={allSuppliers}
              loading={isLoading || isFetching}
              tableLayout="fixed"
              scroll={{ x: tableWidth }}
              size="small"
              pagination={false}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t("No suppliers found")}
                  />
                ),
              }}
            />
          </div>

          {/* পেজিনেশন: এক লাইনে, বামে তথ্য ডানে পেজ নম্বর */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              flex: "none",
            }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t("Page {{page}} of {{totalPage}} · {{count}} suppliers", {
                page: meta?.page ?? 1,
                totalPage,
                count: meta?.total ?? 0,
              })}
            </Typography.Text>
            <Pagination
              size="small"
              current={meta?.page ?? page}
              pageSize={PAGE_SIZE}
              total={meta?.total ?? 0}
              showSizeChanger={false}
              onChange={(p) => setPage(p)}
            />
          </div>
        </div>
      )}

      <AddSupplierModal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={() => refetch()}
      />

      <EditSupplierModal
        open={isEditOpen}
        supplierId={editId}
        onClose={() => setIsEditOpen(false)}
      />

      <PaymentModal
        open={!!paymentSupplier}
        supplierId={paymentSupplier?.id ?? null}
        supplierName={paymentSupplier?.companyName}
        onClose={() => setPaymentSupplier(null)}
      />
    </div>
  );
};

const SupplierPage = () => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { isDark, bg } = useAppTheme(wrapperRef);

  return (
    <div ref={wrapperRef}>
      <ConfigProvider
        theme={{
          algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
          token: {
            colorBgContainer: "transparent",
          },
          components: {
            Table: {
              headerBg: "transparent",
              rowHoverBg: isDark
                ? "rgba(255, 255, 255, 0.06)"
                : "rgba(0, 0, 0, 0.04)",
            },
          },
        }}>
        <SupplierContent solidBg={bg} />
      </ConfigProvider>
    </div>
  );
};

export default SupplierPage;