import React from "react";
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

const categoryOptions = CATEGORIES.map((c) => ({
  value: c,
  label: categoryLabel(c),
}));

const AddExpenseModal = ({ open, onClose }: TProps) => {
  const [form] = Form.useForm<TFormValues>();
  const [recordedExpenses, { isLoading, error }] =
    useRecordedExpensesMutation();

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
      message.success("Expense added successfully");
      handleClose();
    } catch (err: any) {
      message.error(err?.data?.message || "Failed to add expense");
    }
  };

  return (
    <Modal
      title="Add Expense"
      open={open}
      onCancel={handleClose}
      onOk={() => form.submit()}
      okText="Add Expense"
      confirmLoading={isLoading}
      destroyOnClose>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ date: dayjs() }}>
        <Form.Item name="expenseName" label="Expense Name (optional)">
          <Input placeholder="e.g. Production Machine Servicing" />
        </Form.Item>

        <Form.Item
          name="amount"
          label="Amount"
          rules={[{ required: true, message: "Please enter the amount" }]}>
          <InputNumber
            min={0}
            style={{ width: "100%" }}
            placeholder="e.g. 12000"
          />
        </Form.Item>

        <Form.Item
          name="category"
          label="Category"
          rules={[{ required: true, message: "Please select a category" }]}>
          <Select options={categoryOptions} placeholder="Select category" />
        </Form.Item>

        <Form.Item
          name="date"
          label="Date"
          rules={[{ required: true, message: "Please select the date" }]}>
          <DatePicker showTime style={{ width: "100%" }} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddExpenseModal;
