import { useEffect, useState } from "react";
import type { UIEvent } from "react";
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
  Alert,
  Spin,
  message,
  theme,
} from "antd";
import { CloseOutlined } from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { useGetProductQuery } from "../../../redux/features/productApi";
import {
  useGetSpecificInvoicesQuery,
  useUpdateInvoicesMutation,
} from "../../../redux/features/invoicesApi";

// ---------- Types ----------
type InvoiceStatus = "PAID" | "UNPAID" | "REMAINING";

interface InvoiceItemApi {
  productId: string;
  productQuantity?: number;
  productQuentity?: number;
  amount?: number; // প্রতি ইউনিটের price
}

interface SpecificInvoice {
  id: string;
  customerName?: string | null;
  productName?: string | null;
  amount?: number | null;
  quentity?: number | null;
  remainingBalnace?: number | null; // backend-এর spelling অনুযায়ী
  date?: string | null;
  phone?: string | null;
  status?: InvoiceStatus | null;
  invoiceItems?: InvoiceItemApi[] | null;
  createdAt?: string;
  updatedAt?: string;
}

interface SpecificInvoiceResponse {
  success: boolean;
  message: string;
  data?: SpecificInvoice;
}

interface Product {
  id: string;
  productName: string;
  quantity: number; // stock
  price: number;
}

interface ProductMeta {
  page: number;
  limit: number;
  total: number;
  totalPage: number;
}

interface ProductsResponse {
  data?: { meta: ProductMeta; data: Product[] };
}

interface ProductQueryParams {
  page: number;
  limit: number;
  searchTerm?: string;
}

// ফর্মে সিলেক্ট করা প্রোডাক্ট
interface SelectedItem {
  id: string;
  quantity: number;
  price: number; // এডিট করা যাবে (প্রতি ইউনিট)
  isNew: boolean; // এডিটের সময় নতুন যোগ করা
  name?: string; // নতুন যোগ করা প্রোডাক্টের নিজের নাম
  stock?: number;
  fallbackName?: string; // আগের productName থেকে পাওয়া নাম
}

interface EditFormValues {
  customerName?: string;
  phone?: string;
  productName?: string;
  status?: InvoiceStatus;
  quentity?: number;
  amount?: number;
  remainingBalnace?: number | null;
  date?: Dayjs;
}

// PATCH /update-invoices/:id — সবগুলো optional
interface UpdatePayload {
  customerName?: string;
  phone?: string;
  productName?: string;
  productListId?: {
    productId: string;
    productQuentity: number;
    amount: number; // এডিট করা price
  }[];
  status?: InvoiceStatus;
  quentity?: number;
  amount?: number; // UNPAID হলে যাবে না
  remainingBalnace?: number; // PAID হলে ০ যাবে
  date?: string;
}

interface EditInvoiceProps {
  open: boolean;
  invoiceId?: string | null; // InvoicePage থেকে শুধু id আসবে
  onClose: () => void;
}

const PAGE_LIMIT = 10;

const round2 = (n: number): number => Math.round(n * 100) / 100;

