import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Table,
  Input,
  Select,
  DatePicker,
  Button,
  Tag,
  Space,
  Grid,
  Modal,
  message,
  Typography,
  Empty,
  Pagination,
  Spin,
  Badge,
  theme,
} from "antd";
import type { TableColumnsType } from "antd";
import {
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  PlusOutlined,
  PrinterOutlined,
  FilterOutlined,
  PhoneOutlined,
  ExclamationCircleFilled,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import {
  useGetMyInvoicesQuery,
  useDeleteInvoicesMutation,
} from "../../../redux/features/invoicesApi";
import ErrorPage from "../../../components/Error/ErrorPage";
import AddInvoice from "./AddInvoice";
import PrintInvoice from "./PrintInvoice";
import EditInvoice from "./EditInvoice";

const { RangePicker } = DatePicker;

// ---------- Types ----------
type InvoiceStatus = "PAID" | "UNPAID" | "REMAINING";

interface Invoice {
  id: string;
  customerName: string;
  productName: string;
  amount: number;
  quentity: number; // backend-এর spelling অনুযায়ী
  date: string;
  phone: string;
  status: InvoiceStatus;
  remainingBalnace?: number | null;
  productList?: { productId: string; productQuentity: number }[];
  invoiceItems?: {
    productId: string;
    productQuantity?: number;
    productQuentity?: number;
    amount?: number;
  }[];
  createdAt: string;
  updatedAt: string;
}

interface InvoiceMeta {
  page: number;
  limit: number;
  total: number;
  totalPage: number;
}

interface InvoicesResponse {
  success: boolean;
  message: string;
  data: {
    meta: InvoiceMeta;
    stats: { totalIncome: number };
    data: Invoice[];
  };
}

interface InvoiceQueryParams {
  page: number;
  limit: number;
  searchTerm?: string;
  status?: InvoiceStatus;
  startDate?: string;
  endDate?: string;
}

type DateRange = [Dayjs | null, Dayjs | null] | null;

const STATUS_COLOR: Record<InvoiceStatus, string> = {
  PAID: "green",
  UNPAID: "red",
  REMAINING: "orange",
};

const invoiceNo = (id: string): string => `INV-${id.slice(-6).toUpperCase()}`;

const money = (v?: number | null): string =>
  v != null ? Number(v).toLocaleString() : "—";

// প্রতি পেজে সবসময় ১০টা ডাটা (টেবিল ফিক্স)
const PAGE_SIZE = 10;
// টেবিলের প্রতিটা রো-এর ফিক্সড উচ্চতা (px)
const ROW_HEIGHT = 44;
const HEADER_HEIGHT = 44;

// ফোনে বাম-ডানে কতটুকু ফাঁকা থাকবে (শুধু ফিল্টার/বাটনের জন্য). 0 দিলে পুরো স্ক্রিন জুড়ে যাবে
const MOBILE_SIDE_PAD = 12;

// ---------- Mobile card (edge-to-edge) ----------
interface ICardProps {
  invoice: Invoice;
  onPrint: (i: Invoice) => void;
  onEdit: (i: Invoice) => void;
  onDelete: (i: Invoice) => void;
}

const InvoiceCard = ({ invoice, onPrint, onEdit, onDelete }: ICardProps) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();

  const cell = (label: string, value: React.ReactNode, strong = false) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
        {label}
      </div>
      <div style={{ fontWeight: strong ? 600 : 500, fontSize: 14 }}>
        {value}
      </div>
    </div>
  );

  return (
    <div
      style={{
        // বাম-ডান বর্ডার ও রাউন্ড কর্নার নেই, শুধু উপরে-নিচে লাইন
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        borderLeft: "none",
        borderRight: "none",
        borderRadius: 0,
        background: token.colorBgContainer,
        padding: "12px 12px",
      }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 8,
        }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 15, wordBreak: "break-word" }}>
            {invoice.customerName || t("Walk-in customer")}
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {invoiceNo(invoice.id)}
          </Typography.Text>
        </div>
        <Tag color={STATUS_COLOR[invoice.status] ?? "default"} style={{ margin: 0 }}>
          {invoice.status}
        </Tag>
      </div>

      <div
        style={{
          marginTop: 8,
          fontSize: 13,
          color: token.colorTextSecondary,
          wordBreak: "break-word",
        }}>
        {invoice.productName || "—"}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: 8,
          marginTop: 10,
          padding: "8px 10px",
          borderRadius: token.borderRadius,
          background: token.colorFillAlter,
        }}>
        {cell(t("Date"), dayjs(invoice.date).format("DD MMM YY"))}
        {cell(t("Qty"), invoice.quentity)}
        {cell(t("Amount"), money(invoice.amount), true)}
      </div>

      {(invoice.phone || Number(invoice.remainingBalnace ?? 0) > 0) && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 8,
            fontSize: 13,
          }}>
          {invoice.phone ? (
            <a href={`tel:${invoice.phone}`}>
              <PhoneOutlined /> {invoice.phone}
            </a>
          ) : (
            <span />
          )}
          {Number(invoice.remainingBalnace ?? 0) > 0 && (
            <span>{t("Remaining: {{amount}}", { amount: money(invoice.remainingBalnace) })}</span>
          )}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: 8,
          marginTop: 10,
        }}>
        <Button
          type="primary"
          ghost
          size="small"
          icon={<EditOutlined />}
          onClick={() => onEdit(invoice)}>
          {t("Edit")}
        </Button>
        <Button
          danger
          size="small"
          icon={<DeleteOutlined />}
          onClick={() => onDelete(invoice)}>
          {t("Delete")}
        </Button>
        <Button
          size="small"
          icon={<PrinterOutlined />}
          onClick={() => onPrint(invoice)}>
          {t("Print")}
        </Button>
      </div>
    </div>
  );
};

