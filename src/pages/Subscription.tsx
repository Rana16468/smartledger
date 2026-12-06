import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Grid,
  Input,
  InputNumber,
  Modal,
  Progress,
  Result,
  Row,
  Segmented,
  Select,
  Skeleton,
  Space,
  Statistic,
  Tag,
  Timeline,
  Typography,
  theme,
} from "antd";
import {
  BarcodeOutlined,
  BookOutlined,
  BulbOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  FundOutlined,
  GlobalOutlined,
  LockOutlined,
  MailOutlined,
  MinusOutlined,
  PlusOutlined,
  RiseOutlined,
  RobotOutlined,
  TeamOutlined,
  TrophyOutlined,
} from "@ant-design/icons";
import {
  useGetLatestPaymentStatusQuery,
  usePaymentRecordedMutation,
} from "../redux/features/payment";
import ErrorPage from "../components/Error/ErrorPage";
import { useMySubscriptionStatusQuery } from "../redux/features/subscriptionUserApi";

const { Title, Text, Paragraph } = Typography;

type Lang = "en" | "bn";
type PaymentMethod = "BKASH" | "ROCKET" | "DBBL";

const PRICE_PER_MONTH = 500; // ৳ per month
const MIN_MONTHS = 1;
// No real limit for the user. This only keeps the date calculation valid (about 8,000 years).
const MAX_MONTHS = 100000;
const LANG_STORAGE_KEY = "finora-language";
// Backend blocks for 30 minutes after each payment (used only for the progress bar).
const BLOCK_TOTAL_SECONDS = 30 * 60;
// Show a warning when the active plan has this many days or fewer left.
const EXPIRY_WARNING_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/* -------------------------------------------------------------------------- */
/*  Payment methods                                                            */
/* -------------------------------------------------------------------------- */

interface IMethodConfig {
  /** Short text shown inside the badge (replace with an official logo if you have one). */
  short: string;
  color: string;
  /** "mobile" = Send Money to a number, "bank" = transfer to an account. */
  kind: "mobile" | "bank";
  /** Where the customer sends the money. */
  number: string;
  /** Format of the transaction ID, checked after it is trimmed and upper-cased. */
  pattern: RegExp;
  /** Example shown to the user as a hint. */
  example: string;
}

// IMPORTANT: the providers do not publish an official transaction ID format.
// These patterns are format checks only. If a real customer ID is rejected,
// change the pattern here, this is the only place you need to edit.
const METHODS: Record<PaymentMethod, IMethodConfig> = {
  BKASH: {
    short: "bK",
    color: "#E2136E",
    kind: "mobile",
    number: "01722305054",
    pattern: /^[A-Z0-9]{10}$/,
    example: "8N7A6D5EE3",
  },
  ROCKET: {
    short: "R",
    color: "#8C3494",
    kind: "mobile",
    number: "018845576492",
    pattern: /^[A-Z0-9]{8,14}$/,
    example: "2411291234",
  },
  DBBL: {
    short: "DB",
    color: "#00793E",
    kind: "bank",
    number: "701741194591",
    pattern: /^[A-Z0-9-]{8,24}$/,
    example: "TXN987656881BD",
  },
};

const METHOD_ORDER: PaymentMethod[] = ["BKASH", "ROCKET", "DBBL"];

// Uppercase and remove all spaces, so " 8n7a 6d5ee3 " becomes "8N7A6D5EE3".
const normalizeTx = (value: string): string =>
  value.toUpperCase().replace(/\s+/g, "");

interface IPaymentPayload {
  amount: number;
  month: number;
  status: "paid";
  startOn: string;
  endOn: string;
  txId: string;
  paymentMethod: PaymentMethod;
}

interface ILatestPayment {
  isPayAuthorized: boolean;
  paymentStatus: string;
  createdAt: string;
}

interface IPaymentStatus {
  isBlocked: boolean;
  remainingSeconds: number;
  latestPayment: ILatestPayment | null;
}

// Shape returned by the backend. Everything except hasSubscription can be null
// (for example when there is no active subscription or it has expired).
interface ISubscriptionStatus {
  hasSubscription: boolean;
  plan: "free" | "paid" | null;
  startOn: string | null;
  endOn: string | null;
}

/* -------------------------------------------------------------------------- */
/*  Text in both languages                                                     */
/* -------------------------------------------------------------------------- */

