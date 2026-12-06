import { useRef } from "react";
import type { RefObject } from "react";
import { Alert, Button, Modal, Spin } from "antd";
import { PrinterOutlined } from "@ant-design/icons";
import dayjs from "dayjs";

import { useGetSpecificInvoicesQuery } from "../../../redux/features/invoicesApi";
import { useGetBusinessProfileQuery } from "../../../redux/features/authApi";

const SHOP_FALLBACK = {
  name: "Your Shop Name",
  address: "Shop address, City",
  phone: "+88XXXXXXXXXXX",
};

interface IShopInfo {
  name: string;
  address: string;
  phone: string;
}

interface BusinessProfileResponse {
  data?: {
    businessName?: string | null;
    user?: { phone?: string | null; city?: string | null } | null;
  };
}

// Use the fallback when the value is empty or null
const pick = (value: string | null | undefined, fallback: string): string =>
  value?.trim() ? value.trim() : fallback;

const resolveShop = (res?: BusinessProfileResponse): IShopInfo => ({
  name: pick(res?.data?.businessName, SHOP_FALLBACK.name),
  address: pick(res?.data?.user?.city, SHOP_FALLBACK.address),
  phone: pick(res?.data?.user?.phone, SHOP_FALLBACK.phone),
});

/* ---------------- Types ---------------- */

interface InvoiceProductItem {
  productId?: string;
  productQuantity?: number;
  productQuentity?: number; // old API spelling
  amount?: number; // price of ONE unit
}

export interface PrintableInvoice {
  id: string;
  customerName?: string | null;
  productName?: string | null; // "Phone, Laptop"
  phone?: string | null;
  amount: number;
  quentity: number;
  date: string;
  status: "PAID" | "UNPAID" | "REMAINING";
  remainingBalnace?: number | null;
  productList?: InvoiceProductItem[] | null;
  invoiceItems?: InvoiceProductItem[] | null;
}

interface PrintInvoiceProps {
  open: boolean;
  invoiceId?: string | null;
  onClose: () => void;
}

interface ItemRow {
  names: string[];
  qty: number;
  amount: number; // line total = unit price x quantity
}

interface SpecificInvoiceResponse {
  data?: PrintableInvoice;
}

/* ---------------- Helpers ---------------- */

const round2 = (n: number): number => Math.round(n * 100) / 100;
const fmt = (n: number): string =>
  n.toLocaleString(undefined, { maximumFractionDigits: 2 });

