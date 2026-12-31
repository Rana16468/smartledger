import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  ConfigProvider,
  DatePicker,
  Empty,
  Grid,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Spin,
  Table,
  Tooltip,
  Typography,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  BarcodeOutlined,
  LineChartOutlined,
  PrinterOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import Barcode from "react-barcode";
import { useReactToPrint } from "react-to-print";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useGetMyProductListQuery } from "../../../redux/features/productApi";
import ErrorPage from "../../../components/Error/ErrorPage";

const { RangePicker } = DatePicker;
const { Text } = Typography;

interface ISupplier {
  name: string;
  companyName: string;
  address: string;
  phone: string;
}

interface IPurchase {
  id: string;
  productName: string;
  quantity: number;
  price: number;
  totalAmount: number;
  supplierId: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  supplier: ISupplier;
}

const money = (v?: number) =>
  Number(v ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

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

/* ---------------- Product Analysis Button ---------------- */

interface IAnalysisButtonProps {
  productId: string;
  block?: boolean;
  size?: "small" | "middle";
}

const ProductAnalysisButton = ({
  productId,
  block = false,
  size = "small",
}: IAnalysisButtonProps) => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <Tooltip title={t("View detailed product analysis")}>
      <Button
        type="primary"
        size={size}
        block={block}
        icon={<LineChartOutlined />}
        // route: product-analysis/:productId
        // পুরো path লাগলে এখানে দিন, যেমন `/dashboard/product-analysis/${productId}`
        onClick={() => navigate(`../product-analysis/${productId}`)}
        style={{ fontWeight: 500 }}>
        {t("Product analysis")}
      </Button>
    </Tooltip>
  );
};

/* ---------------- Barcode Modal ---------------- */

interface IBarcodeModalProps {
  open: boolean;
  onClose: () => void;
  product: IPurchase | null;
  isMobile: boolean;
}

const BarcodeModal = ({
  open,
  onClose,
  product,
  isMobile,
}: IBarcodeModalProps) => {
  const { t } = useTranslation();
  const [copies, setCopies] = useState(1);
  const [sellPrice, setSellPrice] = useState<number | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // নতুন প্রোডাক্ট খুললে কপি আর দাম রিসেট
  useEffect(() => {
    setCopies(1);
    setSellPrice(product?.price ?? null);
  }, [product?.id]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: product?.productName ?? "barcode",
  });

  if (!product) return null;

  // ফাঁকা রাখলে আসল দামই ধরা হবে
  const finalPrice = sellPrice ?? product.price;
  const priceChanged = finalPrice !== product.price;

  // দাম না বদলালে শুধু id, বদলালে id|দাম
  const barcodeValue = priceChanged
    ? `${product.id}|${finalPrice}`
    : product.id;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={
        <span>
          <BarcodeOutlined /> {t("Barcode label")}
        </span>
      }
      width={isMobile ? "calc(100vw - 24px)" : 560}
      style={isMobile ? { top: 12, maxWidth: "calc(100vw - 24px)" } : undefined}
      destroyOnClose
      footer={[
        <Button key="close" onClick={onClose}>
          {t("Close")}
        </Button>,
        <Button
          key="print"
          type="primary"
          icon={<PrinterOutlined />}
          onClick={() => handlePrint()}>
          {t("Print")}
        </Button>,
      ]}>
      <div
        style={{
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          flexWrap: "wrap",
          alignItems: isMobile ? "stretch" : "center",
          gap: isMobile ? 10 : 16,
          margin: "8px 0 16px",
        }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Text
            type="secondary"
            style={{ minWidth: isMobile ? 90 : undefined }}>
            {t("Copies")}
          </Text>
          <InputNumber
            min={1}
            max={200}
            value={copies}
            onChange={(v) => setCopies(v ?? 1)}
            style={{ flex: isMobile ? 1 : undefined }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Text
            type="secondary"
            style={{ minWidth: isMobile ? 90 : undefined }}>
            {t("Selling price")}
          </Text>
          <InputNumber
            min={0}
            precision={2}
            value={sellPrice}
            placeholder={money(product.price)}
            onChange={(v) => setSellPrice(v)}
            style={{
              width: isMobile ? undefined : 140,
              flex: isMobile ? 1 : undefined,
            }}
          />
          {priceChanged && (
            <Button size="small" onClick={() => setSellPrice(product.price)}>
              {t("Reset")}
            </Button>
          )}
        </div>
      </div>

      <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
        {t("Purchase price")}: {money(product.price)}
        {priceChanged && ` → ${t("Barcode price")}: ${money(finalPrice)}`}
      </Text>

      {/* এই div টাই প্রিন্ট হবে। সবসময় সাদা ব্যাকগ্রাউন্ড, কালো বারকোড */}
      <div
        ref={printRef}
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: isMobile ? "center" : "flex-start",
          gap: 8,
          background: "#fff",
          padding: 8,
          color: "#000",
          borderRadius: 8,
          maxHeight: isMobile ? "45vh" : undefined,
          overflowY: isMobile ? "auto" : undefined,
        }}>
        {Array.from({ length: copies }).map((_, i) => (
          <div
            key={i}
            style={{
              width: 220,
              maxWidth: "100%",
              textAlign: "center",
              border: "1px dashed #bbb",
              padding: "6px 6px 2px",
              background: "#fff",
              pageBreakInside: "avoid",
              overflow: "hidden",
            }}>
            <div style={{ fontWeight: 600, fontSize: 13 }}>
              {product.productName}
            </div>
            <Barcode
              value={barcodeValue}
              format="CODE128"
              width={1.1}
              height={50}
              displayValue={false}
              margin={4}
              background="#ffffff"
              lineColor="#000000"
            />
          </div>
        ))}
      </div>
    </Modal>
  );
};