const splitNames = (value?: string | null): string[] =>
  (value ?? "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);

// ইনভয়েস থেকে ফর্মের মান বানানো — initialValues ও setFieldsValue দুই জায়গায় একই
const buildFormValues = (invoice: SpecificInvoice): EditFormValues => ({
  customerName: invoice.customerName ?? undefined,
  phone: invoice.phone ?? undefined,
  productName: invoice.productName ?? undefined,
  status: invoice.status ?? "PAID",
  quentity: invoice.quentity ?? undefined,
  amount: invoice.amount ?? undefined,
  remainingBalnace: invoice.remainingBalnace ?? undefined,
  date: invoice.date ? dayjs(invoice.date) : undefined,
});

const EditInvoice = ({ open, invoiceId, onClose }: EditInvoiceProps) => {
  const [form] = Form.useForm<EditFormValues>();
  const { token } = theme.useToken();

  // ---------- id দিয়ে নির্দিষ্ট ইনভয়েস আনা ----------
  // currentData: আইডি বদলালে আগের ইনভয়েসের ডেটা দেখাবে না (undefined হয়ে যাবে)
  const {
    currentData: invoiceRes,
    isFetching: isLoadingInvoice,
    error: invoiceError,
  } = useGetSpecificInvoicesQuery(invoiceId as string, {
    skip: !open || !invoiceId,
    refetchOnMountOrArgChange: true, // সবসময় ফ্রেশ ডেটা
  });

  const invoice: SpecificInvoice | undefined = (
    invoiceRes as SpecificInvoiceResponse | undefined
  )?.data;

  const [updateInvoice, { isLoading: isUpdating }] =
    useUpdateInvoicesMutation();

  // ইনভয়েসে প্রোডাক্ট লিস্ট থাকলে তবেই প্রোডাক্ট এডিটিং দেখাবে
  const invoiceItems = invoice?.invoiceItems ?? [];
  const hadItems = invoiceItems.length > 0;

  // ---------- status অনুযায়ী ফিল্ড দেখানো ----------
  const [statusOverride, setStatusOverride] = useState<InvoiceStatus | null>(
    null,
  );
  const status: InvoiceStatus = statusOverride ?? invoice?.status ?? "PAID";
  const showAmount = status !== "UNPAID"; // PAID, REMAINING
  const showRemaining = status !== "PAID"; // UNPAID, REMAINING

  // ---------- প্রোডাক্ট ড্রপডাউন states ----------
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [products, setProducts] = useState<Product[]>([]);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);

  const hasSelection = selectedItems.length > 0;

  // ইনভয়েস লোড হলে ফর্মের মান ও selectedItems সেই ইনভয়েস অনুযায়ী বসানো
  useEffect(() => {
    if (!open || !invoice) return;
    const items = invoice.invoiceItems ?? [];
    const names = splitNames(invoice.productName);

    setStatusOverride(null);

    // ফর্মের স্টোরে আগের ইনভয়েসের মান থেকে গেলে সেটা মুছে বর্তমান ইনভয়েসের মান বসানো
    form.resetFields();
    form.setFieldsValue(buildFormValues(invoice));

    setSelectedItems(
      items.map((it, i) => ({
        id: it.productId,
        quantity: it.productQuantity ?? it.productQuentity ?? 1,
        price: it.amount ?? 0, // invoiceItems.amount = প্রতি ইউনিট price
        isNew: false,
        // নাম ও লিস্টের সংখ্যা মিললে ক্রম ধরে নাম
        fallbackName: names.length === items.length ? names[i] : undefined,
      })),
    );
  }, [open, invoice, form]);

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

  const {
    currentData: pagedRes,
    isFetching: isFetchingProducts,
    error: productsError,
  } = useGetProductQuery(queryParams, { skip: !open || !hadItems });

  // আগে থেকে থাকা প্রোডাক্টের নাম/স্টক বের করতে সব প্রোডাক্টের একটা লিস্ট
  const { currentData: lookupRes } = useGetProductQuery(
    { page: 1, limit: 1000 },
    { skip: !open || !hadItems },
  );

  const lookup = new Map<string, Product>();
  (lookupRes as ProductsResponse | undefined)?.data?.data?.forEach((p) =>
    lookup.set(p.id, p),
  );

  useEffect(() => {
    const res = pagedRes as ProductsResponse | undefined;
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
  }, [pagedRes]);

  // নাম / স্টক — নতুন যোগ করাটার নিজের তথ্য, নইলে lookup থেকে
  const resolveItem = (item: SelectedItem) => {
    const info = lookup.get(item.id);
    return {
      name: item.name ?? info?.productName ?? item.fallbackName,
      stock: item.stock ?? info?.quantity,
    };
  };

  // ড্রপডাউনের নিচে স্ক্রল করলে পরের ১০টা লোড হবে
  const handlePopupScroll = (e: UIEvent<HTMLDivElement>): void => {
    const el = e.currentTarget;
    const reachedBottom =
      el.scrollTop + el.offsetHeight >= el.scrollHeight - 10;
    if (reachedBottom && hasMore && !isFetchingProducts) {
      setPage((p) => p + 1);
    }
  };

  /**
   * প্রোডাক্ট লিস্ট বদলালে ফর্ম অটো আপডেট:
   * - quentity     → সব quantity-র যোগফল
   * - amount       → price × quantity-র যোগফল (পরে হাতে বদলানো যাবে)
   * - productName  → নামগুলো কমা দিয়ে (শুধু add/remove করলে, সব নাম জানা থাকলে)
   * - remainingBalnace → অটো হয় না, ইউজার নিজে দিবে
   * সব প্রোডাক্ট সরিয়ে ফেললে বাকি ফিল্ডে হাত দেওয়া হয় না — হাতে এডিট করা যাবে
   */
  const applySelection = (
    next: SelectedItem[],
    options: { updateName: boolean },
  ): void => {
    setSelectedItems(next);
    if (next.length === 0) return;

    const resolved = next.map(resolveItem);
    const patch: Partial<EditFormValues> = {
      quentity: next.reduce((sum, p) => sum + p.quantity, 0),
      amount: round2(next.reduce((sum, p) => sum + p.price * p.quantity, 0)),
    };

    if (options.updateName && resolved.every((r) => r.name)) {
      patch.productName = resolved.map((r) => r.name).join(", ");
    }

    form.setFieldsValue(patch);
  };

  const handleSelectProduct = (id: string | null): void => {
    if (!id) return;
    const product = products.find((p) => p.id === id);
    if (!product || selectedItems.some((p) => p.id === id)) return;

    applySelection(
      [
        ...selectedItems,
        {
          id: product.id,
          quantity: 1,
          price: product.price,
          isNew: true,
          name: product.productName,
          stock: product.quantity,
        },
      ],
      { updateName: true },
    );
    setSearchInput("");
  };

  const handleQuantityChange = (id: string, value: number | null): void => {
    applySelection(
      selectedItems.map((p) =>
        p.id === id ? { ...p, quantity: value ?? 1 } : p,
      ),
      { updateName: false },
    );
  };

  // প্রোডাক্টের price এডিট করলে amount আবার অটো হিসাব হবে
  const handlePriceChange = (id: string, value: number | null): void => {
    applySelection(
      selectedItems.map((p) =>
        p.id === id ? { ...p, price: value ?? 0 } : p,
      ),
      { updateName: false },
    );
  };

  const handleRemoveProduct = (id: string): void => {
    applySelection(
      selectedItems.filter((p) => p.id !== id),
      { updateName: true },
    );
  };

  // PAID করলে আগের দেওয়া remaining মুছে যাবে
  const handleStatusChange = (value: InvoiceStatus): void => {
    setStatusOverride(value);
    if (value === "PAID") {
      form.setFieldsValue({ remainingBalnace: undefined });
    }
  };

  const handleClose = (): void => {
    // ফর্ম স্টোর পুরোপুরি ফাঁকা করা, যাতে পরের ইনভয়েসে আগের মান না থাকে
    form.resetFields();
    setSelectedItems([]);
    setStatusOverride(null);
    setSearchInput("");
    setSearchTerm("");
    setPage(1);
    setProducts([]);
    setHasMore(false);
    onClose();
  };

  const handleSubmit = async (): Promise<void> => {
    if (!invoice) return;

    try {
      const values = await form.validateFields();

      // PATCH — যেসব ফিল্ডে মান আছে শুধু সেগুলোই যাবে
      const payload: UpdatePayload = {
        status,
      };

      const customerName = values.customerName?.trim();
      const phone = values.phone?.trim();
      const productName = values.productName?.trim();

      if (customerName) payload.customerName = customerName;
      if (phone) payload.phone = phone;
      if (productName) payload.productName = productName;
      if (values.quentity != null) payload.quentity = values.quentity;
      if (values.date) payload.date = values.date.toISOString();

      // UNPAID এ amount পাঠানো হবে না
      if (status !== "UNPAID" && values.amount != null) {
        payload.amount = values.amount;
      }

      // PAID হলে remaining ০ (আগের বাকি মুছে যাবে), নইলে ইউজারের দেওয়া মান
      if (status === "PAID") {
        payload.remainingBalnace = 0;
      } else if (values.remainingBalnace != null) {
        payload.remainingBalnace = values.remainingBalnace;
      }

      // প্রোডাক্ট-ওয়ালা ইনভয়েসে সবসময় বর্তমান লিস্ট যাবে (সব সরালে ফাঁকা [])
      if (hadItems || selectedItems.length > 0) {
        payload.productListId = selectedItems.map((p) => ({
          productId: p.id,
          productQuentity: p.quantity, // PATCH-এ spelling: productQuentity
          amount: p.price, // এডিট করা প্রতি ইউনিট price
        }));
      }

      await updateInvoice({ id: invoice.id, data: payload }).unwrap();
      message.success("Invoice updated");
      handleClose();
    } catch (err) {
      // form validation error হলে antd নিজেই ফিল্ডে এরর দেখাবে
      if ((err as { errorFields?: unknown })?.errorFields) return;
      const apiError = err as { data?: { message?: string } };
      message.error(apiError?.data?.message || "Failed to update invoice");
    }
  };

  // ---------- Modal-এর ভেতরের কনটেন্ট ----------
  const renderBody = () => {
    if (!invoiceId) {
      return <Alert type="error" showIcon message="No invoice selected" />;
    }

    if (invoiceError) {
      const apiError = invoiceError as { data?: { message?: string } };
      return (
        <Alert
          type="error"
          showIcon
          message={apiError?.data?.message || "Failed to load invoice"}
        />
      );
    }

    if (isLoadingInvoice || !invoice) {
      return (
        <div style={{ textAlign: "center", padding: "48px 0" }}>
          <Spin size="small" />
        </div>
      );
    }

    return (
      <Form<EditFormValues>
        // ইনভয়েস বদলালে ফর্ম নতুন করে বসবে
        key={`${invoice.id}-${invoice.updatedAt ?? ""}`}
        form={form}
        // মূল ফিক্স: unmount হলে আগের ইনভয়েসের মান ফর্ম স্টোরে জমা থাকবে না
        preserve={false}
        layout="vertical"
        size="middle"
        initialValues={buildFormValues(invoice)}>
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item name="customerName" label="Customer name (optional)">
              <Input placeholder="John Doe" />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="phone"
              label="Phone (optional)"
             >
              <Input inputMode="tel" placeholder="+8801700000000" />
            </Form.Item>
          </Col>
        </Row>

        {/* ---------- প্রোডাক্ট এডিটিং (শুধু প্রোডাক্ট-ওয়ালা ইনভয়েসে) ---------- */}
        {hadItems && (
          <Form.Item label="Products">
            <Select<string | null>
              showSearch
              value={null}
              placeholder="Search and add product"
              filterOption={false}
              onSearch={setSearchInput}
              onSelect={handleSelectProduct}
              onPopupScroll={handlePopupScroll}
              loading={isFetchingProducts}
              listHeight={300}
              getPopupContainer={(trigger) =>
                trigger.parentElement ?? document.body
              }
              notFoundContent={
                productsError
                  ? "Failed to load products"
                  : isFetchingProducts
                    ? "Loading..."
                    : "No product found"
              }
              options={products.map((p) => ({
                value: p.id,
                label: p.productName,
                product: p,
                disabled:
                  p.quantity <= 0 ||
                  selectedItems.some((s) => s.id === p.id),
              }))}
              optionRender={(option) => {
                const p = option.data.product as Product;
                const added = selectedItems.some((s) => s.id === p.id);
                return (
                  <div style={{ whiteSpace: "normal", padding: "2px 0" }}>
                    <b>{p.productName}</b>
                    <span style={{ color: token.colorTextSecondary }}>
                      {" → "}Price: {p.price}
                      {" → "}Available: {p.quantity}
                      {added ? " (added)" : ""}
                      {p.quantity <= 0 ? " (out of stock)" : ""}
                    </span>
                  </div>
                );
              }}
              style={{ width: "100%" }}
            />

            {/* ---------- ইনভয়েসের প্রোডাক্ট: price ও quantity এডিটযোগ্য ---------- */}
            {hasSelection && (
              <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                {selectedItems.map((item) => {
                  const r = resolveItem(item);
                  return (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 8,
                        padding: "10px 12px",
                        border: `1px solid ${token.colorBorderSecondary}`,
                        borderRadius: token.borderRadius,
                      }}>
                      <div style={{ minWidth: 140, flex: "1 1 160px" }}>
                        <div
                          style={{ fontWeight: 500, wordBreak: "break-word" }}>
                          {r.name ?? `Product …${item.id.slice(-4)}`}
                        </div>
                        {r.stock !== undefined && (
                          <div
                            style={{
                              color: token.colorTextSecondary,
                              fontSize: 12,
                            }}>
                            In stock: {r.stock}
                          </div>
                        )}
                      </div>

                      <InputNumber
                        min={0}
                        value={item.price}
                        onChange={(v) => handlePriceChange(item.id, v)}
                        addonBefore="Price"
                        style={{ width: 160 }}
                      />

                      <InputNumber
                        min={1}
                        // নতুন যোগ করা প্রোডাক্টের সর্বোচ্চ = স্টক
                        max={item.isNew ? item.stock : undefined}
                        value={item.quantity}
                        onChange={(v) => handleQuantityChange(item.id, v)}
                        addonBefore="Qty"
                        style={{ width: 130 }}
                      />

                      <Button
                        type="text"
                        danger
                        icon={<CloseOutlined />}
                        onClick={() => handleRemoveProduct(item.id)}
                        aria-label={`Remove ${r.name ?? "product"}`}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {!hasSelection && (
              <div style={{ marginTop: 8, color: token.colorTextSecondary }}>
                No products — all removed. Search above to add again.
              </div>
            )}
          </Form.Item>
        )}

        <Form.Item
          name="productName"
          label="Product name (optional)"
          extra={
            hasSelection
              ? "Updates automatically when you add or remove products — you can edit it"
              : undefined
          }>
          <Input placeholder="e.g. Laptop, Tablet, Keyboard" />
        </Form.Item>

        {/* ---------- Date + Status ---------- */}
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="date"
              label="Date"
              rules={[{ required: true, message: "Date is required" }]}>
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="status"
              label="Status"
              rules={[{ required: true, message: "Status is required" }]}>
              <Select<InvoiceStatus>
                placeholder="Select status"
                onChange={handleStatusChange}
                options={[
                  { value: "PAID", label: "Paid" },
                  { value: "UNPAID", label: "Unpaid" },
                  { value: "REMAINING", label: "Remaining" },
                ]}
              />
            </Form.Item>
          </Col>
        </Row>

        {/* ---------- Quantity + Amount (UNPAID এ Amount লুকানো) ---------- */}
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="quentity"
              label="Quantity"
              extra={hasSelection ? "Total of selected products" : undefined}
              rules={[{ required: true, message: "Quantity is required" }]}>
              <InputNumber
                min={1}
                disabled={hasSelection}
                style={{ width: "100%" }}
              />
            </Form.Item>
          </Col>

          {showAmount && (
            <Col xs={24} sm={12}>
              <Form.Item
                name="amount"
                label="Amount"
                extra={
                  hasSelection
                    ? "Recalculated when products change — you can edit it"
                    : undefined
                }
                rules={[{ required: true, message: "Amount is required" }]}>
                <InputNumber min={0} style={{ width: "100%" }} />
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
                label="Remaining balance"
                extra={
                  status === "REMAINING"
                    ? "যতটা টাকা বাকি থাকবে"
                    : "মোট যতটা টাকা বাকি"
                }
                rules={[
                  {
                    required: true,
                    message: "Remaining balance is required",
                  },
                  { type: "integer", message: "Enter a whole number" },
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
                          new Error("Remaining can't be more than amount"),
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
                  placeholder="0"
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>
          </Row>
        )}
      </Form>
    );
  };

  return (
    <Modal
      title="Edit invoice"
      open={open}
      onOk={handleSubmit}
      onCancel={handleClose}
      okText="Update invoice"
      cancelText="Cancel"
      okButtonProps={{ disabled: !invoice || isLoadingInvoice }}
      confirmLoading={isUpdating}
      destroyOnClose
      maskClosable={false}
      centered
      width={760}
      styles={{
        body: {
          maxHeight: "calc(100dvh - 190px)",
          overflowY: "auto",
          overflowX: "hidden",
          paddingTop: 8,
          paddingRight: 4,
        },
      }}>
      {renderBody()}
    </Modal>
  );
};

export default EditInvoice;