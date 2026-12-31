import { useEffect, useState } from "react";
import type { CSSProperties, UIEvent } from "react";
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Button,
  Row,
  Col,
  Grid,
  message,
  theme,
} from "antd";
import { CloseOutlined } from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { useGetProductQuery } from "../../../redux/features/productApi";
import { useRecordedInvoicesMutation } from "../../../redux/features/invoicesApi";

// ---------- Types ----------
type InvoiceStatus = "PAID" | "UNPAID" | "REMAINING";

interface Product {
  id: string;
  productName: string;
  quantity: number; // stock-এ যতগুলো আছে (available)
  price: number;
  totalAmount: number;
  date: string;
  createdAt: string;
  updatedAt: string;
}

interface ProductMeta {
  page: number;
  limit: number;
  total: number;
  totalPage: number;
}

interface ProductsResponse {
  success: boolean;
  message: string;
  data: {
    meta: ProductMeta;
    totalAmount: number;
    data: Product[];
  };
}

interface ProductQueryParams {
  page: number;
  limit: number;
  searchTerm?: string;
}

// ইনভয়েসে যে প্রোডাক্টগুলো সিলেক্ট করা হয়েছে
interface SelectedProduct {
  id: string;
  productName: string;
  price: number; // এডিট করা যাবে
  available: number;
  quantity: number; // ইউজার যেটা হাতে দিবে
}

interface AddInvoiceProps {
  open: boolean;
  onClose: () => void;
}

interface InvoiceFormValues {
  customerName?: string;
  phone?: string;
  productName?: string;
  status: InvoiceStatus;
  quentity: number; // backend-এর spelling অনুযায়ী
  amount?: number;
  remainingBalnace?: number; // integer (backend-এর spelling অনুযায়ী)
  date: Dayjs;
}

interface InvoicePayload {
  customerName?: string;
  phone?: string;
  productName?: string;
  productListId?: {
    productId: string;
    productQuentity: number;
    amount: number; // এডিট করা price
  }[];
  status: InvoiceStatus;
  quentity: number;
  amount?: number; // UNPAID হলে যাবে না
  remainingBalnace?: number; // PAID হলে যাবে না
  date: string;
}

const PAGE_LIMIT = 10;

const round2 = (n: number): number => Math.round(n * 100) / 100;

// ফোনে ইনপুটে ফোকাস করলে iOS যেন জুম না করে (১৬px এর কম হলে জুম করে)
const MOBILE_CSS = `
.invoice-modal-mobile .ant-input,
.invoice-modal-mobile .ant-input-number-input,
.invoice-modal-mobile .ant-picker-input > input,
.invoice-modal-mobile .ant-select-selection-search-input,
.invoice-modal-mobile .ant-select-selection-item,
.invoice-modal-mobile .ant-select-selection-placeholder {
  font-size: 16px !important;
}
.invoice-modal-mobile .ant-form-item { margin-bottom: 16px; }
.invoice-modal-mobile .ant-form-item-label > label { font-weight: 500; }
`;

