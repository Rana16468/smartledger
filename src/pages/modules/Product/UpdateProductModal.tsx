import { useEffect } from "react";
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Spin,
  message,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import {
  useGetSpecifcProductIdQuery,
  useUpdateProductMutation,
} from "../../../redux/features/productApi";

interface Props {
  open: boolean;
  productId: string | null;
  onClose: () => void;
}

interface FormValues {
  productName: string;
  quantity: number;
  price: number;
  date: Dayjs;
}

const UpdateProductModal = ({ open, productId, onClose }: Props) => {
  const [form] = Form.useForm<FormValues>();

  // fetch the selected product by id (only when modal is open)
  const {
    currentData: specificProduct,
    isFetching,
    error: fetchError,
  } = useGetSpecifcProductIdQuery(productId, {
    skip: !open || !productId,
    refetchOnMountOrArgChange: true,
  });

  const [updateProduct, { isLoading: isUpdating }] = useUpdateProductMutation();

  // fill the form once the product data arrives
  useEffect(() => {
    const p = specificProduct?.data;
    if (open && p) {
      form.setFieldsValue({
        productName: p.productName,
        quantity: p.quantity,
        price: p.price,
        // slice(0,10) avoids timezone shifting the date
        date: dayjs(String(p.date).slice(0, 10)),
      });
    }
  }, [specificProduct, open, form]);

  useEffect(() => {
    if (fetchError) message.error("Failed to load product details");
  }, [fetchError]);

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: FormValues) => {
    if (!productId) return;

    try {
      await updateProduct({
        id: productId,
        productName: values.productName.trim(),
        quantity: values.quantity,
        price: values.price,
        date: `${values.date.format("YYYY-MM-DD")}T00:00:00.000Z`,
      }).unwrap();

      message.success("Product updated successfully");
      form.resetFields();
      onClose();
    } catch (err: any) {
      message.error(err?.data?.message || "Failed to update product");
    }
  };

  return (
    <Modal
      title="Update product"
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
          loading={isUpdating}
          disabled={isFetching || !!fetchError}
          onClick={() => form.submit()}>
          Update product
        </Button>,
      ]}>
      <Spin spinning={isFetching}>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            label="Product name"
            name="productName"
            rules={[{ required: true, message: "Product name is required" }]}>
            <Input />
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
      </Spin>
    </Modal>
  );
};

export default UpdateProductModal;