const COPY = {
  en: {
    title: "Subscription",
    subtitle:
      "One plan with everything included. Pay for as many months as you need.",
    planName: "Finora Business",
    onlyPlan: "Only plan",
    perMonth: "per month",
    tagline:
      "Your personal accountant and AI assistant, built for businesses that sell products.",
    groups: [
      {
        title: "Complete accounting",
        items: [
          {
            title: "Daily, monthly and yearly records",
            text: "Record every transaction and view it by day, month or year.",
          },
          {
            title: "Debit and credit ledger",
            text: "Keep a clear ledger for every business you run.",
          },
          {
            title: "Dues tracker",
            text: "See who owes you and whom you owe, all in one place.",
          },
        ],
      },
      {
        title: "Sales tools",
        items: [
          {
            title: "Daily invoices",
            text: "Create invoices every day, then share or print them.",
          },
          {
            title: "Barcode generator",
            text: "Generate barcodes for your products.",
          },
        ],
      },
      {
        title: "Your personal AI assistant",
        items: [
          {
            title: "Business analysis",
            text: "Understand where your business stands today.",
          },
          {
            title: "Next month prediction",
            text: "See what is likely to happen in the coming month.",
          },
          {
            title: "Winning products",
            text: "Find the products that sell the most and earn the most.",
          },
          {
            title: "Advice for your next step",
            text: "Get guidance on what to do next, like from a chartered accountant.",
          },
        ],
      },
    ],
    dataNote: "The more data you add, the better the predictions get.",
    periodTitle: "Subscription period",
    periodHint: (min: string) =>
      `Choose any number of months, starting from ${min}.`,
    decrease: "Decrease months",
    increase: "Increase months",
    monthsInput: "Number of months",
    startsToday: "Starts today",
    startsAfterCurrent: "Starts when your current plan ends",
    expiresAfter: (duration: string) => `Expires after ${duration}`,
    pricePerMonthLabel: "Price per month",
    monthsLabel: "Months",
    total: "Total",
    continue: "Continue to payment",
    extend: "Extend subscription",
    blockedButton: (time: string) => `Try again in ${time}`,
    modalTitle: "Confirm your subscription",
    modalTitleExtend: "Confirm your extension",
    plan: "Plan",
    period: "Period",
    starts: "Starts",
    currentEnds: "Current plan ends",
    extensionStarts: "Extension starts",
    expires: "Expires",
    pay: (amount: string) => `Submit payment of ${amount}`,
    back: "Go back",
    modalNote:
      "We verify every payment by hand. Your subscription starts once it is confirmed.",
    modalNoteExtend:
      "We verify every payment by hand. Your extra months are added after your current plan ends.",
    blockedError: "A payment was made recently. Please wait for the timer.",
    unitMonth: "month",
    unitMonths: "months",
    year: (n: string) => `${n} ${n === "1" ? "year" : "years"}`,
    month: (n: string) => `${n} ${n === "1" ? "month" : "months"}`,
    lockTitle: "Payment received, waiting for verification",
    lockText: (time: string) =>
      `You cannot make another payment right now. You can pay again in ${time}.`,
    verifiedTitle: "Your last payment is verified",
    verifiedText: "Thank you. You can extend your subscription below.",
    pendingTitle: "Your last payment is being verified",
    pendingText:
      "We check payments by hand. Your subscription will update once it is verified.",
    // Subscription status card
    statusTitle: "Your subscription",
    statusActive: "Active",
    statusNone: "No active subscription",
    planPaid: "Paid plan",
    planFree: "Free plan",
    startedOn: "Started on",
    validUntil: "Valid until",
    daysLeft: (n: number, text: string) =>
      n === 1 ? "1 day left" : `${text} days left`,
    expiresSoon: (days: string) =>
      `Your plan ends in ${days} day(s). Extend now so you do not lose access.`,
    noSubText:
      "You do not have an active subscription. Choose the number of months below and pay to start using all features.",
    statusError: "Could not load your subscription details.",
    statusErrorText:
      "Payment is paused until we can check your current plan. Please retry.",
    retry: "Retry",
    advanceNote: (date: string) =>
      `Your current plan runs until ${date}. The new months are added after that date, so you lose nothing.`,
    // Payment form
    payTitle: "Payment details",
    methodLabel: "Payment method",
    methodPlaceholder: "Select a payment method",
    methodRequired: "Please select a payment method.",
    methodNames: {
      BKASH: "bKash",
      ROCKET: "Rocket",
      DBBL: "Dutch-Bangla Bank",
    },
    sendMoneyTo: "Send Money to",
    accountNumber: "Account number",
    amountToSend: "Amount to send",
    stepsMobile: (amount: string, name: string) => [
      `Open your ${name} app or dial the ${name} menu and choose Send Money.`,
      `Send exactly ${amount} to the number above.`,
      "Copy the Transaction ID (TrxID) from the confirmation message.",
      "Paste it below and submit.",
    ],
    stepsBank: (amount: string, name: string) => [
      `Transfer exactly ${amount} to the ${name} account above.`,
      "Copy the Transaction ID or reference from your receipt.",
      "Paste it below and submit.",
    ],
    txLabel: "Transaction ID",
    txPlaceholder: (example: string) => `e.g. ${example}`,
    txPickMethod: "Select a payment method first.",
    txRequired: "Please enter the Transaction ID.",
    txInvalid: (name: string, example: string) =>
      `This does not look like a valid ${name} Transaction ID. Example: ${example}`,
    txHelp: "Copy it exactly from your payment confirmation.",
    // Errors
    error: "Payment could not be submitted. Please try again.",
    errNetwork:
      "Cannot reach the server. Check your internet connection and try again.",
    errTimeout: "The request took too long. Please try again.",
    errValidation:
      "Some payment details are not accepted. Check the Transaction ID and try again.",
    errUnauthorized: "Your session has expired. Please log in again.",
    errForbidden: "You do not have permission to make this payment.",
    errRateLimit: "Too many attempts. Please wait a moment and try again.",
    errServer: "Something went wrong on our side. Please try again shortly.",
    // Success popup
    successTitle: "Payment submitted",
    successText:
      "We have received your payment details and sent a confirmation to your email. Please check your email.",
    successNote:
      "Cannot find it? Look in your spam folder. We verify payments by hand, usually within 15 minutes.",
    successOk: "Got it",
  },
  bn: {
    title: "সাবস্ক্রিপশন",
    subtitle:
      "একটাই প্ল্যান, সবকিছু অন্তর্ভুক্ত। যত মাসের জন্য চান, তত মাসের টাকা দিন।",
    planName: "ফিনোরা বিজনেস",
    onlyPlan: "একমাত্র প্ল্যান",
    perMonth: "প্রতি মাসে",
    tagline:
      "পণ্য বিক্রির ব্যবসার জন্য আপনার ব্যক্তিগত হিসাবরক্ষক ও এআই সহকারী।",
    groups: [
      {
        title: "সম্পূর্ণ হিসাব-নিকাশ",
        items: [
          {
            title: "দৈনিক, মাসিক ও বার্ষিক হিসাব",
            text: "প্রতিটি লেনদেন লিখুন এবং দিন, মাস বা বছর অনুযায়ী দেখুন।",
          },
          {
            title: "ডেবিট ও ক্রেডিটের খতিয়ান",
            text: "আপনার প্রতিটি ব্যবসার জন্য পরিষ্কার খতিয়ান রাখুন।",
          },
          {
            title: "বাকির হিসাব",
            text: "কার কাছে পাবেন আর কাকে দেবেন, সব এক জায়গায় দেখুন।",
          },
        ],
      },
      {
        title: "বিক্রয়ের টুলস",
        items: [
          {
            title: "দৈনিক ইনভয়েস",
            text: "প্রতিদিন ইনভয়েস তৈরি করুন, তারপর শেয়ার বা প্রিন্ট করুন।",
          },
          {
            title: "বারকোড জেনারেটর",
            text: "আপনার পণ্যের জন্য বারকোড তৈরি করুন।",
          },
        ],
      },
      {
        title: "আপনার ব্যক্তিগত এআই সহকারী",
        items: [
          {
            title: "ব্যবসার বিশ্লেষণ",
            text: "আপনার ব্যবসা এখন কেমন চলছে, তা বুঝে নিন।",
          },
          {
            title: "আগামী মাসের পূর্বাভাস",
            text: "পরের মাসে কী হতে পারে, তার একটা ধারণা পান।",
          },
          {
            title: "উইনিং প্রোডাক্ট",
            text: "যেসব পণ্য সবচেয়ে বেশি বিক্রি হয় ও বেশি লাভ দেয়, সেগুলো খুঁজে বের করুন।",
          },
          {
            title: "পরবর্তী পদক্ষেপের পরামর্শ",
            text: "চার্টার্ড অ্যাকাউন্ট্যান্টের মতো জেনে নিন এরপর কী করা উচিত।",
          },
        ],
      },
    ],
    dataNote: "যত বেশি তথ্য যোগ করবেন, পূর্বাভাস তত ভালো হবে।",
    periodTitle: "সাবস্ক্রিপশনের সময়কাল",
    periodHint: (min: string) =>
      `${min} মাস বা তার বেশি, যত মাস ইচ্ছা বেছে নিন।`,
    decrease: "মাস কমান",
    increase: "মাস বাড়ান",
    monthsInput: "মাসের সংখ্যা",
    startsToday: "আজ থেকে শুরু",
    startsAfterCurrent: "বর্তমান প্ল্যান শেষ হওয়ার পর থেকে শুরু",
    expiresAfter: (duration: string) => `${duration} পর মেয়াদ শেষ`,
    pricePerMonthLabel: "প্রতি মাসের দাম",
    monthsLabel: "মাস",
    total: "মোট",
    continue: "পেমেন্টে যান",
    extend: "সাবস্ক্রিপশন বাড়ান",
    blockedButton: (time: string) => `${time} পর আবার চেষ্টা করুন`,
    modalTitle: "আপনার সাবস্ক্রিপশন নিশ্চিত করুন",
    modalTitleExtend: "মেয়াদ বাড়ানো নিশ্চিত করুন",
    plan: "প্ল্যান",
    period: "সময়কাল",
    starts: "শুরু",
    currentEnds: "বর্তমান প্ল্যান শেষ হবে",
    extensionStarts: "নতুন মেয়াদ শুরু",
    expires: "মেয়াদ শেষ",
    pay: (amount: string) => `${amount} পেমেন্ট জমা দিন`,
    back: "ফিরে যান",
    modalNote:
      "আমরা প্রতিটি পেমেন্ট হাতে যাচাই করি। যাচাই হলে আপনার সাবস্ক্রিপশন শুরু হবে।",
    modalNoteExtend:
      "আমরা প্রতিটি পেমেন্ট হাতে যাচাই করি। যাচাই হলে বাড়তি মাসগুলো বর্তমান প্ল্যান শেষ হওয়ার পর থেকে যোগ হবে।",
    blockedError:
      "সম্প্রতি একটি পেমেন্ট করা হয়েছে। টাইমার শেষ হওয়া পর্যন্ত অপেক্ষা করুন।",
    unitMonth: "মাস",
    unitMonths: "মাস",
    year: (n: string) => `${n} বছর`,
    month: (n: string) => `${n} মাস`,
    lockTitle: "পেমেন্ট জমা হয়েছে, যাচাইয়ের অপেক্ষায়",
    lockText: (time: string) =>
      `এখন নতুন পেমেন্ট করা যাবে না। ${time} পর আবার পেমেন্ট করতে পারবেন।`,
    verifiedTitle: "আপনার শেষ পেমেন্ট যাচাই হয়েছে",
    verifiedText: "ধন্যবাদ। চাইলে নিচে থেকে সাবস্ক্রিপশন বাড়াতে পারেন।",
    pendingTitle: "আপনার শেষ পেমেন্ট যাচাই করা হচ্ছে",
    pendingText:
      "আমরা পেমেন্ট হাতে যাচাই করি। যাচাই শেষ হলে আপনার সাবস্ক্রিপশন আপডেট হবে।",
    // Subscription status card
    statusTitle: "আপনার সাবস্ক্রিপশন",
    statusActive: "চালু আছে",
    statusNone: "কোনো সক্রিয় সাবস্ক্রিপশন নেই",
    planPaid: "পেইড প্ল্যান",
    planFree: "ফ্রি প্ল্যান",
    startedOn: "শুরু হয়েছে",
    validUntil: "মেয়াদ আছে",
    daysLeft: (_n: number, text: string) => `${text} দিন বাকি`,
    expiresSoon: (days: string) =>
      `আপনার প্ল্যান আর ${days} দিন চলবে। এখনই বাড়িয়ে নিন, যাতে সেবা বন্ধ না হয়।`,
    noSubText:
      "আপনার কোনো সক্রিয় সাবস্ক্রিপশন নেই। নিচে মাস বেছে পেমেন্ট করলে সব ফিচার ব্যবহার করতে পারবেন।",
    statusError: "আপনার সাবস্ক্রিপশনের তথ্য আনা যায়নি।",
    statusErrorText:
      "বর্তমান প্ল্যান যাচাই না হওয়া পর্যন্ত পেমেন্ট বন্ধ থাকবে। আবার চেষ্টা করুন।",
    retry: "আবার চেষ্টা",
    advanceNote: (date: string) =>
      `আপনার বর্তমান প্ল্যান ${date} পর্যন্ত চলবে। নতুন মাসগুলো ওই তারিখের পর থেকে যোগ হবে, তাই কিছুই হারাবে না।`,
    // Payment form
    payTitle: "পেমেন্টের তথ্য",
    methodLabel: "পেমেন্ট মেথড",
    methodPlaceholder: "পেমেন্ট মেথড বেছে নিন",
    methodRequired: "অনুগ্রহ করে একটি পেমেন্ট মেথড বেছে নিন।",
    methodNames: {
      BKASH: "বিকাশ",
      ROCKET: "রকেট",
      DBBL: "ডাচ-বাংলা ব্যাংক",
    },
    sendMoneyTo: "সেন্ড মানি করুন",
    accountNumber: "অ্যাকাউন্ট নম্বর",
    amountToSend: "যত টাকা পাঠাবেন",
    stepsMobile: (amount: string, name: string) => [
      `আপনার ${name} অ্যাপ বা ${name} মেনু খুলে Send Money বেছে নিন।`,
      `উপরের নম্বরে ঠিক ${amount} পাঠান।`,
      "কনফার্মেশন মেসেজ থেকে ট্রানজাকশন আইডি (TrxID) কপি করুন।",
      "নিচে বসিয়ে জমা দিন।",
    ],
    stepsBank: (amount: string, name: string) => [
      `উপরের ${name} অ্যাকাউন্টে ঠিক ${amount} ট্রান্সফার করুন।`,
      "রসিদ থেকে ট্রানজাকশন আইডি বা রেফারেন্স কপি করুন।",
      "নিচে বসিয়ে জমা দিন।",
    ],
    txLabel: "ট্রানজাকশন আইডি",
    txPlaceholder: (example: string) => `যেমন ${example}`,
    txPickMethod: "আগে একটি পেমেন্ট মেথড বেছে নিন।",
    txRequired: "অনুগ্রহ করে ট্রানজাকশন আইডি লিখুন।",
    txInvalid: (name: string, example: string) =>
      `এটি সঠিক ${name} ট্রানজাকশন আইডির মতো দেখাচ্ছে না। উদাহরণ: ${example}`,
    txHelp: "পেমেন্ট কনফার্মেশন থেকে হুবহু কপি করুন।",
    // Errors
    error: "পেমেন্ট জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
    errNetwork:
      "সার্ভারের সঙ্গে যোগাযোগ করা যাচ্ছে না। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।",
    errTimeout: "অনুরোধ সম্পন্ন হতে অনেক সময় লাগছে। আবার চেষ্টা করুন।",
    errValidation:
      "পেমেন্টের কিছু তথ্য গ্রহণ করা হয়নি। ট্রানজাকশন আইডি দেখে আবার চেষ্টা করুন।",
    errUnauthorized: "আপনার সেশন শেষ হয়ে গেছে। অনুগ্রহ করে আবার লগইন করুন।",
    errForbidden: "এই পেমেন্ট করার অনুমতি আপনার নেই।",
    errRateLimit: "অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করে আবার চেষ্টা করুন।",
    errServer: "আমাদের দিকে একটি সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    // Success popup
    successTitle: "পেমেন্ট জমা হয়েছে",
    successText:
      "আমরা আপনার পেমেন্টের তথ্য পেয়েছি এবং আপনার ইমেলে একটি কনফার্মেশন পাঠিয়েছি। অনুগ্রহ করে আপনার ইমেল চেক করুন।",
    successNote:
      "খুঁজে না পেলে স্প্যাম ফোল্ডার দেখুন। আমরা পেমেন্ট হাতে যাচাই করি, সাধারণত ১৫ মিনিটের মধ্যে।",
    successOk: "বুঝেছি",
  },
};

