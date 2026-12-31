import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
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

const EditExpenseModal = ({ open, expenseId, onClose }: TProps) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<TFormValues>();
  const categoryOptions = CATEGORIES.map((c) => ({
    value: c,
    label: t(categoryLabel(c)),
  }));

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
      message.success(t("Expense updated successfully"));
      handleClose();
    } catch (err: any) {
      message.error(err?.data?.message || t("Failed to update expense"));
    }
  };

  const renderBody = () => {
    if (error) {
      return <ErrorPage error={error} />;
    }
    if (isFetching || !expense) {
      return (
        <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
          <Spin size="small" />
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
        <Form.Item name="expenseName" label={t("Expense Name (optional)")}>
          <Input size="middle" placeholder={t("e.g. Production Machine Servicing")} />
        </Form.Item>

        <Form.Item
          name="amount"
          label={t("Amount")}
          rules={[{ required: true, message: t("Please enter the amount") }]}
        >
          <InputNumber size="middle" min={0} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item
          name="category"
          label={t("Category")}
          rules={[{ required: true, message: t("Please select a category") }]}
        >
          <Select size="middle" options={categoryOptions} placeholder={t("Select category")} />
        </Form.Item>

        <Form.Item
          name="date"
          label={t("Date")}
          rules={[{ required: true, message: t("Please select the date") }]}
        >
          <DatePicker size="middle" showTime style={{ width: "100%" }} />
        </Form.Item>
      </Form>
    );
  };

  return (
    <Modal
      title={t("Edit Expense")}
      open={open}
      onCancel={handleClose}
      onOk={() => form.submit()}
      okText={t("Save Changes")}
      okButtonProps={{ disabled: !!error || isFetching || !expense }}
      confirmLoading={isUpdating}
      destroyOnClose
    >
      {renderBody()}
    </Modal>
  );
};

export default EditExpenseModal;