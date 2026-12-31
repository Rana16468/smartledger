import React, { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Avatar,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  Row,
  Select,
  Skeleton,
  Space,
  Tag,
  Typography,
  message,
  theme,
} from "antd";
import {
  CalendarOutlined,
  CheckCircleFilled,
  MailOutlined,
  PhoneOutlined,
  SaveOutlined,
  ShopOutlined,
  TagOutlined,
  UndoOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  useMyProfileQuery,
  useUpdateBuisnessProfileMutation,
} from "../redux/features/authApi";
import ErrorPage from "../components/Error/ErrorPage";

const { Title, Text } = Typography;

/* ---------- Types ---------- */

const BUSINESS_TYPES = [
  { value: "RetailShop", label: "Retail shop" },
  { value: "GroceryShop", label: "Grocery shop" },
  { value: "Restaurent", label: "Restaurant" },
  { value: "ECommerce", label: "E-commerce" },
  { value: "Freelancer", label: "Freelancer" },
  { value: "ServiceBusiness", label: "Service business" },
  { value: "Startup", label: "Startup" },
  { value: "Maunfacturing", label: "Manufacturing" },
  { value: "CorporateBusiness", label: "Corporate business" },
  { value: "Others", label: "Others" },
] as const;

type BusinessType = (typeof BUSINESS_TYPES)[number]["value"];

interface BusinessProfile {
  businessName?: string;
  businessType?: BusinessType;
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
  photo?: string;
  phone?: string;
  role: string;
  status: string;
  isVerify: boolean;
  businessProfiles?: BusinessProfile;
  createdAt: string;
}

interface ProfileResponse {
  success: boolean;
  message: string;
  data: UserProfile;
}

interface UpdateResponse {
  success?: boolean;
  message?: string;
}

interface FormValues {
  name: string;
  phone: string;
  businessName: string;
  businessType?: BusinessType;
}

/* ---------- Helpers ---------- */

// Bangladeshi mobile number: 01XXXXXXXXX (operator code 3–9)
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

const FORM_KEYS: ReadonlyArray<keyof FormValues> = [
  "name",
  "phone",
  "businessName",
  "businessType",
];

const getBusinessTypeLabel = (value?: string): string =>
  BUSINESS_TYPES.find((t) => t.value === value)?.label ?? "Not set";

const formatDate = (iso?: string, locale = "en-GB"): string =>
  iso
    ? new Date(iso).toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const getErrorMessage = (err: unknown, fallback: string): string => {
  if (typeof err === "object" && err !== null) {
    const e = err as {
      data?: { message?: string };
      error?: string;
      message?: string;
    };
    return e.data?.message ?? e.error ?? e.message ?? fallback;
  }
  return fallback;
};

const getInitials = (name?: string): string =>
  (name ?? "U")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/* ---------- Small pieces ---------- */

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}

const InfoRow: React.FC<InfoRowProps> = ({ icon, label, value }) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        padding: "10px 0",
      }}>
      <span style={{ color: token.colorTextTertiary, fontSize: 16, marginTop: 2 }}>
        {icon}
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
          {label}
        </Text>
        <Text strong style={{ wordBreak: "break-word" }}>
          {value}
        </Text>
      </div>
    </div>
  );
};

/* ---------- Page ---------- */