type Copy = typeof COPY.en;

// One icon per feature, in the same order as the groups above.
const FEATURE_ICONS: React.ReactNode[][] = [
  [<CalendarOutlined />, <BookOutlined />, <TeamOutlined />],
  [<FileTextOutlined />, <BarcodeOutlined />],
  [<FundOutlined />, <RiseOutlined />, <TrophyOutlined />, <BulbOutlined />],
];

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const numberLocale = (lang: Lang) => (lang === "bn" ? "bn-BD" : "en-IN");
const dateLocale = (lang: Lang) => (lang === "bn" ? "bn-BD" : "en-GB");

const formatNumber = (n: number, lang: Lang) =>
  n.toLocaleString(numberLocale(lang));
const formatMoney = (amount: number, lang: Lang) =>
  `৳${formatNumber(amount, lang)}`;

const formatDate = (date: Date, lang: Lang): string =>
  date.toLocaleDateString(dateLocale(lang), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

// 1500 seconds -> "25:00" (Bangla digits in bn mode)
const formatCountdown = (totalSeconds: number, lang: Lang): string => {
  const two = (n: number) =>
    n.toLocaleString(numberLocale(lang), {
      minimumIntegerDigits: 2,
      useGrouping: false,
    });
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${two(m)}:${two(s)}`;
};

const formatDuration = (months: number, lang: Lang): string => {
  const t = COPY[lang];
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  // Pass the raw number as a string so the English plural check works ("1" vs others).
  if (years) parts.push(t.year(years === 1 ? "1" : formatNumber(years, lang)));
  if (rest) parts.push(t.month(rest === 1 ? "1" : formatNumber(rest, lang)));
  return parts.join(" ");
};

// Adds months and keeps the same day (26 Nov -> 26 Apr).
// If the target month is shorter, it falls back to the last day (31 Jan -> 28 Feb).
const addMonths = (from: Date, months: number): Date => {
  const result = new Date(from);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
};

// Safely turns an ISO string (or null) into a valid Date, or null.
const parseDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Pulls a readable message out of an RTK Query error, if the server sent one.
const getServerMessage = (err: unknown): string | undefined => {
  const e = err as { data?: { message?: string } } | undefined;
  return typeof e?.data?.message === "string" && e.data.message.trim()
    ? e.data.message
    : undefined;
};

// Turns any RTK Query error into one clear message for the user.
const resolvePaymentError = (err: unknown, t: Copy): string => {
  const status = (err as { status?: number | string } | undefined)?.status;
  const server = getServerMessage(err);

  switch (status) {
    case "FETCH_ERROR":
      return t.errNetwork;
    case "TIMEOUT_ERROR":
      return t.errTimeout;
    case "PARSING_ERROR":
      return t.errServer;
    case 400:
    case 422:
      return server ?? t.errValidation;
    case 401:
      return t.errUnauthorized;
    case 403:
      return server ?? t.errForbidden;
    case 409:
      // Either the 30 minute block or a Transaction ID that was already used.
      return server ?? t.blockedError;
    case 429:
      return t.errRateLimit;
    default:
      break;
  }

  if (typeof status === "number" && status >= 500) return t.errServer;
  return server ?? t.error;
};

const getInitialLang = (): Lang => {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "en" || saved === "bn") return saved;
  } catch {
    // Storage not available, use the default.
  }
  return "en";
};

/**
 * Counts down to a deadline (ms timestamp) and returns the seconds left.
 * Returns 0 when there is no deadline or the time is over.
 */
const useCountdown = (deadline: number | null): number => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [deadline]);

  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
};

/* -------------------------------------------------------------------------- */
/*  Small components                                                           */
/* -------------------------------------------------------------------------- */

// Colored badge used as the method icon. Swap the inside for an official logo
// image if you have the brand assets.
const BrandBadge: React.FC<{ method: PaymentMethod; size?: number }> = ({
  method,
  size = 22,
}) => (
  <span
    aria-hidden
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: size,
      height: size,
      borderRadius: 6,
      background: METHODS[method].color,
      color: "#fff",
      fontSize: Math.round(size * 0.46),
      fontWeight: 700,
      lineHeight: 1,
      flexShrink: 0,
    }}>
    {METHODS[method].short}
  </span>
);

/* -------------------------------------------------------------------------- */
/*  Component                                                                  */
/* -------------------------------------------------------------------------- */

const Subscription: React.FC = () => {
  const { token } = theme.useToken();

  // Phone layout: cards use the full screen width (no side margin).
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.sm;
  const edgeStyle: React.CSSProperties | undefined = isMobile
    ? { borderRadius: 0, borderLeft: 0, borderRight: 0 }
    : undefined;

  // All hooks must run before any early return.
  const { data, isLoading, error, refetch, fulfilledTimeStamp } =
    useGetLatestPaymentStatusQuery({}, { refetchOnMountOrArgChange: true });

  const {
    data: subData,
    isLoading: subLoading,
    error: subError,
    refetch: refetchSub,
  } = useMySubscriptionStatusQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });

  const [paymentRecorded, { isLoading: paying }] = usePaymentRecordedMutation();

  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [value, setValue] = useState<number | null>(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);

  // Payment form
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [txId, setTxId] = useState("");
  const [txTouched, setTxTouched] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const status: IPaymentStatus | undefined = data?.data;

  /* ---------------------------- Payment lock timer ---------------------------- */

  // Deadline = time the data arrived + remaining seconds from the server.
  const deadline = useMemo(() => {
    if (!status?.isBlocked || !status.remainingSeconds) return null;
    return (fulfilledTimeStamp ?? Date.now()) + status.remainingSeconds * 1000;
  }, [status, fulfilledTimeStamp]);

  const secondsLeft = useCountdown(deadline);
  const isBlocked = secondsLeft > 0;

  // When the timer ends, ask the server again so both sides agree.
  useEffect(() => {
    if (deadline && secondsLeft === 0) {
      refetch();
      refetchSub();
    }
  }, [deadline, secondsLeft, refetch, refetchSub]);

  // If the block starts while the confirm modal is open, close it.
  useEffect(() => {
    if (isBlocked) setConfirmOpen(false);
  }, [isBlocked]);

  /* ------------------------------ Subscription state ------------------------------ */

  const sub: ISubscriptionStatus | undefined = subData?.data;
  const subStart = parseDate(sub?.startOn);
  const subEnd = parseDate(sub?.endOn);

  // Active only if the server says so AND the end date is really in the future.
  const hasActive = Boolean(
    sub?.hasSubscription && subEnd && subEnd.getTime() > Date.now(),
  );
  // Advance purchase: a paid plan is running, so new months start after it ends.
  // A free plan (trial) does not stack, new months start today.
  const isAdvance = hasActive && sub?.plan === "paid";
  const subEndMs = isAdvance && subEnd ? subEnd.getTime() : null;

  const daysLeft =
    hasActive && subEnd
      ? Math.max(0, Math.ceil((subEnd.getTime() - Date.now()) / DAY_MS))
      : 0;
  const isExpiringSoon = hasActive && daysLeft <= EXPIRY_WARNING_DAYS;

  const planProgress = useMemo(() => {
    if (!hasActive || !subStart || !subEnd) return 0;
    const totalMs = subEnd.getTime() - subStart.getTime();
    if (totalMs <= 0) return 0;
    const remainingMs = subEnd.getTime() - Date.now();
    return Math.min(
      100,
      Math.max(0, Math.round((remainingMs / totalMs) * 100)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActive, subStart?.getTime(), subEnd?.getTime()]);

  /* ------------------------------ New purchase ------------------------------ */

  const t = COPY[lang];
  const months = value && value >= MIN_MONTHS ? value : MIN_MONTHS;

  const { total, startsOn, endsOn } = useMemo(() => {
    // Advance: start when the current paid plan ends. Otherwise: start today.
    const start = subEndMs ? new Date(subEndMs) : new Date();
    return {
      total: months * PRICE_PER_MONTH,
      startsOn: start,
      endsOn: addMonths(start, months),
    };
  }, [months, subEndMs]);

  /* ------------------------------ Payment form validation ------------------------------ */

  const txNormalized = normalizeTx(txId);

  const txError: "pick" | "required" | "invalid" | null = useMemo(() => {
    if (!method) return "pick";
    if (!txNormalized) return "required";
    if (!METHODS[method].pattern.test(txNormalized)) return "invalid";
    return null;
  }, [method, txNormalized]);

  const formValid = txError === null;

  const txErrorText =
    txTouched && txError && txError !== "pick" && method
      ? txError === "required"
        ? t.txRequired
        : t.txInvalid(t.methodNames[method], METHODS[method].example)
      : undefined;

  if (error) {
    return <ErrorPage error={error} />;
  }

  const changeLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  };

  const step = (delta: number) =>
    setValue(Math.min(MAX_MONTHS, Math.max(MIN_MONTHS, months + delta)));

  const resetForm = () => {
    setMethod(null);
    setTxId("");
    setTxTouched(false);
    setSubmitError(null);
  };

  const closeConfirm = () => {
    if (paying) return;
    setConfirmOpen(false);
    setSubmitError(null);
  };

  const handleMethodChange = (next: PaymentMethod) => {
    setMethod(next);
    // A Transaction ID from another provider is never valid here, so clear it.
    setTxId("");
    setTxTouched(false);
    setSubmitError(null);
  };

  const handleConfirm = async () => {
    // Safety net: never submit while blocked or already submitting.
    if (isBlocked || paying) return;

    if (!method || !formValid) {
      setTxTouched(true);
      return;
    }

    setSubmitError(null);

    // The dates are for display. The server must calculate the real ones.
    const payload: IPaymentPayload = {
      amount: total,
      month: months,
      status: "paid",
      startOn: startsOn.toISOString(),
      endOn: endsOn.toISOString(),
      txId: txNormalized,
      paymentMethod: method,
    };

    try {
      await paymentRecorded(payload).unwrap();

      setConfirmOpen(false);
      resetForm();
      setSuccessOpen(true);

      // The server now says isBlocked: true, so the timer starts and the button locks.
      await Promise.all([refetch(), refetchSub()]);
    } catch (err) {
      setSubmitError(resolvePaymentError(err, t));
      // Sync the block timer in case the server rejected because of it.
      refetch();
    }
  };

  const latest = status?.latestPayment;
  const showVerified = !isBlocked && latest?.isPayAuthorized === true;
  const showPending =
    !isBlocked &&
    latest?.paymentStatus === "paid" &&
    latest?.isPayAuthorized === false;
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((secondsLeft / BLOCK_TOTAL_SECONDS) * 100)),
  );

  // Payment is disabled while blocked, or until we know the current plan.
  const payDisabled = isBlocked || subLoading || Boolean(subError);

  const selected = method ? METHODS[method] : null;
  const selectedName = method ? t.methodNames[method] : "";
  const steps =
    selected && method
      ? selected.kind === "bank"
        ? t.stepsBank(formatMoney(total, lang), selectedName)
        : t.stepsMobile(formatMoney(total, lang), selectedName)
      : [];

  return (
    <section className="min-h-screen px-0 py-6 sm:px-4 sm:py-14" lang={lang}>
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4 px-4 sm:px-0">
          <div>
            <Title level={2} style={{ marginBottom: 4 }}>
              {t.title}
            </Title>
            <Text type="secondary">{t.subtitle}</Text>
          </div>

          <Space size={8}>
            <GlobalOutlined style={{ color: token.colorTextSecondary }} />
            <Segmented<Lang>
              value={lang}
              onChange={changeLang}
              options={[
                { label: "English", value: "en" },
                { label: "বাংলা", value: "bn" },
              ]}
            />
          </Space>
        </div>

        {/* Current subscription status */}
        <Card
          className="mb-6"
          style={edgeStyle}
          styles={{ body: { padding: isMobile ? 16 : 24 } }}>
          {subLoading ? (
            <Skeleton active paragraph={{ rows: 2 }} />
          ) : subError ? (
            <Alert
              type="error"
              showIcon
              message={t.statusError}
              description={t.statusErrorText}
              action={
                <Button size="small" onClick={() => refetchSub()}>
                  {t.retry}
                </Button>
              }
            />
          ) : hasActive && subEnd ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Space size={10} wrap>
                  <CheckCircleOutlined
                    style={{ color: token.colorSuccess, fontSize: 20 }}
                  />
                  <Text strong style={{ fontSize: 16 }}>
                    {t.statusTitle}
                  </Text>
                  <Tag color="success">{t.statusActive}</Tag>
                  <Tag color={sub?.plan === "paid" ? "blue" : "default"}>
                    {sub?.plan === "paid" ? t.planPaid : t.planFree}
                  </Tag>
                </Space>
                <Text
                  strong
                  style={{
                    color: isExpiringSoon
                      ? token.colorWarning
                      : token.colorSuccess,
                  }}>
                  {t.daysLeft(daysLeft, formatNumber(daysLeft, lang))}
                </Text>
              </div>

              <Progress
                percent={planProgress}
                showInfo={false}
                size="small"
                strokeColor={
                  isExpiringSoon ? token.colorWarning : token.colorSuccess
                }
                style={{ margin: "12px 0 8px" }}
              />

              <div className="flex flex-wrap justify-between gap-x-6 gap-y-1">
                {subStart && (
                  <Text type="secondary">
                    {t.startedOn}: <Text>{formatDate(subStart, lang)}</Text>
                  </Text>
                )}
                <Text type="secondary">
                  {t.validUntil}: <Text strong>{formatDate(subEnd, lang)}</Text>
                </Text>
              </div>

              {isExpiringSoon && (
                <Alert
                  type="warning"
                  showIcon
                  className="mt-4"
                  message={t.expiresSoon(formatNumber(daysLeft, lang))}
                />
              )}
            </div>
          ) : (
            <Alert
              type="info"
              showIcon
              message={<Text strong>{t.statusNone}</Text>}
              description={t.noSubText}
            />
          )}
        </Card>

        {/* Status banners (kept away from the screen edge on phones) */}
        <div className="px-4 sm:px-0">
          {/* Payment lock banner with live countdown */}
          {isBlocked && (
            <Alert
              type="warning"
              showIcon
              icon={<ClockCircleOutlined />}
              className="mb-6"
              message={
                <Text strong>
                  {t.lockTitle}
                  {" · "}
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatCountdown(secondsLeft, lang)}
                  </span>
                </Text>
              }
              description={
                <div>
                  <div>{t.lockText(formatCountdown(secondsLeft, lang))}</div>
                  <Progress
                    percent={progressPercent}
                    showInfo={false}
                    size="small"
                    status="active"
                    style={{ marginTop: 8, marginBottom: 0 }}
                  />
                </div>
              }
            />
          )}

          {/* Last payment still being verified */}
          {showPending && (
            <Alert
              type="info"
              showIcon
              className="mb-6"
              message={t.pendingTitle}
              description={t.pendingText}
            />
          )}

          {/* Last payment verified */}
          {showVerified && (
            <Alert
              type="success"
              showIcon
              className="mb-6"
              message={t.verifiedTitle}
              description={t.verifiedText}
            />
          )}
        </div>

        <Row gutter={[isMobile ? 0 : 24, 24]} align="top">
          {/* Plan details and features */}
          <Col xs={24} lg={12}>
            <Card
              style={edgeStyle}
              styles={{ body: { padding: isMobile ? 16 : 28 } }}>
              <Space direction="vertical" size={4} className="w-full">
                <Space>
                  <Text strong>{t.planName}</Text>
                  <Tag color="blue">{t.onlyPlan}</Tag>
                </Space>
                <div className="flex items-baseline gap-2">
                  <Title level={1} style={{ margin: 0 }}>
                    {formatMoney(PRICE_PER_MONTH, lang)}
                  </Title>
                  <Text type="secondary">{t.perMonth}</Text>
                </div>
                <Paragraph type="secondary" style={{ margin: "8px 0 0" }}>
                  {t.tagline}
                </Paragraph>
              </Space>

              {t.groups.map((group, groupIndex) => (
                <div key={group.title}>
                  <Divider style={{ margin: "24px 0 16px" }} />
                  <Text strong>{group.title}</Text>

                  <Space direction="vertical" size={16} className="mt-4 w-full">
                    {group.items.map((item, itemIndex) => (
                      <div key={item.title} className="flex items-start gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base"
                          style={{
                            background: token.colorPrimaryBg,
                            color: token.colorPrimary,
                          }}>
                          {FEATURE_ICONS[groupIndex][itemIndex]}
                        </span>
                        <div>
                          <Text strong>{item.title}</Text>
                          <br />
                          <Text type="secondary">{item.text}</Text>
                        </div>
                      </div>
                    ))}
                  </Space>
                </div>
              ))}

              <div
                className="mt-6 flex items-start gap-3 rounded-lg px-4 py-3"
                style={{
                  background: token.colorFillAlter,
                  border: `1px solid ${token.colorBorderSecondary}`,
                }}>
                <RobotOutlined
                  style={{ color: token.colorPrimary, marginTop: 4 }}
                />
                <Text type="secondary">{t.dataNote}</Text>
              </div>
            </Card>
          </Col>

          {/* Period, timeline and summary */}
          <Col xs={24} lg={12}>
            <Card
              className="lg:sticky lg:top-6"
              style={edgeStyle}
              styles={{ body: { padding: isMobile ? 16 : 28 } }}>
              <Title level={4} style={{ marginTop: 0, marginBottom: 4 }}>
                {t.periodTitle}
              </Title>
              <Paragraph type="secondary" style={{ marginBottom: 20 }}>
                {t.periodHint(formatNumber(MIN_MONTHS, lang))}
              </Paragraph>

              <Space align="center" size={12} wrap>
                <Space.Compact size="large">
                  <Button
                    icon={<MinusOutlined />}
                    onClick={() => step(-1)}
                    disabled={months <= MIN_MONTHS}
                    aria-label={t.decrease}
                  />
                  <InputNumber
                    value={value}
                    min={MIN_MONTHS}
                    max={MAX_MONTHS}
                    precision={0}
                    controls={false}
                    onChange={setValue}
                    onBlur={() => setValue(months)}
                    style={{ width: 130, textAlign: "center" }}
                    aria-label={t.monthsInput}
                  />
                  <Button
                    icon={<PlusOutlined />}
                    onClick={() => step(1)}
                    disabled={months >= MAX_MONTHS}
                    aria-label={t.increase}
                  />
                </Space.Compact>
                <Text type="secondary">
                  {months === 1 ? t.unitMonth : t.unitMonths}
                </Text>
              </Space>

              {isAdvance && subEnd && (
                <Alert
                  type="info"
                  showIcon
                  className="mt-5"
                  message={t.advanceNote(formatDate(subEnd, lang))}
                />
              )}

              <div
                className="mt-6 rounded-lg px-5 pb-1 pt-5"
                style={{
                  background: token.colorFillAlter,
                  border: `1px solid ${token.colorBorderSecondary}`,
                }}>
                <Timeline
                  items={[
                    {
                      color: "blue",
                      dot: <CalendarOutlined />,
                      children: (
                        <>
                          <Text type="secondary">
                            {isAdvance ? t.startsAfterCurrent : t.startsToday}
                          </Text>
                          <br />
                          <Text strong>{formatDate(startsOn, lang)}</Text>
                        </>
                      ),
                    },
                    {
                      color: "green",
                      dot: <ClockCircleOutlined />,
                      children: (
                        <>
                          <Text type="secondary">
                            {t.expiresAfter(formatDuration(months, lang))}
                          </Text>
                          <br />
                          <Text strong>{formatDate(endsOn, lang)}</Text>
                        </>
                      ),
                    },
                  ]}
                />
              </div>

              <Divider />

              <Descriptions
                column={1}
                size="small"
                colon={false}
                labelStyle={{ color: token.colorTextSecondary }}
                items={[
                  {
                    key: "rate",
                    label: t.pricePerMonthLabel,
                    children: formatMoney(PRICE_PER_MONTH, lang),
                  },
                  {
                    key: "months",
                    label: t.monthsLabel,
                    children: formatNumber(months, lang),
                  },
                ]}
              />

              <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                <Statistic title={t.total} value={formatMoney(total, lang)} />
                <Button
                  type="primary"
                  size="large"
                  icon={<LockOutlined />}
                  loading={isLoading || subLoading}
                  disabled={payDisabled}
                  onClick={() => setConfirmOpen(true)}>
                  {isBlocked
                    ? t.blockedButton(formatCountdown(secondsLeft, lang))
                    : isAdvance
                      ? t.extend
                      : t.continue}
                </Button>
              </div>
            </Card>
          </Col>
        </Row>
      </div>

      {/* Confirm + payment form */}
      <Modal
        title={isAdvance ? t.modalTitleExtend : t.modalTitle}
        open={confirmOpen}
        onCancel={closeConfirm}
        onOk={handleConfirm}
        okText={t.pay(formatMoney(total, lang))}
        okButtonProps={{ disabled: payDisabled || !formValid }}
        cancelText={t.back}
        confirmLoading={paying}
        maskClosable={!paying}
        keyboard={!paying}
        width={540}
        centered
        styles={{ body: { maxHeight: "70vh", overflowY: "auto" } }}>
        <Descriptions
          bordered
          column={1}
          size="small"
          className="mt-4"
          items={[
            { key: "plan", label: t.plan, children: t.planName },
            {
              key: "period",
              label: t.period,
              children: formatDuration(months, lang),
            },
            ...(isAdvance && subEnd
              ? [
                  {
                    key: "current",
                    label: t.currentEnds,
                    children: formatDate(subEnd, lang),
                  },
                ]
              : []),
            {
              key: "start",
              label: isAdvance ? t.extensionStarts : t.starts,
              children: formatDate(startsOn, lang),
            },
            {
              key: "end",
              label: t.expires,
              children: formatDate(endsOn, lang),
            },
            {
              key: "total",
              label: t.total,
              children: <Text strong>{formatMoney(total, lang)}</Text>,
            },
          ]}
        />

        <Divider style={{ margin: "20px 0 16px" }} />

        <Text strong>{t.payTitle}</Text>

        {/* Payment method */}
        <div className="mt-3">
          <Text type="secondary">{t.methodLabel}</Text>
          <Select<PaymentMethod>
            className="mt-1 w-full"
            size="large"
            value={method ?? undefined}
            placeholder={t.methodPlaceholder}
            onChange={handleMethodChange}
            disabled={paying}
            optionLabelProp="label"
            options={METHOD_ORDER.map((m) => ({
              value: m,
              label: (
                <span className="flex items-center gap-2">
                  <BrandBadge method={m} size={20} />
                  {t.methodNames[m]}
                </span>
              ),
            }))}
            aria-label={t.methodLabel}
          />
        </div>

        {/* Instructions for the selected method */}
        {selected && method && (
          <div
            className="mt-4 rounded-lg px-4 py-3"
            style={{
              background: token.colorFillAlter,
              border: `1px solid ${selected.color}`,
            }}>
            <div className="mb-2 flex items-center gap-2">
              <BrandBadge method={method} size={26} />
              <Text strong>{selectedName}</Text>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Text type="secondary">
                {selected.kind === "bank" ? t.accountNumber : t.sendMoneyTo}
              </Text>
              <Text
                strong
                copyable={{ text: selected.number }}
                style={{
                  fontSize: 18,
                  fontVariantNumeric: "tabular-nums",
                  letterSpacing: 0.5,
                }}>
                {selected.number}
              </Text>
            </div>

            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
              <Text type="secondary">{t.amountToSend}</Text>
              <Text strong style={{ color: selected.color, fontSize: 16 }}>
                {formatMoney(total, lang)}
              </Text>
            </div>

            <ol
              className="mb-0 mt-3 pl-5"
              style={{ color: token.colorTextSecondary }}>
              {steps.map((s) => (
                <li key={s} className="mb-1">
                  {s}
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Transaction ID */}
        <div className="mt-4">
          <Text type="secondary">{t.txLabel}</Text>
          <Input
            className="mt-1"
            size="large"
            value={txId}
            maxLength={30}
            allowClear
            autoComplete="off"
            spellCheck={false}
            disabled={!method || paying}
            status={txErrorText ? "error" : undefined}
            placeholder={
              method ? t.txPlaceholder(METHODS[method].example) : t.txPickMethod
            }
            onChange={(e) => {
              setTxId(normalizeTx(e.target.value));
              setSubmitError(null);
            }}
            onBlur={() => setTxTouched(true)}
            onPressEnter={handleConfirm}
            aria-label={t.txLabel}
            aria-invalid={Boolean(txErrorText)}
          />
          <div className="mt-1" style={{ minHeight: 22 }}>
            {txErrorText ? (
              <Text type="danger">{txErrorText}</Text>
            ) : (
              <Text type="secondary">{t.txHelp}</Text>
            )}
          </div>
        </div>

        {/* Server / network error */}
        {submitError && (
          <Alert
            type="error"
            showIcon
            closable
            className="mt-3"
            message={submitError}
            onClose={() => setSubmitError(null)}
          />
        )}

        <Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
          {isAdvance ? t.modalNoteExtend : t.modalNote}
        </Paragraph>
      </Modal>

      {/* Success popup */}
      <Modal
        open={successOpen}
        onCancel={() => setSuccessOpen(false)}
        footer={null}
        centered
        width={460}>
        <Result
          icon={<MailOutlined style={{ color: token.colorPrimary }} />}
          title={t.successTitle}
          subTitle={
            <div>
              <Paragraph style={{ marginBottom: 8 }}>{t.successText}</Paragraph>
              <Text type="secondary">{t.successNote}</Text>
            </div>
          }
          extra={
            <Button type="primary" onClick={() => setSuccessOpen(false)}>
              {t.successOk}
            </Button>
          }
        />
      </Modal>
    </section>
  );
};

export default Subscription;