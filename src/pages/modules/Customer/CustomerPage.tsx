import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Grid,
  Input,
  Pagination,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DownloadOutlined,
  FilterOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useGetMyAllCustomersQuery } from "../../../redux/features/invoicesApi";
import ErrorPage from "../../../components/Error/ErrorPage";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

/* ---------- Types ---------- */
type CustomerRow = {
  id: string;
  customerName: string;
  productName: string;
  amount: number;
  quentity: number;
  remainingBalnace: number; // backend-এর spelling অনুযায়ী
  date: string;
  phone: string;
  status: "PAID" | "UNPAID" | "REMAINING" | string;
};

// প্রতি পেজে সবসময় ১০টা ডাটা (টেবিল ফিক্স)
const PAGE_SIZE = 10;
// ডেক্সটপ টেবিলের রো ও হেডারের ফিক্সড উচ্চতা (px)
const ROW_HEIGHT = 40;
const HEADER_HEIGHT = 40;
// ফোনে হেডার/স্ট্যাট/ফিল্টারের বাম-ডানে ফাঁকা. 0 দিলে পুরো স্ক্রিন জুড়ে যাবে
const MOBILE_SIDE_PAD = 12;

const DATE_FMT = "YYYY-MM-DD";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

const formatMoney = (n: number) =>
  `৳ ${Number(n || 0).toLocaleString("en-US")}`;

// status → label + Ant Design tag color
const STATUS_LABEL: Record<string, string> = {
  PAID: "Paid",
  UNPAID: "Unpaid",
  REMAINING: "Remaining",
};

const statusColor = (status: string) => {
  if (status === "PAID") return "success";
  if (status === "REMAINING") return "processing";
  return "warning";
};

const StatusTag = ({ status }: { status: string }) => (
  <Tag color={statusColor(status)} style={{ marginInlineEnd: 0 }}>
    {STATUS_LABEL[status] ?? status}
  </Tag>
);