const AddInvoice = ({ open, onClose }: AddInvoiceProps) => {
  const [form] = Form.useForm<InvoiceFormValues>();
  const { token } = theme.useToken();
  const { t } = useTranslation();
  const screens = Grid.useBreakpoint();
  // sm (≥576px) এর নিচে হলে ফোন ধরা হবে
  const isMobile = !screens.sm;

  const [createInvoice, { isLoading: isSubmitting }] =
    useRecordedInvoicesMutation();

  // ---------- status অনুযায়ী ফিল্ড দেখানো ----------
  const status = Form.useWatch("status", form) ?? "PAID";
  const showAmount = status !== "UNPAID"; // PAID, REMAINING
  const showRemaining = status !== "PAID"; // UNPAID, REMAINING

  // ---------- product dropdown states ----------
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [products, setProducts] = useState<Product[]>([]);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [selectedProducts, setSelectedProducts] = useState<SelectedProduct[]>(
    [],
  );
  // null = এখনো জানা নেই, false = দোকানে কোনো প্রোডাক্টই নেই
  const [productsAvailable, setProductsAvailable] = useState<boolean | null>(
    null,
  );

  const hasSelection = selectedProducts.length > 0;

  // search debounce (500ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryParams: ProductQueryParams = {
    page,
    limit: PAGE_LIMIT,
    ...(searchTerm && { searchTerm }),
  };

  // মডাল বন্ধ থাকলে API কল হবে না
  const { currentData, isFetching, error } = useGetProductQuery(queryParams, {
    skip: !open,
  });

  // নতুন পেজের ডেটা আসলে আগের লিস্টের নিচে জুড়বে, page 1 হলে নতুন করে বসাবে
  useEffect(() => {
    const res = currentData as ProductsResponse | undefined;
    if (!res?.data) return;

    const incoming = res.data.data ?? [];
    const meta = res.data.meta;

    setProducts((prev) =>
      meta.page === 1
        ? incoming
        : [
            ...prev,
            ...incoming.filter((n) => !prev.some((p) => p.id === n.id)),
          ],
    );
    setHasMore(meta.page < meta.totalPage);

    // সার্চ ছাড়া লোডে যদি প্রোডাক্ট ০ হয়, তাহলে ড্রপডাউন দেখানো হবে না
    if (!searchTerm && meta.page === 1) {
      setProductsAvailable(meta.total > 0);
    }
  }, [currentData, searchTerm]);

  // প্রোডাক্ট নেই বা লোডই হয়নি — তখন ড্রপডাউন লুকানো থাকবে, হাতে লিখে দেওয়া যাবে
  const showProductPicker =
    productsAvailable !== false && !(error && products.length === 0);

  // ড্রপডাউনের নিচে স্ক্রল করলে পরের ১০টা লোড হবে
  const handlePopupScroll = (e: UIEvent<HTMLDivElement>): void => {
    const el = e.currentTarget;
    const reachedBottom =
      el.scrollTop + el.offsetHeight >= el.scrollHeight - 10;
    if (reachedBottom && hasMore && !isFetching) {
      setPage((p) => p + 1);
    }
  };

  /**
   * সিলেকশন বদলালে ফর্ম ফিল্ড অটো আপডেট:
   * - productName  → নামগুলো কমা দিয়ে (শুধু প্রোডাক্ট add/remove করলে)
   * - quentity     → সব প্রোডাক্টের quantity-র যোগফল
   * - amount       → price × quantity-র যোগফল (পরে হাতে বদলানো যাবে)
   * - remainingBalnace → অটো হয় না, ইউজার নিজে দিবে
   */
  const applySelection = (
    next: SelectedProduct[],
    options: { updateName: boolean },
  ): void => {
    setSelectedProducts(next);

    if (next.length > 0) {
      form.setFieldsValue({
        ...(options.updateName && {
          productName: next.map((p) => p.productName).join(", "),
        }),
        quentity: next.reduce((sum, p) => sum + p.quantity, 0),
        amount: round2(next.reduce((sum, p) => sum + p.price * p.quantity, 0)),
      });
    } else {
      // সব প্রোডাক্ট সরিয়ে ফেললে আবার হাতে লেখার মোডে ফিরবে
      form.setFieldsValue({
        productName: undefined,
        quentity: 1,
        amount: undefined,
      });
    }
  };

  const handleSelectProduct = (id: string | null): void => {
    if (!id) return;
    const product = products.find((p) => p.id === id);
    if (!product || selectedProducts.some((p) => p.id === id)) return;

    applySelection(
      [
        ...selectedProducts,
        {
          id: product.id,
          productName: product.productName,
          price: product.price,
          available: product.quantity,
          quantity: 1,
        },
      ],
      { updateName: true },
    );
    setSearchInput(""); // সিলেক্টের পর সার্চ ক্লিয়ার
  };

  const handleQuantityChange = (id: string, value: number | null): void => {
    applySelection(
      selectedProducts.map((p) =>
        p.id === id ? { ...p, quantity: value ?? 1 } : p,
      ),
      { updateName: false },
    );
  };

  // প্রোডাক্টের price এডিট করলে amount আবার অটো হিসাব হবে
  const handlePriceChange = (id: string, value: number | null): void => {
    applySelection(
      selectedProducts.map((p) =>
        p.id === id ? { ...p, price: value ?? 0 } : p,
      ),
      { updateName: false },
    );
  };

  const handleRemoveProduct = (id: string): void => {
    applySelection(
      selectedProducts.filter((p) => p.id !== id),
      { updateName: true },
    );
  };

  // PAID করলে আগের দেওয়া remaining মুছে যাবে
  const handleStatusChange = (value: InvoiceStatus): void => {
    if (value === "PAID") {
      form.setFieldsValue({ remainingBalnace: undefined });
    }
  };

  const handleClose = (): void => {
    form.resetFields();
    setSelectedProducts([]);
    setSearchInput("");
    setSearchTerm("");
    setPage(1);
    setProducts([]);
    setHasMore(false);
    setProductsAvailable(null);
    onClose();
  };

  const handleSubmit = async (): Promise<void> => {
    try {
      const values = await form.validateFields();

      const payload: InvoicePayload = {
        status: values.status,
        quentity: values.quentity,
        date: values.date.toISOString(),
      };

      // UNPAID এ amount পাঠানো হবে না
      if (values.status !== "UNPAID" && values.amount != null) {
        payload.amount = values.amount;
      }

      // PAID এ remaining পাঠানো হবে না
      if (values.status !== "PAID" && values.remainingBalnace != null) {
        payload.remainingBalnace = values.remainingBalnace;
      }

      // optional ফিল্ড — ফাঁকা থাকলে পাঠানো হবে না
      const customerName = values.customerName?.trim();
      const phone = values.phone?.trim();
      const productName = values.productName?.trim();

      if (customerName) payload.customerName = customerName;
      if (phone) payload.phone = phone;
      if (productName) payload.productName = productName;

      // প্রোডাক্ট সিলেক্ট করা থাকলেই productListId যাবে
      if (selectedProducts.length > 0) {
        payload.productListId = selectedProducts.map((p) => ({
          productId: p.id,
          productQuentity: p.quantity, // backend-এর spelling অনুযায়ী
          amount: p.price, // এডিট করা প্রতি ইউনিট price (লাইন টোটাল চাইলে p.price * p.quantity)
        }));
      }

      await createInvoice(payload).unwrap();
      message.success(t("Invoice added"));
      handleClose();
    } catch (err) {
      // form validation error হলে antd নিজেই ফিল্ডে এরর দেখাবে
      if ((err as { errorFields?: unknown })?.errorFields) return;
      const apiError = err as { data?: { message?: string } };
      message.error(apiError?.data?.message || t("Failed to add invoice"));
    }
  };

  // ---------- Modal layout: ফোনে ফুল-স্ক্রিন শিট, ল্যাপটপে আগের মতোই ----------
  const mobileModalProps = {
    width: "100%",
    centered: false,
    style: {
      top: 0,
      margin: 0,
      padding: 0,
      maxWidth: "100vw",
    } as CSSProperties,
    styles: {
      content: {
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        borderRadius: 0,
        padding: 0,
      } as CSSProperties,
      header: {
        margin: 0,
        padding: "14px 16px",
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      } as CSSProperties,
      body: {
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
        overflowX: "hidden",
        padding: "16px 16px 8px",
        WebkitOverflowScrolling: "touch",
      } as CSSProperties,
      footer: {
        margin: 0,
        padding: `12px 16px calc(12px + env(safe-area-inset-bottom, 0px))`,
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorBgContainer,
      } as CSSProperties,
    },
  };

  const desktopModalProps = {
    width: 760,
    centered: true,
    styles: {
      // ফর্ম বড় হলে শুধু ভেতরটা স্ক্রল করবে, হেডার ও বাটন জায়গায় থাকবে
      body: {
        maxHeight: "calc(100dvh - 190px)",
        overflowY: "auto",
        overflowX: "hidden",
        paddingTop: 8,
        paddingRight: 4,
      } as CSSProperties,
    },
  };

  const mobileFooter = (
    <div style={{ display: "flex", gap: 10 }}>
      <Button size="middle" onClick={handleClose} style={{ flex: 1 }}>
        {t("Cancel")}
      </Button>
      <Button
        type="primary"
        size="middle"
        loading={isSubmitting}
        onClick={handleSubmit}
        style={{ flex: 2 }}>
        {t("Add invoice")}
      </Button>
    </div>
  );

  return (
    <>
      {isMobile && <style>{MOBILE_CSS}</style>}

      <Modal
        title={t("Add invoice")}
        open={open}
        onOk={handleSubmit}
        onCancel={handleClose}
        okText={t("Add invoice")}
        cancelText={t("Cancel")}
        confirmLoading={isSubmitting}
        destroyOnClose
        maskClosable={false}
        wrapClassName={isMobile ? "invoice-modal-mobile" : undefined}
        footer={isMobile ? mobileFooter : undefined}
        {...(isMobile ? mobileModalProps : desktopModalProps)}>
        <Form<InvoiceFormValues>
          form={form}
          layout="vertical"
          size="middle"
          requiredMark={false}
          initialValues={{ status: "PAID", quentity: 1, date: dayjs() }}>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="customerName" label={t("Customer name (optional)")}>
                <Input placeholder={t("Customer name example")} autoComplete="off" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="phone"
                label={t("Phone (optional)")}
                rules={[
                  {
                    pattern: /^\+?\d{10,15}$/,
                    message: t("Enter a valid phone number"),
                  },
                ]}>
                <Input
                  type="tel"
                  inputMode="tel"
                  placeholder="+8801700000000"
                />
              </Form.Item>
            </Col>
          </Row>

          {/* ---------- Product picker (প্রোডাক্ট থাকলেই দেখাবে) ---------- */}
          {showProductPicker && (
            <Form.Item label={t("Select products (optional)")}>
              <Select<string | null>
                showSearch
                value={null}
                placeholder={t("Search and add product")}
                filterOption={false} // সার্চ সার্ভার থেকে হবে
                onSearch={setSearchInput}
                onSelect={handleSelectProduct}
                onPopupScroll={handlePopupScroll}
                loading={isFetching}
                listHeight={isMobile ? 240 : 300}
                // মডালের স্ক্রলের ভেতরে ঠিকঠাক বসার জন্য
                getPopupContainer={(trigger) =>
                  trigger.parentElement ?? document.body
                }
                notFoundContent={
                  error
                    ? t("Failed to load products")
                    : isFetching
                      ? t("Loading...")
                      : t("No product found")
                }
                options={products.map((p) => ({
                  value: p.id,
                  label: p.productName,
                  product: p,
                  disabled:
                    p.quantity <= 0 ||
                    selectedProducts.some((s) => s.id === p.id),
                }))}
                optionRender={(option) => {
                  const p = option.data.product as Product;
                  const added = selectedProducts.some((s) => s.id === p.id);

                  // ফোনে দুই লাইনে: নাম উপরে, দাম ও স্টক নিচে
                  if (isMobile) {
                    return (
                      <div style={{ whiteSpace: "normal", padding: "4px 0" }}>
                        <div style={{ fontWeight: 600, lineHeight: 1.3 }}>
                          {p.productName}
                        </div>
                        <div
                          style={{
                            color: token.colorTextSecondary,
                            fontSize: 13,
                            marginTop: 2,
                          }}>
                          {t("Price")}: {p.price} · {t("Available")}: {p.quantity}
                          {added ? ` · ${t("Added")}` : ""}
                          {p.quantity <= 0 ? ` · ${t("Out of stock")}` : ""}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div style={{ whiteSpace: "normal", padding: "2px 0" }}>
                      <b>{p.productName}</b>
                      <span style={{ color: token.colorTextSecondary }}>
                        {" → "}{t("Price")}: {p.price}
                        {" → "}{t("Available")}: {p.quantity}
                        {added ? ` (${t("Added")})` : ""}
                        {p.quantity <= 0 ? ` (${t("Out of stock")})` : ""}
                      </span>
                    </div>
                  );
                }}
                style={{ width: "100%" }}
              />

              {/* ---------- Selected products with editable price & quantity ---------- */}
              {hasSelection && (
                <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                  {selectedProducts.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        padding: isMobile ? 12 : "10px 12px",
                        border: `1px solid ${token.colorBorderSecondary}`,
                        borderRadius: token.borderRadiusLG,
                        background: isMobile
                          ? token.colorFillQuaternary
                          : undefined,
                        display: "flex",
                        alignItems: isMobile ? "stretch" : "center",
                        flexDirection: isMobile ? "column" : "row",
                        flexWrap: "wrap",
                        gap: 10,
                      }}>
                      {/* নাম + remove বাটন */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                          gap: 8,
                          minWidth: 140,
                          flex: isMobile ? undefined : "1 1 160px",
                        }}>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              wordBreak: "break-word",
                              lineHeight: 1.3,
                            }}>
                            {p.productName}
                          </div>
                          <div
                            style={{
                              color: token.colorTextSecondary,
                              fontSize: 12,
                              marginTop: 2,
                            }}>
                            Available: {p.available}
                          </div>
                        </div>

                        {isMobile && (
                          <Button
                            type="text"
                            danger
                            size="middle"
                            icon={<CloseOutlined />}
                            onClick={() => handleRemoveProduct(p.id)}
                            aria-label={t("Remove {{name}}", { name: p.productName })}
                            style={{ flexShrink: 0, marginTop: -4 }}
                          />
                        )}
                      </div>

                      {/* price + qty */}
                      <div
                        style={{
                          display: isMobile ? "grid" : "flex",
                          gridTemplateColumns: isMobile ? "1fr 1fr" : undefined,
                          gap: 8,
                        }}>
                        <InputNumber
                          min={0}
                          inputMode="decimal"
                          value={p.price}
                          onChange={(v) => handlePriceChange(p.id, v)}
                          addonBefore={t("Price")}
                          style={{ width: isMobile ? "100%" : 160 }}
                        />

                        <InputNumber
                          min={1}
                          max={p.available}
                          inputMode="numeric"
                          value={p.quantity}
                          onChange={(v) => handleQuantityChange(p.id, v)}
                          addonBefore={t("Qty")}
                          style={{ width: isMobile ? "100%" : 130 }}
                        />
                      </div>

                      {!isMobile && (
                        <Button
                          type="text"
                          danger
                          icon={<CloseOutlined />}
                          onClick={() => handleRemoveProduct(p.id)}
                          aria-label={t("Remove {{name}}", { name: p.productName })}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Form.Item>
          )}

          {/* সিলেক্ট করলে অটো বসবে, না করলে হাতে লেখা যাবে */}
          <Form.Item
            name="productName"
            label={t("Product name (optional)")}
            extra={
              hasSelection
                ? t("Filled from selected products — you can edit it")
                : undefined
            }>
            <Input placeholder={t("e.g. Laptop, Tablet, Keyboard")} />
          </Form.Item>

          {/* ---------- Date + Status ---------- */}
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="date"
                label={t("Date")}
                rules={[{ required: true, message: t("Date is required") }]}>
                <DatePicker
                  inputReadOnly // ফোনে কিবোর্ড না উঠে শুধু ক্যালেন্ডার খুলবে
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="status"
                label={t("Status")}
                rules={[{ required: true, message: t("Status is required") }]}>
                <Select<InvoiceStatus>
                  onChange={handleStatusChange}
                  options={[
                    { value: "PAID", label: t("Paid") },
                    { value: "UNPAID", label: t("Unpaid") },
                    { value: "REMAINING", label: t("Remaining") },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          {/* ---------- Quantity + Amount ---------- */}
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="quentity"
                label={t("Quantity")}
                extra={hasSelection ? t("Total of selected products") : undefined}
                rules={[{ required: true, message: t("Quantity is required") }]}>
                {/* প্রোডাক্ট সিলেক্ট থাকলে যোগফল অটো, না থাকলে হাতে দিবে */}
                <InputNumber
                  min={1}
                  inputMode="numeric"
                  disabled={hasSelection}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>

            {/* UNPAID হলে লুকানো */}
            {showAmount && (
              <Col xs={24} sm={12}>
                <Form.Item
                  name="amount"
                  label={
                    status === "REMAINING" ? t("Paid amount / Total") : t("Amount")
                  }
                  extra={
                    hasSelection
                      ? t("Auto-calculated — you can change it")
                      : undefined
                  }
                  rules={[{ required: true, message: t("Amount is required") }]}>
                  <InputNumber
                    min={0}
                    inputMode="decimal"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </Col>
            )}
          </Row>

          {/* ---------- Remaining balance — PAID হলে লুকানো ---------- */}
          {showRemaining && (
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="remainingBalnace"
                  label={t("Remaining balance")}
                  extra={
                    status === "REMAINING"
                      ? t("Amount remaining")
                      : t("Total amount still due")
                  }
                  rules={[
                    {
                      required: true,
                      message: t("Remaining balance is required"),
                    },
                    { type: "integer", message: t("Enter a whole number") },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        const amount = getFieldValue("amount");
                        if (
                          getFieldValue("status") === "REMAINING" &&
                          value != null &&
                          amount != null &&
                          value > amount
                        ) {
                          return Promise.reject(
                            new Error(t("Remaining can't be more than amount")),
                          );
                        }
                        return Promise.resolve();
                      },
                    }),
                  ]}>
                  <InputNumber
                    min={0}
                    precision={0}
                    step={1}
                    inputMode="numeric"
                    placeholder="0"
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </Col>
            </Row>
          )}
        </Form>
      </Modal>
    </>
  );
};

export default AddInvoice;