// Builds item rows from the invoice API data only
const buildRows = (invoice: PrintableInvoice): ItemRow[] => {
  const names = (invoice.productName ?? "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);
  const rawList = invoice.invoiceItems?.length
    ? invoice.invoiceItems
    : (invoice.productList ?? []);
  const list = rawList.map((it) => {
    const qty = it.productQuantity ?? it.productQuentity ?? 1;
    return {
      qty,
      amount: round2(Number(it.amount ?? 0) * qty), // unit price x quantity
    };
  });

  if (list.length > 0 && names.length === list.length) {
    return list.map((item, i) => ({
      names: [names[i]],
      qty: item.qty,
      amount: item.amount,
    }));
  }
  if (list.length > 0 && names.length === 0) {
    return list.map((item, i) => ({
      names: [`Item ${i + 1}`],
      qty: item.qty,
      amount: item.amount,
    }));
  }
  // Fallback: no item breakdown, show the whole amount on one line
  return [{ names, qty: invoice.quentity, amount: Number(invoice.amount) }];
};

// Same CSS for preview and print
const INVOICE_CSS = `
@page { margin: 10mm 0; }
html, body { margin: 0; padding: 0; }
.invoice-sheet {
  font-family: "Segoe UI", "Noto Sans Bengali", Arial, sans-serif;
  color: #111; background: #fff; width: 100%; max-width: 760px;
  margin: 0 auto; padding: 24px; font-size: 14px; line-height: 1.45;
  box-sizing: border-box; overflow-wrap: anywhere; word-break: break-word;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.invoice-sheet * { box-sizing: border-box; }

.inv-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding-bottom: 14px; border-bottom: 2px solid #111; }
.inv-shop { min-width: 0; flex: 1 1 auto; }
.inv-shop h2 { margin: 0 0 4px; font-size: 22px; line-height: 1.2; }
.inv-shop p { margin: 0; color: #444; font-size: 13px; }
.inv-title { text-align: right; flex: 0 0 auto; }
.inv-title h1 { margin: 0; font-size: 24px; letter-spacing: 2px; line-height: 1.2; }
.inv-title p { margin: 2px 0 0; color: #444; font-size: 13px; }

.inv-info { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 16px 0; }
.inv-info h4 { margin: 0 0 4px; font-size: 12px; color: #666; font-weight: 600; }
.inv-info .right { text-align: right; }
.inv-status { display: inline-block; margin-top: 4px; padding: 1px 12px; border: 2px solid; border-radius: 4px; font-weight: 700; letter-spacing: 1px; }
.inv-status.paid { color: #1f6f4a; }
.inv-status.unpaid { color: #9b2c2c; }
.inv-status.remaining { color: #92600a; }

.inv-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.inv-table th, .inv-table td { padding: 9px 6px; border-bottom: 1px solid #ddd; text-align: left; vertical-align: top; }
.inv-table th { background: #f3f3f3; font-weight: 600; font-size: 13px; }
.inv-table .idx { width: 34px; }
.inv-table .qty { width: 56px; text-align: right; }
.inv-table .amt { width: 90px; text-align: right; }

.inv-summary { margin: 12px 0 0 auto; width: 100%; max-width: 300px; }
.inv-summary .row { display: flex; justify-content: space-between; gap: 12px; padding: 5px 6px; }
.inv-summary .muted { color: #555; }
.inv-summary .grand { font-size: 17px; font-weight: 700; border-top: 2px solid #111; margin-top: 4px; padding-top: 10px; }

.inv-foot { margin-top: 28px; text-align: center; color: #555; border-top: 1px dashed #bbb; padding-top: 12px; }

@media (max-width: 110mm) {
  .invoice-sheet { padding: 10px; font-size: 12px; }
  .inv-shop h2 { font-size: 18px; }
  .inv-title h1 { font-size: 18px; letter-spacing: 1px; }
  .inv-head { flex-direction: column; }
  .inv-title { text-align: left; }
  .inv-info { grid-template-columns: 1fr; gap: 10px; }
  .inv-info .right { text-align: left; }
  .inv-summary { max-width: none; }
  .inv-summary .grand { font-size: 15px; }
  .inv-table .qty { width: 44px; }
  .inv-table .amt { width: 70px; }
  .inv-table th, .inv-table td { padding: 6px 4px; }
}

@media print {
  .invoice-sheet { padding: 0 14mm; max-width: none; }
  .inv-table tr, .inv-summary { page-break-inside: avoid; }
}
@media print and (max-width: 110mm) {
  .invoice-sheet { padding: 0 4mm; }
}
`;

// Puts the invoice in a hidden iframe and prints only that
const printHtml = (sheetHtml: string, title: string): void => {
  const iframe = document.createElement("iframe");
  iframe.style.cssText =
    "position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;";
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>` +
      `<style>${INVOICE_CSS}</style></head><body>${sheetHtml}</body></html>`,
  );
  doc.close();

  const cleanup = (): void => iframe.remove();
  win.onafterprint = cleanup;
  setTimeout(cleanup, 60_000);

  setTimeout(() => {
    win.focus();
    win.print();
  }, 300);
};

/* ---------------- Invoice sheet (rendered after data arrives) ---------------- */

interface SheetProps {
  invoice: PrintableInvoice;
  invoiceNo: string;
  shop: IShopInfo;
  sheetRef: RefObject<HTMLDivElement>;
}

const InvoiceSheet = ({ invoice, invoiceNo, shop, sheetRef }: SheetProps) => {
  const dateText = dayjs(invoice.date).format("DD MMM YYYY");
  const customer = invoice.customerName?.trim() || "Walk-in customer";
  const phone = invoice.phone?.trim();
  const rows = buildRows(invoice);

  const totalQty = rows.reduce((sum, r) => sum + r.qty, 0);
  const total = fmt(Number(invoice.amount));
  const due = Number(invoice.remainingBalnace ?? 0);

  return (
    <div className="invoice-sheet" ref={sheetRef}>
      <div className="inv-head">
        <div className="inv-shop">
          <h2>{shop.name}</h2>
          <p>{shop.address}</p>
          <p>{shop.phone}</p>
        </div>
        <div className="inv-title">
          <h1>INVOICE</h1>
          <p>{invoiceNo}</p>
        </div>
      </div>

      <div className="inv-info">
        <div>
          <h4>Billed to</h4>
          <div>
            <b>{customer}</b>
          </div>
          {phone && <div>{phone}</div>}
        </div>
        <div className="right">
          <h4>Date</h4>
          <div>{dateText}</div>
          <span className={`inv-status ${invoice.status.toLowerCase()}`}>
            {invoice.status}
          </span>
        </div>
      </div>

      <table className="inv-table">
        <thead>
          <tr>
            <th className="idx">#</th>
            <th>Item</th>
            <th className="qty">Qty</th>
            <th className="amt">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              <td className="idx">{i + 1}</td>
              <td>
                {row.names.length > 0
                  ? row.names.map((name, j) => <div key={j}>{name}</div>)
                  : "—"}
              </td>
              <td className="qty">{row.qty}</td>
              <td className="amt">৳ {fmt(row.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="inv-summary">
        <div className="row">
          <span>Total quantity</span>
          <span>{totalQty}</span>
        </div>
        <div className="row grand">
          <span>Total amount</span>
          <span>৳ {total}</span>
        </div>
        {invoice.status === "REMAINING" && due > 0 && (
          <div className="row muted">
            <span>Balance due</span>
            <span>৳ {fmt(due)}</span>
          </div>
        )}
      </div>

      <div className="inv-foot">Thank you for your purchase!</div>
    </div>
  );
};

/* ---------------- Modal (fetches data by id) ---------------- */

const PrintInvoice = ({ open, invoiceId, onClose }: PrintInvoiceProps) => {
  const sheetRef = useRef<HTMLDivElement>(null);

  // All hooks first, before any early return
  const { data: businessProfile, isFetching: profileLoading } =
    useGetBusinessProfileQuery(undefined, {
      skip: !open,
      refetchOnMountOrArgChange: true,
    });

  const {
    currentData: invoiceRes,
    isFetching,
    error,
    refetch,
  } = useGetSpecificInvoicesQuery(invoiceId ?? "", {
    skip: !open || !invoiceId,
    refetchOnMountOrArgChange: true,
  });

  const invoice =
    (invoiceRes as SpecificInvoiceResponse | undefined)?.data ?? null;

  // If the profile fails, the fallback shop data is used
  const shop = resolveShop(
    businessProfile as BusinessProfileResponse | undefined,
  );

  // Wait for both invoice and profile so the fallback name doesn't flash
  const loading =
    (isFetching && !invoice) || (profileLoading && !businessProfile);
  const invoiceNo = invoiceId ? `INV-${invoiceId.slice(-6).toUpperCase()}` : "";

  const errorMessage =
    (error as { data?: { message?: string } } | undefined)?.data?.message ??
    "Could not load this invoice. Please try again.";

  const handlePrint = (): void => {
    const html = sheetRef.current?.outerHTML;
    if (html) printHtml(html, invoiceNo);
  };

  return (
    <Modal
      title={invoiceNo ? `Invoice ${invoiceNo}` : "Invoice"}
      open={open}
      onCancel={onClose}
      centered
      width={820}
      destroyOnClose
      styles={{
        body: {
          maxHeight: "calc(100dvh - 190px)",
          overflowY: "auto",
          overflowX: "hidden",
        },
      }}
      footer={[
        <Button key="close" onClick={onClose}>
          Close
        </Button>,
        <Button
          key="print"
          type="primary"
          icon={<PrinterOutlined />}
          disabled={!invoice || loading}
          onClick={handlePrint}>
          Print invoice
        </Button>,
      ]}>
      <style>{INVOICE_CSS}</style>

      {loading ? (
        <div style={{ display: "grid", placeItems: "center", minHeight: 240 }}>
          <Spin size="large" />
        </div>
      ) : error ? (
        <Alert
          type="error"
          showIcon
          message="Failed to load invoice"
          description={errorMessage}
          action={
            <Button size="small" onClick={() => refetch()}>
              Retry
            </Button>
          }
        />
      ) : invoice ? (
        <InvoiceSheet
          invoice={invoice}
          invoiceNo={invoiceNo}
          shop={shop}
          sheetRef={sheetRef}
        />
      ) : null}
    </Modal>
  );
};

export default PrintInvoice;