const InvoicePage = () => {
  const { t } = useTranslation();
  // ---------- filter states ----------
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [dateRange, setDateRange] = useState<DateRange>(null);
  const [status, setStatus] = useState<InvoiceStatus | undefined>(undefined);
  const [page, setPage] = useState<number>(1);
  const limit = PAGE_SIZE;
  const [showFilters, setShowFilters] = useState<boolean>(false); // শুধু ফোনে

  // ---------- modals ----------
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [printId, setPrintId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<Invoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);

  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const { token } = theme.useToken();

  // search debounce (500ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // খালি থাকলে query-তে পাঠাবে না
  const queryParams: InvoiceQueryParams = {
    page,
    limit,
    ...(searchTerm && { searchTerm }),
    ...(status && { status }),
    ...(dateRange?.[0] && { startDate: dateRange[0].format("YYYY-MM-DD") }),
    ...(dateRange?.[1] && { endDate: dateRange[1].format("YYYY-MM-DD") }),
  };

  const { data, isLoading, isFetching, error } =
    useGetMyInvoicesQuery(queryParams);
  const [deleteInvoice, { isLoading: isDeleting }] =
    useDeleteInvoicesMutation();

  const response = data as InvoicesResponse | undefined;
  const allInvoices: Invoice[] = response?.data?.data ?? [];
  const meta: InvoiceMeta | undefined = response?.data?.meta;

  // ---------- Total income (API-র stats থেকে, ফিল্টার অনুযায়ী বদলায়) ----------
  const totalIncome: number = response?.data?.stats?.totalIncome ?? 0;
  const start = dateRange?.[0];
  const end = dateRange?.[1];
  const incomeRangeLabel =
    start && end
      ? start.isSame(end, "day")
        ? start.format("DD MMM YYYY")
        : `${start.format("DD MMM YYYY")} – ${end.format("DD MMM YYYY")}`
      : t("All dates");

  const activeFilters = (status ? 1 : 0) + (dateRange?.[0] ? 1 : 0);

  const handleReset = (): void => {
    setSearchInput("");
    setSearchTerm("");
    setDateRange(null);
    setStatus(undefined);
    setPage(1);
  };

  const handleEdit = (record: Invoice): void => setEditTarget(record);
  const handleDelete = (record: Invoice): void => setDeleteTarget(record);
  const handlePrint = (record: Invoice): void => setPrintId(record.id);

  const handleCancelDelete = (): void => {
    if (isDeleting) return;
    setDeleteTarget(null);
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!deleteTarget) return;
    try {
      await deleteInvoice(deleteTarget.id).unwrap();
      message.success(t("Invoice deleted"));
      setDeleteTarget(null);
      // শেষ পেজের একমাত্র ইনভয়েস মুছলে আগের পেজে চলে যাবে
      if (allInvoices.length === 1 && page > 1) setPage((p) => p - 1);
    } catch (err) {
      const apiError = err as { data?: { message?: string } };
      message.error(apiError?.data?.message || t("Failed to delete invoice"));
    }
  };

  // কলামের মোট প্রস্থ কমিয়ে রাখা হয়েছে যাতে সাধারণ ল্যাপটপে ডানে-বামে স্ক্রল না লাগে
  const columns: TableColumnsType<Invoice> = useMemo(
    () => [
      {
        title: t("Customer"),
        dataIndex: "customerName",
        key: "customerName",
        width: 140,
        ellipsis: true,
      },
      {
        title: t("Product"),
        dataIndex: "productName",
        key: "productName",
        width: 180,
        ellipsis: true,
      },
      {
        title: t("Qty"),
        dataIndex: "quentity",
        key: "quentity",
        align: "center",
        width: 60,
      },
      {
        title: t("Amount"),
        dataIndex: "amount",
        key: "amount",
        align: "right",
        width: 100,
        render: (v?: number | null) => money(v),
      },
      {
        title: t("Remaining"),
        dataIndex: "remainingBalnace",
        key: "remainingBalnace",
        align: "right",
        width: 100,
        render: (v?: number | null) => money(v),
      },
      {
        title: t("Phone"),
        dataIndex: "phone",
        key: "phone",
        width: 125,
        ellipsis: true,
      },
      {
        title: t("Date"),
        dataIndex: "date",
        key: "date",
        width: 110,
        render: (v: string) => dayjs(v).format("DD MMM YYYY"),
      },
      {
        title: t("Status"),
        dataIndex: "status",
        key: "status",
        width: 100,
        render: (v: InvoiceStatus) => (
          <Tag color={STATUS_COLOR[v] ?? "default"} style={{ margin: 0 }}>
            {v}
          </Tag>
        ),
      },
      {
        title: t("Action"),
        key: "action",
        width: 250,
        fixed: "right", // ডান কর্নারে স্ট্যাটিক থাকবে, স্ক্রল করলেও নড়বে না
        align: "center",
        render: (_: unknown, record: Invoice) => (
          <Space size={6}>
            <Button
              type="primary"
              ghost
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
              aria-label={t("Edit")}>
              {t("Edit")}
            </Button>
            <Button
              danger
              size="small"
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(record)}
              aria-label={t("Delete")}>
              {t("Delete")}
            </Button>
            <Button
              size="small"
              icon={<PrinterOutlined />}
              onClick={() => handlePrint(record)}
              aria-label={t("Print invoice")}>
              {t("Print")}
            </Button>
          </Space>
        ),
      },
    ],
    [t],
  );

  if (error) {
    return <ErrorPage error={error} />;
  }

  // ফোনে ক্যালেন্ডার ড্রপডাউন স্ক্রিনের নিচে (bottom sheet) পুরো প্রস্থ জুড়ে দেখাবে,
  // স্টার্টিং ডেট ও এন্ডিং ডেটের ক্যালেন্ডার উপরে-নিচে সাজানো থাকবে
  const dateFilter = (
    <RangePicker
      value={dateRange}
      style={{ width: isMobile ? "100%" : undefined }}
      {...(isMobile && {
        popupClassName: "inv-range-popup",
        inputReadOnly: true, // ফোনে কিবোর্ড উঠবে না
      })}
      onChange={(v) => {
        setDateRange(v as DateRange);
        setPage(1);
      }}
    />
  );

  const statusFilter = (
    <Select<InvoiceStatus>
      placeholder={t("Status")}
      allowClear
      value={status}
      onChange={(v) => {
        setStatus(v);
        setPage(1);
      }}
      style={{ width: isMobile ? "100%" : 150 }}
      options={[
        { value: "PAID", label: t("Paid") },
        { value: "UNPAID", label: t("Unpaid") },
        { value: "REMAINING", label: t("Remaining") },
      ]}
    />
  );

  const incomeBox = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "4px 14px",
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadius,
        background: token.colorBgContainer,
        width: isMobile ? "100%" : undefined,
      }}>
      <Typography.Text
        type="secondary"
        style={{ fontSize: 12, lineHeight: 1.3 }}>
        {t("Total income")} · {incomeRangeLabel}
      </Typography.Text>
      <span
        style={{
          fontSize: 18,
          fontWeight: 600,
          lineHeight: 1.3,
          color: token.colorSuccess,
        }}>
        ৳{" "}
        {isLoading
          ? "—"
          : totalIncome.toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}
      </span>
    </div>
  );

  return (
    <div
      style={{
        // ফোনে বাম-ডানে কোনো padding নেই; উপরে-নিচে সামান্য
        padding: isMobile ? "12px 0 16px" : 16,
        width: "100%",
        maxWidth: "100%",
        overflow: "hidden",
      }}>
      {/* ডেক্সটপ টেবিল: ১০টা রো-এর জন্য ফিক্সড উচ্চতা, রো কম থাকলেও টেবিল ও পেজিনেশন নড়বে না */}
      <style>{`
        .inv-table .ant-table-thead > tr > th {
          height: ${HEADER_HEIGHT}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .inv-table .ant-table-tbody > tr > td {
          height: ${ROW_HEIGHT}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .inv-table .ant-table-tbody > tr.ant-table-placeholder > td {
          height: ${ROW_HEIGHT * PAGE_SIZE}px;
        }
        .inv-table .ant-table-content {
          min-height: ${HEADER_HEIGHT + ROW_HEIGHT * PAGE_SIZE}px;
        }

        /* ফোনে Start/End date ক্যালেন্ডার ড্রপডাউন: স্ক্রিনের নিচে পুরো প্রস্থ জুড়ে */
        @media (max-width: 767px) {
          .inv-range-popup {
            position: fixed !important;
            left: 8px !important;
            right: 8px !important;
            top: auto !important;
            bottom: 8px !important;
            width: auto !important;
            max-width: calc(100vw - 16px);
            max-height: 85vh;
            overflow-y: auto;
            overflow-x: hidden;
            transform: none !important;
          }
          .inv-range-popup .ant-picker-range-wrapper {
            min-width: 0 !important;
            width: 100% !important;
          }
          .inv-range-popup .ant-picker-panel-container {
            width: 100%;
            overflow: hidden;
          }
          .inv-range-popup .ant-picker-panels {
            display: flex;
            flex-direction: column; /* দুইটা ক্যালেন্ডার উপরে-নিচে */
            width: 100%;
          }
          .inv-range-popup .ant-picker-panel {
            width: 100%;
          }
          .inv-range-popup .ant-picker-date-panel,
          .inv-range-popup .ant-picker-content {
            width: 100% !important;
          }
          .inv-range-popup .ant-picker-content th,
          .inv-range-popup .ant-picker-content td {
            min-width: 0;
          }
        }
      `}</style>

      {/* ---------- Filters ---------- */}
      {isMobile ? (
        <div
          style={{
            display: "grid",
            gap: 10,
            marginBottom: 12,
            padding: `0 ${MOBILE_SIDE_PAD}px`,
          }}>
          <div style={{ display: "flex", gap: 8 }}>
            <Input.Search
              placeholder={t("Search...")}
              allowClear
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onSearch={(v: string) => {
                setSearchTerm(v.trim());
                setPage(1);
              }}
              style={{ flex: 1 }}
            />
            <Badge count={activeFilters} size="small" offset={[-4, 4]}>
              <Button
                icon={<FilterOutlined />}
                type={showFilters ? "primary" : "default"}
                onClick={() => setShowFilters((s) => !s)}
                aria-label={t("Filters")}
              />
            </Badge>
          </div>

          {showFilters && (
            <>
              {dateFilter}
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1 }}>{statusFilter}</div>
                <Button icon={<ReloadOutlined />} onClick={handleReset}>
                  {t("Reset")}
                </Button>
              </div>
            </>
          )}

          <Button
            type="primary"
            block
            icon={<PlusOutlined />}
            onClick={() => setIsAddOpen(true)}>
            {t("Add invoice")}
          </Button>

          {incomeBox}
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 12,
            marginBottom: 16,
          }}>
          <Input.Search
            placeholder={t("Search...")}
            allowClear
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onSearch={(v: string) => {
              setSearchTerm(v.trim());
              setPage(1);
            }}
            style={{ width: 240 }}
          />

          {dateFilter}
          {statusFilter}

          <Button icon={<ReloadOutlined />} onClick={handleReset}>
            {t("Reset")}
          </Button>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setIsAddOpen(true)}>
            {t("Add invoice")}
          </Button>

          {incomeBox}
        </div>
      )}

      {/* ---------- List ---------- */}
      {isMobile ? (
        <Spin spinning={isLoading || isFetching}>
          <div style={{ display: "grid", gap: 8, minHeight: 120 }}>
            {allInvoices.length === 0 && !isLoading ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("No invoices found")}
              />
            ) : (
              allInvoices.map((inv) => (
                <InvoiceCard
                  key={inv.id}
                  invoice={inv}
                  onPrint={handlePrint}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ))
            )}
          </div>

          {(meta?.total ?? 0) > 0 && (
            <div style={{ marginTop: 14, textAlign: "center" }}>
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
                  {t("{{count}} invoices", { count: meta?.total ?? 0 })}
                </Typography.Text>
              </div>
            </div>
          )}
        </Spin>
      ) : (
        <Table<Invoice>
          className="inv-table"
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={allInvoices}
          loading={isLoading || isFetching}
          tableLayout="fixed"
          scroll={{ x: 1165 }} // কলামের মোট প্রস্থ; স্ক্রিন এর চেয়ে ছোট হলেই কেবল ডানে-বামে স্ক্রল হবে
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("No invoices found")}
              />
            ),
          }}
          pagination={{
            current: meta?.page ?? page,
            pageSize: PAGE_SIZE,
            total: meta?.total ?? 0,
            showSizeChanger: false, // সবসময় ১০টা
            hideOnSinglePage: false,
            showTotal: (total: number, range: [number, number]) =>
              t("{{from}}–{{to}} of {{count}}", { from: range[0], to: range[1], count: total }),
            onChange: (p: number) => setPage(p),
          }}
        />
      )}

      {/* ---------- Add Invoice Modal ---------- */}
      <AddInvoice open={isAddOpen} onClose={() => setIsAddOpen(false)} />

      {/* ---------- Edit Invoice Modal (শুধু id যাবে, বাকি ডেটা EditInvoice নিজে আনবে) ---------- */}
      <EditInvoice
        open={!!editTarget}
        invoiceId={editTarget?.id}
        onClose={() => setEditTarget(null)}
      />

      {/* ---------- Delete Confirm Modal ---------- */}
      <Modal
        open={!!deleteTarget}
        centered
        width={420}
        title={
          <Space>
            <ExclamationCircleFilled style={{ color: "#faad14" }} />
            {t("Delete invoice?")}
          </Space>
        }
        okText={t("Yes, delete")}
        cancelText={t("Cancel")}
        okButtonProps={{ danger: true }}
        cancelButtonProps={{ disabled: isDeleting }}
        confirmLoading={isDeleting}
        maskClosable={!isDeleting}
        closable={!isDeleting}
        onOk={handleConfirmDelete}
        onCancel={handleCancelDelete}>
        <p style={{ marginTop: 8 }}>
          {t("This will permanently delete the invoice. This action cannot be undone.")}
        </p>
        {deleteTarget && (
          <div style={{ display: "grid", gap: 4 }}>
            <div>
              <b>{t("Invoice:")}</b> {invoiceNo(deleteTarget.id)}
            </div>
            <div>
              <b>{t("Customer:")}</b> {deleteTarget.customerName || t("Walk-in customer")}
            </div>
            <div>
              <b>{t("Amount:")}</b> {money(deleteTarget.amount)}
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- Print Invoice Modal (শুধু id যায়, ডাটা নিজে আনে) ---------- */}
      <PrintInvoice
        open={!!printId}
        invoiceId={printId}
        onClose={() => setPrintId(null)}
      />
    </div>
  );
};

export default InvoicePage;