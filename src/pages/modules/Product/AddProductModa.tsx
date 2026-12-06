import { Button, DatePicker, Form, InputNumber, Input, Modal, message } from "antd";
import dayjs, { Dayjs } from "dayjs";
import { useRecordedProductMutation } from "../../../redux/features/productApi";

interface Props {
  open: boolean;
  onClose: () => void;
  supplierId: string;
}

interface FormValues {
  productName: string;
  quantity: number;
  price: number;
  date: Dayjs;
}

const AddProductModal = ({ open, onClose, supplierId }:any) => {
  const [form] = Form.useForm<FormValues>();
  const [recordedProduct, { isLoading }] = useRecordedProductMutation();

  const handleSubmit = async (values: FormValues) => {
    const payload = {
      productName: values.productName.trim(),
      quantity: values.quantity,
      price: values.price,
      date: `${values.date.format("YYYY-MM-DD")}T00:00:00.000Z`,
      supplierId,
    };

    try {
      await recordedProduct(payload).unwrap();
      message.success("Product added successfully");
      form.resetFields();
      onClose();
    } catch (err: any) {
      message.error(err?.data?.message || "Failed to add product");
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title="Add product"
      open={open}
      onCancel={handleCancel}
      destroyOnClose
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
          Add product
        </Button>,
      ]}>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ date: dayjs() }}>
        <Form.Item
          label="Product name"
          name="productName"
          rules={[{ required: true, message: "Product name is required" }]}>
          <Input placeholder="e.g. Smart Fitness Watch" />
        </Form.Item>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item
            label="Quantity"
            name="quantity"
            rules={[{ required: true, message: "Quantity is required" }]}>
            <InputNumber min={1} precision={0} style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item
            label="Price"
            name="price"
            rules={[{ required: true, message: "Price is required" }]}>
            <InputNumber min={0} precision={2} style={{ width: "100%" }} />
          </Form.Item>
        </div>

        <Form.Item
          label="Date"
          name="date"
          rules={[{ required: true, message: "Date is required" }]}>
          <DatePicker style={{ width: "100%" }} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddProductModal;