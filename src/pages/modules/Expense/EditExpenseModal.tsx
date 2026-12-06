import React, { useEffect } from "react";
import { DatePicker, Form, Input, InputNumber, Modal, Select, Spin, message } from "antd";
import dayjs, { Dayjs } from "dayjs";

import {
  useGetSpecificExpensesQuery,
  useUpdateExpensesMutation,
} from "../../../redux/features/expensesApi";
import ErrorPage from "../../../components/Error/ErrorPage";

type TProps = {
  open: boolean;
  expenseId: string | null;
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

const categoryOptions = CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c) }));

const EditExpenseModal = ({ open, expenseId, onClose }: TProps) => {
  const [form] = Form.useForm<TFormValues>();

  // fetch the single expense only while the modal is open
  const { currentData, isFetching, error } = useGetSpecificExpensesQuery(expenseId, {
    skip: !open || !expenseId,
    refetchOnMountOrArgChange: true,
  });
  const [updateExpenses, { isLoading: isUpdating }] = useUpdateExpensesMutation();

  // currentData is undefined while a different expense is loading,
  // so old (cached) data is never shown for a new expenseId.
  const expense = currentData?.data;

  // Fill the form whenever the selected expense's data arrives or changes
  useEffect(() => {
    if (open && expense) {
      form.setFieldsValue({
        expenseName: expense.expenseName,
        amount: expense.amount,
        category: expense.category,
        date: dayjs(expense.date),
      });
    }
  }, [open, expense, form]);

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: TFormValues) => {
    if (!expenseId) return;

    const payload: Record<string, string | number> = {
      amount: values.amount,
      category: values.category,
      date: values.date.toISOString(),
    };
    // expenseName is optional, so it is only sent when filled
    const name = values.expenseName?.trim();
    if (name) payload.expenseName = name;

    try {
      await updateExpenses({ id: expenseId, data: payload }).unwrap();
      message.success("Expense updated successfully");
      handleClose();
    } catch (err: any) {
      message.error(err?.data?.message || "Failed to update expense");
    }
  };

  const renderBody = () => {
    if (error) {
      return <ErrorPage error={error} />;
    }
    if (isFetching || !expense) {
      return (
        <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
          <Spin />
        </div>
      );
    }
    return (
      <Form
        key={expenseId} // fresh form for every expense
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <Form.Item name="expenseName" label="Expense Name (optional)">
          <Input placeholder="e.g. Production Machine Servicing" />
        </Form.Item>

        <Form.Item
          name="amount"
          label="Amount"
          rules={[{ required: true, message: "Please enter the amount" }]}
        >
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item
          name="category"
          label="Category"
          rules={[{ required: true, message: "Please select a category" }]}
        >
          <Select options={categoryOptions} placeholder="Select category" />
        </Form.Item>

        <Form.Item
          name="date"
          label="Date"
          rules={[{ required: true, message: "Please select the date" }]}
        >
          <DatePicker showTime style={{ width: "100%" }} />
        </Form.Item>
      </Form>
    );
  };

  return (
    <Modal
      title="Edit Expense"
      open={open}
      onCancel={handleClose}
      onOk={() => form.submit()}
      okText="Save Changes"
      okButtonProps={{ disabled: !!error || isFetching || !expense }}
      confirmLoading={isUpdating}
      destroyOnClose
    >
      {renderBody()}
    </Modal>
  );
};

export default EditExpenseModal;