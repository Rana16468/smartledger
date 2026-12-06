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
  const [form] = Form.useForm<FormValues>();
  const navigate = useNavigate();
  const [recordedTransaction, { isLoading }] = useRecordedTransactionMutation();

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
      message.success("Payment recorded successfully");
      form.resetFields();
      onClose();
      navigate("/m/expenses");
    } catch (err: any) {
      message.error(err?.data?.message || "Failed to record payment");
    }
  };

  return (
    <Modal
      title={supplierName ? `Payment — ${supplierName}` : "Payment"}
      open={open}
      onCancel={handleCancel}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={handleCancel}>
          Cancel
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={isLoading}
          onClick={() => form.submit()}>
          Submit payment
        </Button>,
      ]}>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ date: dayjs(), type: "PAYMENT" }}>
     

        <div className="grid grid-cols-2 gap-4">
          <Form.Item
            label="Date"
            name="date"
            rules={[{ required: true, message: "Date is required" }]}>
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item
            label="Type"
            name="type"
            rules={[{ required: true, message: "Type is required" }]}>
            <Select options={TYPE_OPTIONS} />
          </Form.Item>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item
            label="Amount"
            name="amount"
            rules={[{ required: true, message: "Amount is required" }]}>
            <InputNumber min={0.01} precision={2} style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item
            label="Payment method"
            name="paymentMethod"
            rules={[{ required: true, message: "Payment method is required" }]}>
            <Select placeholder="Select method" options={METHOD_OPTIONS} />
          </Form.Item>
        </div>

        <Form.Item label="Note (optional)" name="note">
          <Input.TextArea rows={3} placeholder="Write a note..." />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default PaymentModal;