/* ---------------- Mobile card ---------------- */

interface IMobileCardProps {
  item: IPurchase;
  serial: number;
  onBarcode: (item: IPurchase) => void;
}

const MobileCard = ({ item, serial, onBarcode }: IMobileCardProps) => {
  const { token } = theme.useToken();
  const { t } = useTranslation();

  const stat = (label: string, value: string, strong = false) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
        {label}
      </div>
      <div
        style={{ fontWeight: strong ? 600 : 500, fontSize: strong ? 15 : 14 }}>
        {value}
      </div>
    </div>
  );

  return (
    <div
      style={{
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        background: token.colorBgContainer,
        padding: 12,
      }}>
      {/* Top: serial + name + date */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 8,
        }}>
        <div style={{ minWidth: 0 }}>
          <div
            style={{ fontWeight: 600, fontSize: 15, wordBreak: "break-word" }}>
            <span style={{ color: token.colorTextSecondary, fontWeight: 400 }}>
              #{serial}{" "}
            </span>
            {item.productName}
          </div>
        </div>
        <Text type="secondary" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
          {dayjs(item.date).format("DD MMM YYYY")}
        </Text>
      </div>

      {/* Supplier */}
      <div
        style={{
          marginTop: 8,
          paddingTop: 8,
          borderTop: `1px dashed ${token.colorBorderSecondary}`,
          fontSize: 13,
          lineHeight: 1.6,
        }}>
        <div>
          <b>{item.supplier?.name}</b>
          {item.supplier?.companyName && (
            <Text type="secondary"> · {item.supplier.companyName}</Text>
          )}
        </div>
        {item.supplier?.phone && (
          <div>
            <a href={`tel:${item.supplier.phone}`}>{item.supplier.phone}</a>
          </div>
        )}
        {item.supplier?.address && (
          <Text type="secondary">{item.supplier.address}</Text>
        )}
      </div>

      {/* Numbers */}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginTop: 10,
          padding: "8px 10px",
          borderRadius: token.borderRadius,
          background: token.colorFillAlter,
        }}>
        {stat(t("Quantity"), String(item.quantity))}
        {stat(t("Price"), money(item.price))}
        {stat(t("Total"), money(item.totalAmount), true)}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <Button
          style={{ flex: 1 }}
          icon={<BarcodeOutlined />}
          onClick={() => onBarcode(item)}>
          {t("Barcode")}
        </Button>
        <div style={{ flex: 1 }}>
          <ProductAnalysisButton productId={item.id} size="middle" block />
        </div>
      </div>
    </div>
  );
};

