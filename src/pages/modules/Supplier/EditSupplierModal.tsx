import React, { useEffect } from "react";
import { Alert, Button, Form, Input, Modal, Spin, message } from "antd";
import {
  useGetSpecificSupplierQuery,
  useUpdateSupplierMutation,
} from "../../../redux/features/supplierApi";
import { getApiErrorMessage } from "./getApiErrorMessage";

interface IEditSupplierModalProps {
  open: boolean;
  supplierId: string | null;
  onClose: () => void;
}

interface IEditSupplierForm {
  companyName: string;
  name?: string;
  phone?: string;
  address?: string;
}

const EditSupplierModal = ({
  open,
  supplierId,
  onClose,
}: IEditSupplierModalProps) => {
  const [form] = Form.useForm<IEditSupplierForm>();
  const [messageApi, contextHolder] = message.useMessage();

  // মডাল খুললেই id ধরে ওই সাপ্লায়ারের ডাটা আনবে
  const { currentData, isFetching, isError, error, refetch } =
    useGetSpecificSupplierQuery(supplierId, {
      skip: !open || !supplierId,
      refetchOnMountOrArgChange: true,
    });
    console.log( currentData)

  const [updateSupplier, { isLoading: isUpdating }] =
    useUpdateSupplierMutation();

  const supplier = currentData?.data;

  // ডাটা আসলে ফর্মে বসিয়ে দেবে
  useEffect(() => {
    if (open && supplier) {
      form.setFieldsValue({
        companyName: supplier.companyName ?? "",
        name: supplier.name ?? "",
        phone: supplier.phone ?? "",
        address: supplier.address ?? "",
      });
    }
  }, [open, supplier, form]);

  const handleFinish = async (values: IEditSupplierForm) => {
    if (!supplierId || !supplier) return;

    const companyName = values.companyName.trim();
    const name = values.name?.trim() ?? "";
    const phone = values.phone?.trim() ?? "";
    const address = values.address?.trim() ?? "";

    // কিছু বদলানো না হলে API call করার দরকার নেই
    const unchanged =
      companyName === (supplier.companyName ?? "") &&
      name === (supplier.name ?? "") &&
      phone === (supplier.phone ?? "") &&
      address === (supplier.address ?? "");

    if (unchanged) {
      messageApi.info("No changes to save");
      onClose();
      return;
    }

    // companyName সবসময় যাবে, বাকিগুলো খালি না হলে যাবে
    const payload: IEditSupplierForm = { companyName };
    if (name) payload.name = name;
    if (phone) payload.phone = phone;
    if (address) payload.address = address;

    try {
      await updateSupplier({ id: supplierId, ...payload }).unwrap();
      messageApi.success("Supplier updated successfully");
      onClose();
      // invalidatesTags: ["supplier"] থাকায় টেবিল নিজে থেকেই refresh হবে
    } catch (err) {
      messageApi.error(getApiErrorMessage(err, "Failed to update supplier."));
    }
  };

  return (
    <>
      {contextHolder}
      <Modal
        title="Edit Supplier"
        open={open}
        onCancel={onClose}
        onOk={() => form.submit()}
        okText="Save changes"
        confirmLoading={isUpdating}
        okButtonProps={{ disabled: !supplier || isFetching || isError }}
        cancelButtonProps={{ disabled: isUpdating }}
        maskClosable={!isUpdating}
        forceRender
        afterClose={() => form.resetFields()}>
        {isError && (
          <Alert
            type="error"
            showIcon
            style={{ marginTop: 16 }}
            message="Could not load supplier"
            description={getApiErrorMessage(
              error,
              "Failed to load supplier details."
            )}
            action={
              <Button size="small" onClick={() => refetch()}>
                Retry
              </Button>
            }
          />
        )}

        <Spin spinning={isFetching}>
          <Form
            form={form}
            layout="vertical"
            onFinish={handleFinish}
            requiredMark="optional"
            style={{ marginTop: 16, display: isError ? "none" : undefined }}>
            <Form.Item
              label="Company Name"
              name="companyName"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Company name is required",
                },
              ]}>
              <Input placeholder="e.g. Pragati Enterprise" />
            </Form.Item>

            <Form.Item label="Contact Person" name="name">
              <Input placeholder="e.g. Mohammad Rana" />
            </Form.Item>

            <Form.Item
              label="Phone"
              name="phone"
              rules={[
                {
                  pattern: /^(\+?88)?01[3-9]\d{8}$/,
                  message: "Enter a valid Bangladeshi phone number",
                },
              ]}>
              <Input placeholder="e.g. 01828177983" />
            </Form.Item>

            <Form.Item label="Address" name="address">
              <Input.TextArea
                rows={2}
                placeholder="e.g. Thakurgaon Road, Thakurgaon"
              />
            </Form.Item>
          </Form>
        </Spin>
      </Modal>
    </>
  );
};

export default EditSupplierModal;