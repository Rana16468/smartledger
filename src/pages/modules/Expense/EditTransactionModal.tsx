import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  message,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import {
  useGetSpecificTransactionQuery,
  useUpdateTransactionMutation,
} from "../../../redux/features/transactionApi";

type TrxType = "PURCHASE" | "PAYMENT" | "RETURN";

interface IFormValues {
  date: Dayjs;
  type: TrxType;
  amount: number;
  paymentMethod: string;
  note?: string;
}

interface Props {
  open: boolean;
  transactionId: string | null;
  onClose: () => void;
}

// ⚠️ তোমার Prisma enum এ যে method গুলো আছে সেগুলো এখানে রেখো
const METHOD_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "BKASH", label: "bKash" },
  { value: "NAGAD", label: "Nagad" },
  { value: "BANK", label: "Bank" },
];

/** RTK Query error থেকে পড়ার মতো মেসেজ বের করে */
export const getErrorMessage = (err: any, fallback: string): string =>
  err?.data?.message ||
  err?.data?.errorMessages?.[0]?.message ||
  err?.error ||
  err?.message ||
  fallback;

const EditTransactionModal = ({ open, transactionId, onClose }: Props) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<IFormValues>();
  const typeOptions = [
    { value: "PURCHASE", label: t("Purchase") },
    { value: "PAYMENT", label: t("Payment") },
    { value: "RETURN", label: t("Return") },
  ];
  const methodOptions = METHOD_OPTIONS.map((option) => ({
    ...option,
    label: t(option.label),
  }));

  // মডাল খোলার পরই ডাটা আনবে (id না থাকলে skip)
  const {
    data,
    isLoading,
    isFetching,
    error: loadError,
    refetch,
  } = useGetSpecificTransactionQuery(transactionId as string, {
    skip: !open || !transactionId,
    refetchOnMountOrArgChange: true,
  });
  const [updateTransaction, { isLoading: isUpdating }] =
    useUpdateTransactionMutation();

  const transaction = data?.data;

  // ডাটা এলে ফর্মে বসাও
  useEffect(() => {
    if (open && transaction) {
      form.setFieldsValue({
        date: dayjs(transaction.date),
        type: transaction.type,
        amount: transaction.amount,
        paymentMethod: transaction.paymentMethod,
        note: transaction.note ?? "",
      });
    }
  }, [open, transaction, form]);

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: IFormValues) => {
    if (!transactionId) return;

    const payload = {
      date: values.date.toISOString(),
      type: values.type,
      amount: Number(values.amount),
      paymentMethod: values.paymentMethod,
      note: values.note?.trim() ?? "",
    };

    try {
      await updateTransaction({ id: transactionId, data: payload }).unwrap();
      message.success(t("Transaction updated"));
      handleClose();
    } catch (err) {
      message.error(
        getErrorMessage(err, t("Could not update the transaction. Try again.")),
      );
    }
  };

  const loading = isLoading || isFetching;

  return (
    <Modal
      title={t("Edit transaction")}
      open={open}
      onCancel={handleClose}
      destroyOnClose
      maskClosable={!isUpdating}
      width={520}
      footer={[
        <Button key="cancel" onClick={handleClose} disabled={isUpdating}>
          {t("Cancel")}
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={isUpdating}
          disabled={loading || !!loadError || !transaction}
          onClick={() => form.submit()}
        >
          {t("Save changes")}
        </Button>,
      ]}
    >
      {loadError ? (
        <Alert
          type="error"
          showIcon
          message={t("Could not load this transaction")}
          description={getErrorMessage(
            loadError,
            t("Check your connection and try again."),
          )}
          action={
            <Button size="small" onClick={() => refetch()}>
              {t("Retry")}
            </Button>
          }
        />
      ) : loading || !transaction ? (
        <Skeleton active paragraph={{ rows: 5 }} />
      ) : (
        <Form<IFormValues>
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          requiredMark={false}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            label={t("Date")}
            name="date"
            rules={[{ required: true, message: t("Select a date") }]}
          >
            <DatePicker
              size="middle"
              showTime
              format="DD MMM YYYY, hh:mm A"
              style={{ width: "100%" }}
            />
          </Form.Item>

          <Form.Item
            label={t("Type")}
            name="type"
            rules={[{ required: true, message: t("Select a type") }]}
          >
            <Select size="middle" options={typeOptions} />
          </Form.Item>

          <Form.Item
            label={t("Amount")}
            name="amount"
            rules={[
              { required: true, message: t("Enter an amount") },
              {
                type: "number",
                min: 0.01,
                message: t("Amount must be greater than 0"),
              },
            ]}
          >
            <InputNumber
              size="middle"
              prefix="৳"
              min={0}
              precision={2}
              style={{ width: "100%" }}
            />
          </Form.Item>

          <Form.Item
            label={t("Payment method")}
            name="paymentMethod"
            rules={[{ required: true, message: t("Select a payment method") }]}
          >
            <Select size="middle" options={methodOptions} />
          </Form.Item>

          <Form.Item label={t("Note")} name="note">
            <Input.TextArea
              size="middle"
              rows={4}
              maxLength={500}
              showCount
              placeholder={t("Add a note")}
            />
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
};

export default EditTransactionModal;