import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  message,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import { useNavigate } from "react-router-dom";
import { useRecordedTransactionMutation } from "../../../redux/features/transactionApi";
import { useTranslation } from "react-i18next";

interface Props {
  open: boolean;
  supplierId: string | null;
  supplierName?: string;
  onClose: () => void;
}

interface FormValues {
  date: Dayjs;
  type: "PURCHASE" | "PAYMENT" | "RETURN";
  amount: number;
  paymentMethod: "CASH" | "BKASH" | "NAGAD" | "BANK" | "CHEQUE";
  note?: string;
}

const TYPE_OPTIONS = [
  { value: "PURCHASE", label: "Purchase" },
  { value: "PAYMENT", label: "Payment" },
  { value: "RETURN", label: "Return" },
];

const METHOD_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "BKASH", label: "bKash" },
  { value: "NAGAD", label: "Nagad" },
  { value: "BANK", label: "Bank" },
  { value: "CHEQUE", label: "Cheque" },
];

const PaymentModal = ({ open, supplierId, supplierName, onClose }: Props) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<FormValues>();
  const navigate = useNavigate();
  const [recordedTransaction, { isLoading }] = useRecordedTransactionMutation();
  const typeOptions = TYPE_OPTIONS.map((option) => ({
    ...option,
    label: t(option.label),
  }));
  const methodOptions = METHOD_OPTIONS.map((option) => ({
    ...option,
    label: t(option.label),
  }));

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: FormValues) => {
    if (!supplierId) return;

    const note = values.note?.trim();

    const payload = {
      supplierId,
      date: `${values.date.format("YYYY-MM-DD")}T00:00:00.000Z`,
      type: values.type,
      amount: values.amount,
      paymentMethod: values.paymentMethod,
      // note is optional: send only when filled
      ...(note ? { note } : {}),
    };

    try {
      await recordedTransaction(payload).unwrap();
      message.success(t("Payment recorded successfully"));
      form.resetFields();
      onClose();
      navigate("/m/expenses");
    } catch (err: any) {
      message.error(err?.data?.message || t("Failed to record payment"));
    }
  };

  return (
    <Modal
      title={supplierName ? `${t("Payment")} — ${supplierName}` : t("Payment")}
      open={open}
      onCancel={handleCancel}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={handleCancel}>
          {t("Cancel")}
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={isLoading}
          onClick={() => form.submit()}>
          {t("Submit payment")}
        </Button>,
      ]}>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ date: dayjs(), type: "PAYMENT" }}>
     

        <div className="grid grid-cols-2 gap-4">
          <Form.Item
            label={t("Date")}
            name="date"
            rules={[{ required: true, message: t("Date is required") }]}>
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item
            label={t("Type")}
            name="type"
            rules={[{ required: true, message: t("Type is required") }]}>
            <Select options={typeOptions} />
          </Form.Item>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item
            label={t("Amount")}
            name="amount"
            rules={[{ required: true, message: t("Amount is required") }]}>
            <InputNumber min={0.01} precision={2} style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item
            label={t("Payment method")}
            name="paymentMethod"
            rules={[{ required: true, message: t("Payment method is required") }]}>
            <Select placeholder={t("Select method")} options={methodOptions} />
          </Form.Item>
        </div>

        <Form.Item label={t("Note (optional)")} name="note">
          <Input.TextArea rows={3} placeholder={t("Write a note...")} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default PaymentModal;