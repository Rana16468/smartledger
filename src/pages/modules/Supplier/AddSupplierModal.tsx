import React from "react";
import { Form, Input, Modal, message } from "antd";
import { useRecordedSuppliersMutation } from "../../../redux/features/supplierApi";
import { getApiErrorMessage } from "./getApiErrorMessage";

interface IAddSupplierModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void; 
}

interface IAddSupplierForm {
  companyName: string;
  name?: string;
  phone?: string;
  address?: string;
}

const AddSupplierModal = ({
  open,
  onClose,
  onSuccess,
}: IAddSupplierModalProps) => {
  const [form] = Form.useForm<IAddSupplierForm>();
  const [messageApi, contextHolder] = message.useMessage();
  const [recordSupplier, { isLoading }] = useRecordedSuppliersMutation();

  const handleFinish = async (values: IAddSupplierForm) => {
    // শুধু companyName required। বাকি ফিল্ড খালি থাকলে API-তে পাঠানো হবে না
    const payload: IAddSupplierForm = {
      companyName: values.companyName.trim(),
    };
    if (values.name?.trim()) payload.name = values.name.trim();
    if (values.phone?.trim()) payload.phone = values.phone.trim();
    if (values.address?.trim()) payload.address = values.address.trim();

    try {
      await recordSupplier(payload).unwrap();
      messageApi.success("Supplier added successfully");
      form.resetFields();
      onClose();
      onSuccess?.();
    } catch (err) {
      messageApi.error(getApiErrorMessage(err, "Failed to add supplier."));
    }
  };

  return (
    <>
      {contextHolder}
      <Modal
        title="Add Supplier"
        open={open}
        onCancel={onClose}
        onOk={() => form.submit()}
        okText="Add supplier"
        confirmLoading={isLoading}
        cancelButtonProps={{ disabled: isLoading }}
        maskClosable={!isLoading}
        afterClose={() => form.resetFields()}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          requiredMark="optional"
          style={{ marginTop: 16 }}>
          <Form.Item
            label="Company Name"
            name="companyName"
            rules={[
              { required: true, whitespace: true, message: "Company name is required" },
            ]}>
            <Input placeholder="e.g. Pragati Enterprise" autoFocus />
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
            <Input.TextArea rows={2} placeholder="e.g. Thakurgaon Road, Thakurgaon" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default AddSupplierModal;