/* ---------------- Purchase Content ---------------- */

const PurchaseContent = () => {
  const { token } = theme.useToken();
  const { t } = useTranslation();
  const screens = Grid.useBreakpoint();
  // md = 768px এর নিচে হলে ফোন ধরা হবে
  const isMobile = screens.md === false;

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [dateRange, setDateRange] = useState<
    [Dayjs | null, Dayjs | null] | null
  >(null);
  const [barcodeProduct, setBarcodeProduct] = useState<IPurchase | null>(null);

  const startDate = dateRange?.[0]?.format("YYYY-MM-DD");
  const endDate = dateRange?.[1]?.format("YYYY-MM-DD");

  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 500);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isFetching, error } = useGetMyProductListQuery({
    page,
    limit,
    searchTerm: searchTerm || undefined,
    startDate,
    endDate,
  });

  const columns: ColumnsType<IPurchase> = useMemo(
    () => [
      {
        title: "SL",
        key: "sl",
        width: 60,
        render: (_v, _r, index) => (page - 1) * limit + index + 1,
      },
      {
        title: t("Product name"),
        dataIndex: "productName",
        key: "productName",
        width: 180,
      },
      {
        title: t("Supplier"),
        key: "supplierName",
        width: 150,
        render: (_v, r) => r.supplier?.name,
      },
      {
        title: t("Company"),
        key: "companyName",
        width: 150,
        render: (_v, r) => r.supplier?.companyName,
      },
      {
        title: t("Phone"),
        key: "phone",
        width: 140,
        render: (_v, r) => r.supplier?.phone,
      },
      {
        title: t("Address"),
        key: "address",
        width: 170,
        render: (_v, r) => r.supplier?.address,
      },
      {
        title: t("Quantity"),
        dataIndex: "quantity",
        key: "quantity",
        align: "right",
        width: 100,
      },
      {
        title: t("Price"),
        dataIndex: "price",
        key: "price",
        align: "right",
        width: 110,
        render: (v: number) => money(v),
      },
      {
        title: t("Total amount"),
        dataIndex: "totalAmount",
        key: "totalAmount",
        align: "right",
        width: 130,
        render: (v: number) => money(v),
      },
      {
        title: t("Date"),
        dataIndex: "date",
        key: "date",
        width: 120,
        render: (v: string) => dayjs(v).format("DD MMM YYYY"),
      },
      {
        title: t("Action"),
        key: "action",
        align: "center",
        fixed: "right",
        width: 260,
        render: (_v, r) => (
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            <Button
              size="small"
              icon={<BarcodeOutlined />}
              onClick={() => setBarcodeProduct(r)}>
              {t("Barcode")}
            </Button>
            <ProductAnalysisButton productId={r.id} />
          </div>
        ),
      },
    ],
    [page, limit, t],
  );

  if (error) {
    return <ErrorPage error={error} />;
  }

  const allProduct: IPurchase[] = data?.data?.data ?? [];
  const meta = data?.data?.meta;
  const totalAmount = data?.data?.totalAmount ?? 0;

  return (
    <Card
      size="small"
      style={{ height: isMobile ? "auto" : "100%" }}
      styles={{
        body: {
          display: "flex",
          flexDirection: "column",
          height: isMobile ? "auto" : "100%",
          minHeight: 0,
          padding: isMobile ? 12 : undefined,
        },
      }}>
      {/* ফোনে Start/End date ক্যালেন্ডার ড্রপডাউন: স্ক্রিনের নিচে পুরো প্রস্থ জুড়ে */}
      <style>{`
        @media (max-width: 767px) {
          .pur-range-popup {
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
          .pur-range-popup .ant-picker-range-wrapper {
            min-width: 0 !important;
            width: 100% !important;
          }
          .pur-range-popup .ant-picker-panel-container {
            width: 100%;
            overflow: hidden;
          }
          .pur-range-popup .ant-picker-panels {
            display: flex;
            flex-direction: column; /* দুইটা ক্যালেন্ডার উপরে-নিচে */
            width: 100%;
          }
          .pur-range-popup .ant-picker-panel {
            width: 100%;
          }
          .pur-range-popup .ant-picker-date-panel,
          .pur-range-popup .ant-picker-content {
            width: 100% !important;
          }
          .pur-range-popup .ant-picker-content th,
          .pur-range-popup .ant-picker-content td {
            min-width: 0;
          }
        }
      `}</style>

      {/* Filter bar */}
      <div
        style={{
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          flexWrap: "wrap",
          alignItems: isMobile ? "stretch" : "center",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 12,
        }}>
        <div
          style={{
            display: "flex",
            flexDirection: isMobile ? "column" : "row",
            flexWrap: "wrap",
            gap: 8,
          }}>
          <Input.Search
            allowClear
            placeholder={t("Search product or supplier")}
            style={{ width: isMobile ? "100%" : 260 }}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <RangePicker
            allowClear
            style={{ width: isMobile ? "100%" : undefined }}
            value={dateRange as any}
            {...(isMobile && {
              popupClassName: "pur-range-popup",
              inputReadOnly: true, // ফোনে কিবোর্ড উঠবে না
            })}
            onChange={(v) => {
              setDateRange(v as any);
              setPage(1);
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: isMobile ? "space-between" : "flex-start",
            gap: 8,
            padding: "6px 14px",
            borderRadius: token.borderRadiusLG,
            border: `1px solid ${token.colorBorderSecondary}`,
            background: token.colorFillAlter,
          }}>
          <span style={{ color: token.colorTextSecondary, fontSize: 13 }}>
            {t("Total amount")}
          </span>
          <span
            style={{
              color: token.colorPrimary,
              fontSize: 20,
              fontWeight: 600,
              lineHeight: 1.2,
            }}>
            {money(totalAmount)}
          </span>
        </div>
      </div>

      {isMobile ? (
        /* ---------- Phone: card list ---------- */
        <Spin spinning={isLoading || isFetching}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {allProduct.length === 0 && !isLoading ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t("No products found")}
              />
            ) : (
              allProduct.map((item, index) => (
                <MobileCard
                  key={item.id}
                  item={item}
                  serial={(page - 1) * limit + index + 1}
                  onBarcode={setBarcodeProduct}
                />
              ))
            )}
          </div>

          {(meta?.total ?? 0) > 0 && (
            <div style={{ marginTop: 14, textAlign: "center" }}>
              <Pagination
                simple
                current={meta?.page ?? page}
                pageSize={meta?.limit ?? limit}
                total={meta?.total ?? 0}
                showSizeChanger={false}
                onChange={(p) => {
                  setPage(p);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
              <div style={{ marginTop: 6 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t("{{count}} products", { count: meta?.total })}
                </Text>
              </div>
            </div>
          )}
        </Spin>
      ) : (
        /* ---------- Tablet / Laptop: table ---------- */
        <div style={{ flex: 1, minHeight: 0 }}>
          <Table<IPurchase>
            size="small"
            rowKey="id"
            columns={columns}
            dataSource={allProduct}
            loading={isLoading || isFetching}
            sticky
            scroll={{ x: 1450, y: "calc(100vh - 290px)" }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t("No products found")}
                />
              ),
            }}
            pagination={{
              current: meta?.page ?? page,
              pageSize: meta?.limit ?? limit,
              total: meta?.total ?? 0,
              size: "small",
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (total, range) =>
                t("{{from}}–{{to}} of {{count}} products", {
                  from: range[0],
                  to: range[1],
                  count: total,
                }),
              onChange: (p, size) => {
                setPage(size !== limit ? 1 : p);
                setLimit(size);
              },
            }}
          />
        </div>
      )}

      <BarcodeModal
        open={!!barcodeProduct}
        product={barcodeProduct}
        isMobile={isMobile}
        onClose={() => setBarcodeProduct(null)}
      />
    </Card>
  );
};

const PurchasePage = () => {
  const isDark = useIsDark();

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}>
      <PurchaseContent />
    </ConfigProvider>
  );
};

export default PurchasePage;
