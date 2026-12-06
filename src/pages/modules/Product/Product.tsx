import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Button,
  Card,
  Col,
  ConfigProvider,
  DatePicker,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Row,
  Skeleton,
  Space,
  Spin,
  Table,
  Typography,
  message,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import ErrorPage from "../../../components/Error/ErrorPage";
import {
  useDeleteProductMutation,
  useGetProductQuery,
} from "../../../redux/features/productApi";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import AddProductModal from "./AddProductModa";
import UpdateProductModal from "./UpdateProductModal";
import { useCalculateAccountQuery } from "../../../redux/features/supplierApi";
import { setSupplierId } from "../../../redux/slices/productSlice";
import {
  getDecryptedItem,
  isValidMongoObjectId,
} from "../../../utils/secureStorage";

const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

interface IProduct {
  id: string;
  productName: string;
  quantity: number;
  sellingProducts?: number;
  price: number;
  totalAmount: number;
  date: string;
  createdAt: string;
  updatedAt: string;
}

const fmt = (n: number | undefined | null) =>
  Number(n ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/**
 * Detects dark mode of the app (Tailwind `dark` class or data-theme="dark"
 * on <html>/<body>) and updates live when the user toggles the theme.
 */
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

const ProductContent = () => {
  const { token } = theme.useToken();
  const screens = useBreakpoint();
  const dispatch = useAppDispatch();
  const location = useLocation();
  // below 768px (antd "md") => card list instead of table
  const isMobile = !screens.md;

  const storedSupplierId = useAppSelector((state) => state.product.supplierId);
  const navigationSupplierId = (
    location.state as { supplierId?: unknown } | null
  )?.supplierId;
  const validNavigationSupplierId = isValidMongoObjectId(navigationSupplierId)
    ? navigationSupplierId
    : null;
  const validStoredSupplierId = isValidMongoObjectId(storedSupplierId)
    ? storedSupplierId
    : null;
  const [isRestoringSupplier, setIsRestoringSupplier] = useState(
    !validNavigationSupplierId && !validStoredSupplierId,
  );
  const supplierId = validNavigationSupplierId ?? validStoredSupplierId;

  useEffect(() => {
    if (validNavigationSupplierId) {
      setIsRestoringSupplier(false);
      dispatch(setSupplierId(validNavigationSupplierId));
      return;
    }
    if (validStoredSupplierId) {
      setIsRestoringSupplier(false);
      return;
    }

    let active = true;
    void getDecryptedItem("supplierId").then((savedSupplierId) => {
      if (active && savedSupplierId) {
        dispatch(setSupplierId(savedSupplierId));
      }
    }).finally(() => {
      if (active) setIsRestoringSupplier(false);
    });

    return () => {
      active = false;
    };
  }, [dispatch, validNavigationSupplierId, validStoredSupplierId]);

  // add product modal
  const [isAddOpen, setIsAddOpen] = useState(false);

  // update product modal
  const [editId, setEditId] = useState<string | null>(null);

  // filter / pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [dateRange, setDateRange] = useState<
    [Dayjs | null, Dayjs | null] | null
  >(null);

  const startDate = dateRange?.[0]?.format("YYYY-MM-DD");
  const endDate = dateRange?.[1]?.format("YYYY-MM-DD");

  // search debounce (500ms)
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 500);
    return () => clearTimeout(t);
  }, [searchInput]);

  const {
    data: product,
    isLoading,
    isFetching,
    error,
  } = useGetProductQuery(
    {
      supplierId,
      page,
      limit,
      searchTerm: searchTerm || undefined,
      startDate,
      endDate,
    },
    { skip: !supplierId },
  );

  // account summary: totalProductAmount / totalPaidAmount / dueBalance
  const {
    data: calculateAccount,
    isLoading: accountLoading,
    isFetching: accountFetching,
    error: accountError,
  } = useCalculateAccountQuery(supplierId, { skip: !supplierId });

  const [deleteProduct] = useDeleteProductMutation();

  if (error) {
    return <ErrorPage error={error} />;
  }
  if (accountError) {
    return <ErrorPage error={accountError} />;
  }
  if (!supplierId) {
    return (
      <Card size="small">
        {isRestoringSupplier ? (
          <Spin />
        ) : (
          <Empty description="Select a supplier to view its products" />
        )}
      </Card>
    );
  }

  const allproduct: IProduct[] = product?.data?.data ?? [];
  const meta = product?.data?.meta;
  const totalAmount = product?.data?.totalAmount ?? 0;

  const account = calculateAccount?.data;
  const totalProductAmount = account?.totalProductAmount ?? 0;
  const totalPaidAmount = account?.totalPaidAmount ?? 0;
  const dueBalance = account?.dueBalance ?? 0;
  const accountBusy = accountLoading || accountFetching;

  const handleEdit = (record: IProduct) => {
    setEditId(record.id);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProduct(id).unwrap();
      message.success("Product deleted");
    } catch (err: any) {
      message.error(err?.data?.message || "Failed to delete product");
    }
  };

  const handlePageChange = (p: number, size: number) => {
    setPage(size !== limit ? 1 : p);
    setLimit(size);
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setDateRange(null);
    setPage(1);
  };

  /* ------------------------------ summary cards ------------------------------ */
  // রং ছাড়া: সাদা/থিম ব্যাকগ্রাউন্ড, পাতলা বর্ডার, কালো লেখা
  const summaryItems = [
    {
      key: "total",
      label: "Total product amount",
      value: totalProductAmount,
    },
    {
      key: "paid",
      label: "Total paid amount",
      value: totalPaidAmount,
    },
    {
      key: "due",
      label: "Due balance",
      value: dueBalance,
    },
  ];

  const summary = (
    <Row gutter={[12, 12]} className="mb-3">
      {summaryItems.map((item) => (
        <Col key={item.key} xs={24} sm={8}>
          <div
            style={{
              height: "100%",
              padding: "10px 14px",
              borderRadius: token.borderRadiusLG,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorFillAlter,
            }}>
            <div style={{ color: token.colorTextSecondary, fontSize: 13 }}>
              {item.label}
            </div>
            {accountBusy ? (
              <Skeleton.Input active size="small" style={{ width: 120 }} />
            ) : (
              <div
                style={{
                  color: token.colorText,
                  fontSize: 22,
                  fontWeight: 600,
                  lineHeight: 1.3,
                  fontVariantNumeric: "tabular-nums",
                  wordBreak: "break-all",
                }}>
                {fmt(item.value)}
              </div>
            )}
          </div>
        </Col>
      ))}
    </Row>
  );

  /* ------------------------------ table columns ------------------------------ */
  const columns: ColumnsType<IProduct> = [
    {
      title: "#",
      key: "sl",
      width: 60,
      render: (_v, _r, index) => (page - 1) * limit + index + 1,
    },
    {
      title: "Product name",
      dataIndex: "productName",
      key: "productName",
      width: 180,
      ellipsis: true,
    },
    {
      title: "Quantity",
      dataIndex: "quantity",
      key: "quantity",
      align: "right",
      width: 100,
    },
    {
      title: "Selling Products",
      dataIndex: "sellingProducts",
      key: "sellingProducts",
      align: "right",
      width: 140,
    },
    {
      title: "Price",
      dataIndex: "price",
      key: "price",
      align: "right",
      width: 110,
      render: (v: number) => fmt(v),
    },
    {
      title: "Total amount",
      dataIndex: "totalAmount",
      key: "totalAmount",
      align: "right",
      width: 130,
      render: (v: number) => fmt(v),
    },
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 120,
      render: (v: string) => dayjs(v).format("DD MMM YYYY"),
    },
    {
      title: "Action",
      key: "action",
      // fixing the column only makes sense when there is room for it
      fixed: screens.lg ? "right" : undefined,
      width: 170,
      render: (_v, record) => (
        <Space size={4}>
          <Button
            size="small"
            type="primary"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}>
            Edit
          </Button>
          <Popconfirm
            title="Delete this product?"
            description="This action cannot be undone."
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.id)}>
            <Button size="small" danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  /* ------------------------------ mobile card list ------------------------------ */
  const mobileList = (
    <Spin spinning={isLoading || isFetching}>
      {allproduct.length === 0 && !(isLoading || isFetching) ? (
        <Empty description="No products found" />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {allproduct.map((item, index) => (
            <Card key={item.id} size="small" styles={{ body: { padding: 12 } }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 8,
                  marginBottom: 8,
                }}>
                <div style={{ minWidth: 0 }}>
                  <Typography.Text strong style={{ wordBreak: "break-word" }}>
                    {(page - 1) * limit + index + 1}. {item.productName}
                  </Typography.Text>
                  <div
                    style={{ color: token.colorTextSecondary, fontSize: 12 }}>
                    {dayjs(item.date).format("DD MMM YYYY")}
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div
                    style={{ color: token.colorTextSecondary, fontSize: 12 }}>
                    Total
                  </div>
                  <div
                    style={{
                      color: token.colorText,
                      fontWeight: 600,
                      fontSize: 16,
                    }}>
                    {fmt(item.totalAmount)}
                  </div>
                </div>
              </div>

              <Row gutter={[8, 8]}>
                <Col span={8}>
                  <div
                    style={{ color: token.colorTextSecondary, fontSize: 12 }}>
                    Quantity
                  </div>
                  <div>{item.quantity}</div>
                </Col>
                <Col span={8}>
                  <div
                    style={{ color: token.colorTextSecondary, fontSize: 12 }}>
                    Selling
                  </div>
                  <div>{item.sellingProducts ?? "-"}</div>
                </Col>
                <Col span={8}>
                  <div
                    style={{ color: token.colorTextSecondary, fontSize: 12 }}>
                    Price
                  </div>
                  <div>{fmt(item.price)}</div>
                </Col>
              </Row>

              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <Button
                  block
                  size="small"
                  type="primary"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(item)}>
                  Edit
                </Button>
                <Popconfirm
                  title="Delete this product?"
                  description="This action cannot be undone."
                  okText="Delete"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => handleDelete(item.id)}>
                  <Button block size="small" danger icon={<DeleteOutlined />}>
                    Delete
                  </Button>
                </Popconfirm>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
        <Pagination
          size="small"
          simple
          current={meta?.page ?? page}
          pageSize={meta?.limit ?? limit}
          total={meta?.total ?? 0}
          showSizeChanger={false}
          onChange={handlePageChange}
        />
      </div>
    </Spin>
  );

  return (
    <Card size="small">
      {/* ফোনে Start/End date ক্যালেন্ডার ড্রপডাউন: স্ক্রিনের নিচে পুরো প্রস্থ জুড়ে */}
      <style>{`
        @media (max-width: 767px) {
          .prod-range-popup {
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
          .prod-range-popup .ant-picker-range-wrapper {
            min-width: 0 !important;
            width: 100% !important;
          }
          .prod-range-popup .ant-picker-panel-container {
            width: 100%;
            overflow: hidden;
          }
          .prod-range-popup .ant-picker-panels {
            display: flex;
            flex-direction: column; /* দুইটা ক্যালেন্ডার উপরে-নিচে */
            width: 100%;
          }
          .prod-range-popup .ant-picker-panel {
            width: 100%;
          }
          .prod-range-popup .ant-picker-date-panel,
          .prod-range-popup .ant-picker-content {
            width: 100% !important;
          }
          .prod-range-popup .ant-picker-content th,
          .prod-range-popup .ant-picker-content td {
            min-width: 0;
          }
        }
      `}</style>

      {/* account summary from API */}
      {summary}

      {/* toolbar: filters + add button, total amount */}
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Row gutter={[8, 8]} style={{ flex: 1 }}>
          <Col xs={24} sm={12} lg="auto">
            <Input.Search
              allowClear
              placeholder="Search product name"
              style={{ width: "100%", minWidth: 200 }}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </Col>
          <Col xs={24} sm={12} lg="auto">
            <RangePicker
              style={{ width: "100%" }}
              value={dateRange as any}
              {...(isMobile && {
                popupClassName: "prod-range-popup",
                inputReadOnly: true, // ফোনে কিবোর্ড উঠবে না
              })}
              onChange={(v) => {
                setDateRange(v as any);
                setPage(1);
              }}
            />
          </Col>
          <Col xs={12} sm={6} lg="auto">
            <Button block onClick={resetFilters}>
              Reset filters
            </Button>
          </Col>
          <Col xs={12} sm={6} lg="auto">
            <Button
              block
              type="primary"
              icon={<PlusOutlined />}
              disabled={!supplierId}
              onClick={() => setIsAddOpen(true)}>
              Add product
            </Button>
          </Col>
        </Row>

        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 8,
            padding: "6px 14px",
            borderRadius: token.borderRadiusLG,
            border: `1px solid ${token.colorBorderSecondary}`,
            background: token.colorFillAlter,
          }}>
          <span style={{ color: token.colorTextSecondary, fontSize: 13 }}>
            Total amount
          </span>
          <span
            style={{
              color: token.colorText,
              fontSize: 20,
              fontWeight: 600,
              lineHeight: 1.2,
            }}>
            {fmt(totalAmount)}
          </span>
        </div>
      </div>

      {isMobile ? (
        mobileList
      ) : (
        <Table<IProduct>
          size="small"
          rowKey="id"
          columns={columns}
          dataSource={allproduct}
          loading={isLoading || isFetching}
          // x: horizontal scroll on tablets / small laptops
          // y: sticky header with internal scroll on larger screens
          scroll={{
            x: 960,
            y: screens.lg ? "calc(100vh - 420px)" : undefined,
          }}
          pagination={{
            current: meta?.page ?? page,
            pageSize: meta?.limit ?? limit,
            total: meta?.total ?? 0,
            size: "small",
            showSizeChanger: true,
            responsive: true,
            pageSizeOptions: [10, 20, 50, 100],
            showTotal: screens.lg
              ? (total, range) => `${range[0]}-${range[1]} of ${total} products`
              : undefined,
            onChange: handlePageChange,
          }}
        />
      )}

      <AddProductModal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        supplierId={supplierId}
      />

      <UpdateProductModal
        open={!!editId}
        productId={editId}
        onClose={() => setEditId(null)}
      />
    </Card>
  );
};

const Product = () => {
  const isDark = useIsDark();

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}>
      <ProductContent />
    </ConfigProvider>
  );
};

export default Product;