const Settings: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { token } = theme.useToken();
  const [form] = Form.useForm<FormValues>();
  const [messageApi, contextHolder] = message.useMessage();

  const { data, isLoading, error } = useMyProfileQuery();
  const [updateProfile, { isLoading: isSaving }] =
    useUpdateBuisnessProfileMutation();

  const profile: UserProfile | undefined = (
    data as ProfileResponse | undefined
  )?.data;

  const initialValues: FormValues = useMemo(
    () => ({
      name: profile?.name ?? "",
      phone: profile?.phone ?? "",
      businessName: profile?.businessProfiles?.businessName ?? "",
      businessType: profile?.businessProfiles?.businessType,
    }),
    [profile],
  );

  // Fill the form on first load and again after every successful refetch
  useEffect(() => {
    if (!profile) return;
    form.setFieldsValue(initialValues);
  }, [profile, initialValues, form]);

  const watched = Form.useWatch([], form) as Partial<FormValues> | undefined;

  const isDirty = useMemo(() => {
    if (!watched) return false;
    return FORM_KEYS.some(
      (key) => String(watched[key] ?? "").trim() !== String(initialValues[key] ?? ""),
    );
  }, [watched, initialValues]);

  const handleReset = (): void => {
    form.setFieldsValue(initialValues);
    form.setFields(FORM_KEYS.map((name) => ({ name, errors: [] })));
  };

  const handleFinish = async (values: FormValues): Promise<void> => {
    try {
      const res = (await updateProfile({
        name: values.name.trim(),
        phone: values.phone.trim(),
        businessName: values.businessName.trim(),
        businessType: values.businessType,
      }).unwrap()) as UpdateResponse | undefined;

      messageApi.success(res?.message ?? t("Profile updated successfully"));
    } catch (err: unknown) {
      messageApi.error(getErrorMessage(err, t("Could not save your changes. Please try again.")));
    }
  };

  /* ----- Loading / error states ----- */

  if (error) return <ErrorPage error={error} />;

  const pageStyle: React.CSSProperties = {
   
    minHeight: "100%",
    padding: "24px clamp(16px, 4vw, 40px)",
  };


  if (isLoading || !profile) {
    return (
      <div style={pageStyle}>
        
        <Row gutter={[24, 24]}>
          <Col xs={24} lg={8}>
            <Card>
              <Skeleton avatar active paragraph={{ rows: 5 }} />
            </Card>
          </Col>
          <Col xs={24} lg={16}>
            <Card>
              <Skeleton active paragraph={{ rows: 8 }} />
            </Card>
          </Col>
        </Row>
      </div>
    );
  }

  /* ----- Main view ----- */

  return (
    <div style={pageStyle}>
      {contextHolder}
    

      <Row gutter={[24, 24]} align="top">
        {/* Left: identity summary */}
        <Col xs={24} lg={8}>
          <div
            style={{
              background: token.colorBgContainer,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: token.borderRadiusLG,
              overflow: "hidden",
            }}>
            <div style={{ height: 88, background: token.colorPrimary }} />

            <div style={{ padding: "0 24px 24px" }}>
              <Avatar
                size={88}
                src={
                  profile.photo ? (
                    <img
                      src={profile.photo}
                      alt={profile.name}
                      referrerPolicy="no-referrer"
                    />
                  ) : undefined
                }
                icon={<UserOutlined />}
                style={{
                  marginTop: -44,
                  border: `4px solid ${token.colorBgContainer}`,
                  background: token.colorPrimaryBg,
                  color: token.colorPrimary,
                  fontSize: 28,
                }}>
                {getInitials(profile.name)}
              </Avatar>

              <div style={{ marginTop: 12 }}>
                <Title level={4} style={{ margin: 0 }}>
                  {profile.name}
                </Title>
                <Text type="secondary">{profile.email}</Text>
              </div>

              <Space size={[6, 6]} wrap style={{ marginTop: 12 }}>
                <Tag bordered={false} color={profile.status === "ACTIVE" ? "success" : "default"}>
                  {profile.status === "ACTIVE" ? t("Active") : profile.status}
                </Tag>
                <Tag bordered={false}>{profile.role}</Tag>
                {profile.isVerify && (
                  <Tag bordered={false} color="processing" icon={<CheckCircleFilled />}>
                    {t("Verified")}
                  </Tag>
                )}
              </Space>

              <Divider style={{ margin: "20px 0 8px" }} />

              <InfoRow
                icon={<ShopOutlined />}
                label={t("Business")}
                value={profile.businessProfiles?.businessName || t("Not set")}
              />
              <InfoRow
                icon={<TagOutlined />}
                label={t("Industry")}
                value={t(getBusinessTypeLabel(profile.businessProfiles?.businessType))}
              />
              <InfoRow
                icon={<PhoneOutlined />}
                label={t("Phone")}
                value={profile.phone || t("Not set")}
              />
              <InfoRow
                icon={<CalendarOutlined />}
                label={t("Member since")}
                value={formatDate(
                  profile.createdAt,
                  i18n.resolvedLanguage === "bn" ? "bn-BD" : "en-GB",
                )}
              />
            </div>
          </div>
        </Col>

        {/* Right: editable form */}
        <Col xs={24} lg={16}>
          <Card
            title={t("Personal & business information")}
            extra={isDirty ? <Tag color="warning">{t("Unsaved changes")}</Tag> : null}
            styles={{ header: { minHeight: 64 }, body: { padding: 24 } }}>
            <Form<FormValues>
              form={form}
              layout="vertical"
              requiredMark={false}
              initialValues={initialValues}
              onFinish={handleFinish}
              disabled={isSaving}>
              <Row gutter={20}>
                <Col xs={24} md={12}>
                  <Form.Item<FormValues>
                    name="name"
                    label={t("Full name")}
                    rules={[
                      { required: true, message: t("Please enter your name") },
                      { min: 2, message: t("Name must be at least 2 characters") },
                      { whitespace: true, message: t("Name cannot be blank") },
                    ]}>
                    <Input
                      size="middle"
                      prefix={<UserOutlined style={{ color: token.colorTextTertiary }} />}
                      placeholder={t("Your full name")}
                      autoComplete="name"
                    />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item<FormValues>
                    name="phone"
                    label={t("Phone number")}
                    getValueFromEvent={(e: React.ChangeEvent<HTMLInputElement>) =>
                      e.target.value.replace(/\D/g, "").slice(0, 11)
                    }
                    rules={[
                      { required: true, message: t("Please enter your phone number") },
                      {
                        pattern: BD_PHONE_REGEX,
                        message: t("Enter a valid 11-digit number, e.g. 01712345678"),
                      },
                    ]}>
                    <Input
                      size="middle"
                      prefix={<PhoneOutlined style={{ color: token.colorTextTertiary }} />}
                      placeholder={t("01XXXXXXXXX")}
                      inputMode="numeric"
                      autoComplete="tel"
                      maxLength={11}
                    />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item<FormValues>
                    name="businessName"
                    label={t("Business name")}
                    rules={[
                      { required: true, message: t("Please enter your business name") },
                      { whitespace: true, message: t("Business name cannot be blank") },
                    ]}>
                    <Input
                      size="middle"
                      prefix={<ShopOutlined style={{ color: token.colorTextTertiary }} />}
                      placeholder={t("Your business name")}
                      autoComplete="organization"
                    />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item<FormValues>
                    name="businessType"
                    label={t("Business type")}
                    rules={[{ required: true, message: t("Please select a business type") }]}>
                    <Select<BusinessType>
                      size="middle"
                      placeholder={t("Select a business type")}
                      options={BUSINESS_TYPES.map((businessType) => ({
                        value: businessType.value,
                        label: t(businessType.label),
                      }))}
                    />
                  </Form.Item>
                </Col>

                <Col xs={24}>
                  <Form.Item label={t("Email address")} extra={t("Your email is linked to your sign-in and can’t be changed here.")}>
                    <Input
                      size="middle"
                      value={profile.email}
                      disabled
                      prefix={<MailOutlined style={{ color: token.colorTextTertiary }} />}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Divider style={{ margin: "8px 0 20px" }} />

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Space size={12} wrap>
                  <Button
                    size="middle"
                    icon={<UndoOutlined />}
                    onClick={handleReset}
                    disabled={!isDirty || isSaving}>
                    {t("Discard")}
                  </Button>
                  <Button
                    type="primary"
                    size="middle"
                    htmlType="submit"
                    icon={<SaveOutlined />}
                    loading={isSaving}
                    disabled={!isDirty}>
                    {t("Save changes")}
                  </Button>
                </Space>
              </div>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Settings;