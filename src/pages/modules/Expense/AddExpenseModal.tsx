import React from "react";
import { useTranslation } from "react-i18next";
import {
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  message,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { useRecordedExpensesMutation } from "../../../redux/features/expensesApi";
import ErrorPage from "../../../components/Error/ErrorPage";

type TProps = {
  open: boolean;
  onClose: () => void;
};

type TFormValues = {
  expenseName?: string;
  amount: number;
  category: string;
  date: Dayjs;
};

const CATEGORIES = [
  "SALARY_AND_WAGES",
  "FACTORY_RENT",
  "OFFICE_RENT",
  "UTILITIES",
  "MAINTENANCE_AND_REPAIR",
  "TRANSPORTATION",
  "OFFICE_SUPPLIES",
  "MARKETING_AND_SALES",
  "TAXES_AND_FEES",
  "MISCELLANEOUS",
  "Others",
];

const categoryLabel = (c: string) =>
  c
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");

const AddExpenseModal = ({ open, onClose }: TProps) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<TFormValues>();
  const [recordedExpenses, { isLoading, error }] =
    useRecordedExpensesMutation();
  const categoryOptions = CATEGORIES.map((c) => ({
    value: c,
    label: t(categoryLabel(c)),
  }));

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  if (error) {
    return <ErrorPage error={error} />;
  }

  const handleSubmit = async (values: TFormValues) => {
    // expenseName is optional, so it is only sent when filled
    const payload: Record<string, string | number> = {
      amount: values.amount,
      category: values.category,
      date: values.date.toISOString(),
    };
    const name = values.expenseName?.trim();
    if (name) payload.expenseName = name;

    try {
      await recordedExpenses(payload).unwrap();
      message.success(t("Expense added successfully"));
      handleClose();
    } catch (err: any) {
      message.error(err?.data?.message || t("Failed to add expense"));
    }
  };

  return (
    <Modal
      title={t("Add Expense")}
      open={open}
      onCancel={handleClose}
      onOk={() => form.submit()}
      okText={t("Add Expense")}
      confirmLoading={isLoading}
      destroyOnClose>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ date: dayjs() }}>
        <Form.Item name="expenseName" label={t("Expense Name (optional)")}>
          <Input size="middle" placeholder={t("e.g. Production Machine Servicing")} />
        </Form.Item>

        <Form.Item
          name="amount"
          label={t("Amount")}
          rules={[{ required: true, message: t("Please enter the amount") }]}>
          <InputNumber
            size="middle"
            min={0}
            style={{ width: "100%" }}
            placeholder={t("e.g. 12000")}
          />
        </Form.Item>

        <Form.Item
          name="category"
          label={t("Category")}
          rules={[{ required: true, message: t("Please select a category") }]}>
          <Select size="middle" options={categoryOptions} placeholder={t("Select category")} />
        </Form.Item>

        <Form.Item
          name="date"
          label={t("Date")}
          rules={[{ required: true, message: t("Please select the date") }]}>
          <DatePicker size="middle" showTime style={{ width: "100%" }} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddExpenseModal;