/* ---------- Mobile card (edge-to-edge) ---------- */
const CustomerCard = ({ r }: { r: CustomerRow }) => (
  <Card
    size="small"
    style={{
      // বাম-ডান বর্ডার ও রাউন্ড কর্নার নেই, শুধু উপরে-নিচে লাইন
      borderRadius: 0,
      borderLeft: "none",
      borderRight: "none",
    }}
    styles={{ body: { padding: 12 } }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
      <div style={{ minWidth: 0 }}>
        <Text strong style={{ fontSize: 16, wordBreak: "break-word" }}>
          {r.customerName || "Walk-in customer"}
        </Text>
        {r.phone && (
          <div>
            <a href={`tel:${r.phone}`}>{r.phone}</a>
          </div>
        )}
      </div>
      <StatusTag status={r.status} />
    </div>

    <div style={{ marginTop: 12, wordBreak: "break-word" }}>
      {r.productName || "—"}
    </div>

    <Row
      gutter={8}
      style={{
        marginTop: 12,
        padding: 12,
        background: "rgba(0,0,0,0.03)",
        borderRadius: 8,
        marginInline: 0,
      }}>
      <Col span={6}>
        <Statistic
          title="Qty"
          value={r.quentity}
          valueStyle={{ fontSize: 15 }}
        />
      </Col>
      <Col span={9}>
        <Statistic
          title="Amount"
          value={formatMoney(r.amount)}
          valueStyle={{ fontSize: 15 }}
        />
      </Col>
      <Col span={9}>
        <Statistic
          title="Remaining"
          value={formatMoney(r.remainingBalnace)}
          valueStyle={{
            fontSize: 15,
            color: r.remainingBalnace > 0 ? "#d48806" : undefined,
          }}
        />
      </Col>
    </Row>

    <Text
      type="secondary"
      style={{ display: "block", marginTop: 12, fontSize: 12 }}>
      {formatDate(r.date)} · {formatTime(r.date)}
    </Text>
  </Card>
);

/* ---------- Component ---------- */
const CustomerPage = () => {
  const screens = useBreakpoint();
  const isDesktop = !!screens.md; // md (768px) এবং তার উপরে টেবিল, নিচে কার্ড

  // filters (same params as the invoice page)
  const [page, setPage] = useState(1);
  const limit = PAGE_SIZE; // সবসময় ১০টা
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState(""); // "" | "PAID" | "UNPAID" | "REMAINING"
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false); // শুধু ফোনে

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 500);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // build query params (empty values are removed)
  const buildParams = (extra: Record<string, unknown> = {}) => {
    const params: Record<string, unknown> = {
      page,
      limit,
      searchTerm: debouncedSearch,
      status,
      startDate,
      endDate,
      ...extra,
    };
    Object.keys(params).forEach((k) => {
      if (params[k] === "" || params[k] === undefined) delete params[k];
    });
    return params;
  };

  const { data, isLoading, isFetching, error } =
    useGetMyAllCustomersQuery(buildParams());

  const rows: CustomerRow[] = data?.data?.data ?? [];
  const meta = data?.data?.meta;
  const totalIncome: number = data?.data?.stats?.totalIncome ?? 0;
  const totalPage = meta?.totalPage || 1;

  const pageQuantity = useMemo(
    () => rows.reduce((sum, r) => sum + (r.quentity || 0), 0),
    [rows],
  );

  // ফোনের Filters বাটনের ব্যাজে কয়টা ফিল্টার চালু আছে
  const activeFilters =
    (status ? 1 : 0) + (startDate ? 1 : 0) + (endDate ? 1 : 0);

  const resetFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setStatus("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const setToday = () => {
    const today = dayjs().format(DATE_FMT);
    setStartDate(today);
    setEndDate(today);
    setPage(1);
  };

  /* ---------- Export helpers ---------- */
  // Export exactly what is on screen: the rows currently loaded
  // (current page, search, date and status filters applied)
  const getExportData = () => ({
    list: rows,
    income: rows.reduce((sum, r) => sum + (r.amount || 0), 0),
    remaining: rows.reduce((sum, r) => sum + (r.remainingBalnace || 0), 0),
  });

  const toSheetRows = (list: CustomerRow[]) =>
    list.map((r, i) => ({
      SL: i + 1,
      Date: formatDate(r.date),
      Time: formatTime(r.date),
      "Customer Name": r.customerName,
      Phone: r.phone,
      Product: r.productName,
      Quantity: r.quentity,
      Amount: r.amount,
      "Remaining Balance": r.remainingBalnace ?? 0,
      Status: STATUS_LABEL[r.status] ?? r.status,
    }));

  const fileName = () => {
    const from = startDate || "all";
    const to = endDate || "all";
    return `customers_${from}_to_${to}_page${page}`;
  };

  const downloadExcel = () => {
    const { list, income, remaining } = getExportData();
    const ws = XLSX.utils.json_to_sheet(toSheetRows(list));
    XLSX.utils.sheet_add_aoa(
      ws,
      [[], ["", "", "", "", "", "", "Total", income, remaining]],
      { origin: -1 },
    );
    ws["!cols"] = [
      { wch: 5 },
      { wch: 14 },
      { wch: 10 },
      { wch: 22 },
      { wch: 16 },
      { wch: 34 },
      { wch: 10 },
      { wch: 12 },
      { wch: 18 },
      { wch: 12 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Customers");
    XLSX.writeFile(wb, `${fileName()}.xlsx`);
  };

  const downloadCSV = () => {
    const { list } = getExportData();
    const ws = XLSX.utils.json_to_sheet(toSheetRows(list));
    const csv = XLSX.utils.sheet_to_csv(ws);
    // BOM so Excel shows Bangla text correctly
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPDF = () => {
    const { list, income, remaining } = getExportData();
    const doc = new jsPDF({ orientation: "landscape" });

    doc.setFontSize(16);
    doc.text("Customer Sales Report", 14, 14);
    doc.setFontSize(10);
    doc.text(
      `Period: ${startDate || "Start"}  to  ${endDate || "Today"}   |   Status: ${
        status ? (STATUS_LABEL[status] ?? status) : "All"
      }   |   Records: ${list.length}`,
      14,
      21,
    );
    doc.text(
      `Total Income: Tk ${income.toLocaleString("en-US")}   |   Total Remaining: Tk ${remaining.toLocaleString("en-US")}`,
      14,
      27,
    );

    autoTable(doc, {
      startY: 32,
      head: [
        [
          "SL",
          "Date",
          "Customer",
          "Phone",
          "Product",
          "Qty",
          "Amount",
          "Remaining",
          "Status",
        ],
      ],
      body: list.map((r, i) => [
        i + 1,
        `${formatDate(r.date)} ${formatTime(r.date)}`,
        r.customerName,
        r.phone,
        r.productName,
        r.quentity,
        r.amount.toLocaleString("en-US"),
        (r.remainingBalnace ?? 0).toLocaleString("en-US"),
        STATUS_LABEL[r.status] ?? r.status,
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [30, 41, 59] },
      foot: [
        [
          "",
          "",
          "",
          "",
          "Total",
          "",
          income.toLocaleString("en-US"),
          remaining.toLocaleString("en-US"),
          "",
        ],
      ],
      footStyles: { fillColor: [241, 245, 249], textColor: 20 },
    });

    doc.save(`${fileName()}.pdf`);
  };

  /* ---------- Table columns (মোট প্রস্থ ১০৭৬px) ---------- */
  const columns: ColumnsType<CustomerRow> = [
    {
      title: "SL",
      key: "sl",
      width: 56,
      render: (_v, _r, i) => (
        <Text type="secondary">{(page - 1) * limit + i + 1}</Text>
      ),
    },
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 120,
      render: (v: string) => (
        <>
          <div style={{ lineHeight: 1.25 }}>{formatDate(v)}</div>
          <Text type="secondary" style={{ fontSize: 11, lineHeight: 1.2 }}>
            {formatTime(v)}
          </Text>
        </>
      ),
    },
    {
      title: "Customer",
      dataIndex: "customerName",
      key: "customerName",
      width: 150,
      ellipsis: true,
    },
    {
      title: "Phone",
      dataIndex: "phone",
      key: "phone",
      width: 130,
      ellipsis: true,
      render: (v: string) => <Text type="secondary">{v}</Text>,
    },
    {
      title: "Product",
      dataIndex: "productName",
      key: "productName",
      width: 220,
      ellipsis: true,
    },
    {
      title: "Qty",
      dataIndex: "quentity",
      key: "quentity",
      align: "right",
      width: 70,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      align: "right",
      width: 110,
      render: (v: number) => <Text strong>{formatMoney(v)}</Text>,
    },
    {
      title: "Remaining",
      dataIndex: "remainingBalnace",
      key: "remainingBalnace",
      align: "right",
      width: 110,
      render: (v: number) => (
        <Text strong type={v > 0 ? "warning" : "secondary"}>
          {formatMoney(v)}
        </Text>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 110,
      render: (v: string) => <StatusTag status={v} />,
    },
  ];

  /* ---------- Render ---------- */
  if (error) {
    return <ErrorPage error={error} />;
  }

  const dateRangeValue: [dayjs.Dayjs | null, dayjs.Dayjs | null] = [
    startDate ? dayjs(startDate) : null,
    endDate ? dayjs(endDate) : null,
  ];

  const filterFields = (
    <>
      <div>
        {!isDesktop && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Date range
          </Text>
        )}
        {/* ফোনে ক্যালেন্ডার ড্রপডাউন স্ক্রিনের নিচে (bottom sheet) পুরো প্রস্থ জুড়ে দেখাবে,
            স্টার্টিং ডেট ও এন্ডিং ডেটের ক্যালেন্ডার উপরে-নিচে সাজানো থাকবে */}
        <RangePicker
          style={{ width: "100%" }}
          value={dateRangeValue}
          format={DATE_FMT}
          allowEmpty={[true, true]}
          {...(!isDesktop && {
            popupClassName: "cust-range-popup",
            inputReadOnly: true, // ফোনে কিবোর্ড উঠবে না
          })}
          onChange={(_d, strs) => {
            setStartDate(strs[0] || "");
            setEndDate(strs[1] || "");
            setPage(1);
          }}
        />
      </div>
      <div>
        {!isDesktop && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Status
          </Text>
        )}
        <Select
          style={{ width: "100%" }}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: "", label: "All" },
            { value: "PAID", label: "Paid" },
            { value: "UNPAID", label: "Unpaid" },
            { value: "REMAINING", label: "Remaining" },
          ]}
        />
      </div>
    </>
  );

  const searchInput = (
    <Input
      allowClear
      prefix={<SearchOutlined />}
      placeholder="Name, phone or product"
      value={searchTerm}
      onChange={(e) => setSearchTerm(e.target.value)}
    />
  );

  // ফোনে শুধু টেক্সট/ফিল্টার অংশে সামান্য বাম-ডান ফাঁকা, কার্ড-লিস্ট পুরো স্ক্রিন জুড়ে
  const sidePad: React.CSSProperties = isDesktop
    ? {}
    : { paddingLeft: MOBILE_SIDE_PAD, paddingRight: MOBILE_SIDE_PAD };

  // ---------- ছোট স্ট্যাট স্ট্রিপ (বড় বক্সের বদলে একটা লাইনে) ----------
  const statItems = [
    {
      label: "Total income",
      value: formatMoney(totalIncome),
      color: "#16a34a",
    },
    { label: "Total sales", value: String(meta?.total ?? 0) },
    { label: "Items on page", value: String(pageQuantity) },
  ];

  const statStrip = (
    <div
      style={{
        display: isDesktop ? "inline-flex" : "grid",
        gridTemplateColumns: isDesktop ? undefined : "1.5fr 1fr 1fr",
        border: "1px solid #f0f0f0",
        borderRadius: isDesktop ? 8 : 0,
        ...(isDesktop ? {} : { borderLeft: "none", borderRight: "none" }),
        overflow: "hidden",
      }}>
      {statItems.map((it, i) => (
        <div
          key={it.label}
          style={{
            padding: isDesktop ? "4px 16px" : "6px 12px",
            borderLeft: i === 0 ? "none" : "1px solid #f0f0f0",
            minWidth: 0,
          }}>
          <div
            style={{
              fontSize: 11,
              color: "#8c8c8c",
              lineHeight: 1.3,
              whiteSpace: "nowrap",
            }}>
            {it.label}
          </div>
          <div
            style={{
              fontSize: isDesktop ? 16 : 15,
              fontWeight: 600,
              lineHeight: 1.35,
              color: it.color,
              whiteSpace: "nowrap",
            }}>
            {isLoading ? "—" : it.value}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div
      style={{
        maxWidth: 1400,
        margin: "0 auto",
        padding: isDesktop ? "12px 24px" : "12px 0 16px",
        overflow: "hidden",
      }}>
      {/* ডেক্সটপ টেবিল: ১০টা রো-এর জন্য ফিক্সড উচ্চতা, রো কম থাকলেও টেবিল ও পেজিনেশন নড়বে না */}
      <style>{`
        .cust-table .ant-table-thead > tr > th {
          height: ${HEADER_HEIGHT}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .cust-table .ant-table-tbody > tr > td {
          height: ${ROW_HEIGHT}px;
          padding-top: 0 !important;
          padding-bottom: 0 !important;
        }
        .cust-table .ant-table-tbody > tr.ant-table-placeholder > td {
          height: ${ROW_HEIGHT * PAGE_SIZE}px;
        }
        .cust-table .ant-table-content {
          min-height: ${HEADER_HEIGHT + ROW_HEIGHT * PAGE_SIZE}px;
        }

        /* ফোনে Start/End date ক্যালেন্ডার ড্রপডাউন: স্ক্রিনের নিচে পুরো প্রস্থ জুড়ে */
        @media (max-width: 767px) {
          .cust-range-popup {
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
          .cust-range-popup .ant-picker-range-wrapper {
            min-width: 0 !important;
            width: 100% !important;
          }
          .cust-range-popup .ant-picker-panel-container {
            width: 100%;
            overflow: hidden;
          }
          .cust-range-popup .ant-picker-panels {
            display: flex;
            flex-direction: column; /* দুইটা ক্যালেন্ডার উপরে-নিচে */
            width: 100%;
          }
          .cust-range-popup .ant-picker-panel {
            width: 100%;
          }
          .cust-range-popup .ant-picker-date-panel,
          .cust-range-popup .ant-picker-content {
            width: 100% !important;
          }
          .cust-range-popup .ant-picker-content th,
          .cust-range-popup .ant-picker-content td {
            min-width: 0;
          }
        }
      `}</style>

      <Space
        direction="vertical"
        size={isDesktop ? 12 : 12}
        style={{ width: "100%" }}>
        {/* Header + compact stats + Export */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            ...sidePad,
          }}>
          <div style={{ minWidth: 0 }}>
            <Title level={4} style={{ margin: 0 }}>
              Customers
            </Title>
            {isDesktop && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                Sales and income by customer
              </Text>
            )}
          </div>

          {isDesktop && statStrip}

          <Space.Compact block={!isDesktop}>
            <Button
              icon={<DownloadOutlined />}
              onClick={downloadCSV}
              disabled={!rows.length}
              style={!isDesktop ? { flex: 1 } : undefined}>
              CSV
            </Button>
            <Button
              icon={<DownloadOutlined />}
              onClick={downloadExcel}
              disabled={!rows.length}
              style={!isDesktop ? { flex: 1 } : undefined}>
              Excel
            </Button>
            <Button
              icon={<DownloadOutlined />}
              onClick={downloadPDF}
              disabled={!rows.length}
              style={!isDesktop ? { flex: 1 } : undefined}>
              PDF
            </Button>
          </Space.Compact>
        </div>

        {/* ফোনে স্ট্যাট স্ট্রিপ আলাদা লাইনে, পুরো প্রস্থে */}
        {!isDesktop && statStrip}

        {/* Filters */}
        <Card
          size="small"
          style={
            isDesktop
              ? undefined
              : { borderRadius: 0, borderLeft: "none", borderRight: "none" }
          }
          styles={{ body: { padding: isDesktop ? 10 : 12 } }}>
          {isDesktop ? (
            <Row gutter={[12, 12]} align="middle">
              <Col flex="240px">{searchInput}</Col>
              <Col flex="auto">
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(260px, 2fr) 1fr",
                    gap: 12,
                  }}>
                  {filterFields}
                </div>
              </Col>
              <Col>
                <Space>
                  <Button onClick={setToday}>Today</Button>
                  <Button onClick={resetFilters}>Clear filters</Button>
                </Space>
              </Col>
            </Row>
          ) : (
            <Space direction="vertical" size={12} style={{ width: "100%" }}>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1 }}>{searchInput}</div>
                <Badge count={activeFilters} size="small">
                  <Button
                    icon={<FilterOutlined />}
                    type={showFilters ? "primary" : "default"}
                    onClick={() => setShowFilters((s) => !s)}
                    aria-expanded={showFilters}>
                    Filters
                  </Button>
                </Badge>
              </div>
              {showFilters && (
                <Space direction="vertical" size={12} style={{ width: "100%" }}>
                  {filterFields}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 8,
                    }}>
                    <Button onClick={setToday}>Today</Button>
                    <Button onClick={resetFilters}>Clear filters</Button>
                  </div>
                </Space>
              )}
            </Space>
          )}
        </Card>

        {/* Results */}
        {isDesktop ? (
          <Card styles={{ body: { padding: 0 } }}>
            <Table<CustomerRow>
              className="cust-table"
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={rows}
              loading={isLoading || isFetching}
              pagination={false}
              tableLayout="fixed"
              scroll={{ x: 1076 }} // কলামের মোট প্রস্থ; স্ক্রিন এর চেয়ে ছোট হলেই কেবল ডানে-বামে স্ক্রল হবে
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No sales found for these filters. Try a different date range."
                  />
                ),
              }}
            />
          </Card>
        ) : (
          <Space
            direction="vertical"
            size={8}
            style={{ width: "100%", opacity: isFetching ? 0.6 : 1 }}>
            {isLoading ? (
              <>
                <Card
                  size="small"
                  style={{
                    borderRadius: 0,
                    borderLeft: "none",
                    borderRight: "none",
                  }}>
                  <Skeleton active paragraph={{ rows: 3 }} />
                </Card>
                <Card
                  size="small"
                  style={{
                    borderRadius: 0,
                    borderLeft: "none",
                    borderRight: "none",
                  }}>
                  <Skeleton active paragraph={{ rows: 3 }} />
                </Card>
              </>
            ) : rows.length === 0 ? (
              <Card
                style={{
                  borderRadius: 0,
                  borderLeft: "none",
                  borderRight: "none",
                }}>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No sales found for these filters. Try a different date range."
                />
              </Card>
            ) : (
              rows.map((r) => <CustomerCard key={r.id} r={r} />)
            )}
          </Space>
        )}

        {/* Pagination (এক লাইনে: বামে তথ্য, ডানে পেজ নম্বর) */}
        <div
          style={{
            display: "flex",
            flexDirection: isDesktop ? "row" : "column",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            ...sidePad,
          }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Page {meta?.page ?? 1} of {totalPage} · {meta?.total ?? 0} records
          </Text>
          <Pagination
            current={page}
            pageSize={PAGE_SIZE}
            total={meta?.total ?? 0}
            showSizeChanger={false}
            simple={!isDesktop}
            size={isDesktop ? "small" : undefined}
            onChange={(p) => {
              setPage(p);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      </Space>
    </div>
  );
};

export default CustomerPage;
