// The single vocabulary file — every enum a seller might see gets a human label here, once.
// Nothing outside this file should render a raw backend enum, kind, or warning code.

import type { AttentionKind, ChannelKind, HandoffReason, OrderStatus, PlanTier, SellerStatus, SetupStepKey, SuspensionReason } from './types';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'muted' | 'outline' | 'done';

// `chip` is the short form for dense lists; `label` is the full phrase for a detail view.
export const ORDER_STATUS: Record<OrderStatus, { label: string; chip: string; tone: Tone; hint: string }> = {
  DRAFT: { label: 'Not confirmed yet', chip: 'Draft', tone: 'muted', hint: "The buyer hasn't finished ordering." },
  AWAITING_PAYMENT: { label: 'Waiting for payment', chip: 'Waiting for payment', tone: 'neutral', hint: 'Stock is held for this buyer until they pay.' },
  PAID: { label: 'Paid — ready to send', chip: 'To send', tone: 'info', hint: 'Money received. Pack it and send it out.' },
  DISPATCHED: { label: 'Sent', chip: 'Sent', tone: 'outline', hint: 'Sent to the buyer.' },
  DELIVERED: { label: 'Delivered', chip: 'Delivered', tone: 'done', hint: 'Done.' },
  CANCELLED: { label: 'Cancelled', chip: 'Cancelled', tone: 'danger', hint: "This order won't go ahead." },
  EXPIRED: { label: 'Expired', chip: 'Expired', tone: 'danger', hint: "The buyer didn't pay in time. Stock is back." },
};

// How a buyer paid, from Paystack's `channel` on the verified transaction.
const PAYMENT_CHANNEL: Record<string, string> = {
  card: 'Card',
  mobile_money: 'Mobile money',
  bank: 'Bank',
  bank_transfer: 'Bank transfer',
  ussd: 'USSD',
  qr: 'QR code',
  eft: 'EFT',
  apple_pay: 'Apple Pay',
};

export function paymentChannelLabel(channel: string | null): string {
  if (!channel) return 'Paystack';
  return PAYMENT_CHANNEL[channel] ?? channel.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export const SELLER_STATUS: Record<SellerStatus, { label: string; tone: Tone }> = {
  ONBOARDING: { label: 'Setting up', tone: 'warning' },
  LIVE: { label: 'Open for orders', tone: 'success' },
  SUSPENDED: { label: 'Paused', tone: 'danger' },
  DELETED: { label: 'Closed', tone: 'muted' },
};

export const CHANNEL_KIND: Record<ChannelKind, string> = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
};

export function channelFallbackName(kind: ChannelKind): string {
  return kind === 'telegram' ? 'Telegram bot' : 'WhatsApp number';
}

export const HANDOFF_REASON: Record<HandoffReason, string> = {
  PRICE_NEGOTIATION: 'Asking about price',
  COMPLAINT: 'Complaint',
  MONEY_DISPUTE: 'Payment problem',
  OUT_OF_CATALOG: "Asked for something you don't stock",
  UNSUPPORTED_REQUEST: "Bowa can't handle this one",
  GUARDRAIL: 'Needs your approval',
  LOW_CONFIDENCE_MATCH: 'Not sure which product they mean',
  NO_MATCH: "Couldn't find their photo in your products",
  REPLY_FAILED: "Bowa couldn't reply to this buyer",
  TRIAL_ENDED: 'Free trial ended — a buyer needs you',
  SHOP_PAUSED: 'Your shop is paused — a buyer needs you',
};

// Codes returned by GET /catalog/items's `warnings` array.
export const CATALOG_WARNING: Record<string, string> = {
  VISION_CANDIDATE_CAP_EXCEEDED:
    'Photo matching currently checks 6 of your products at a time. Buyers can still order everything by name — we\'re working on lifting this.',
};

// The vision pipeline's "not ready" state, shown on a catalog item.
export const PHOTO_PROCESSING = {
  label: 'Photo still processing',
  hint: "Buyers can't match this product by photo yet. Usually under a minute.",
};

export const STOCK_LOST_ALERT = 'Paid, but you marked this size sold out. Sort this with the buyer.';

// --- Admin (the Shoply team's console) ---

export const PLAN_NAME: Record<PlanTier, string> = { starter: 'Starter', growth: 'Growth', pro: 'Pro', scale: 'Scale' };

// Mirrors PLANS in backend/src/config/plans.ts (and the landing page's pricing) — change them together.
// Money is in pesewas.
export const PLAN_DETAILS: Record<PlanTier, { priceMinor: number; orders: number; chats: number; orderOverageMinor: number; chatOverageMinor: number }> = {
  starter: { priceMinor: 40_000, orders: 40, chats: 240, orderOverageMinor: 1_200, chatOverageMinor: 150 },
  growth: { priceMinor: 100_000, orders: 120, chats: 720, orderOverageMinor: 1_000, chatOverageMinor: 150 },
  pro: { priceMinor: 225_000, orders: 300, chats: 1_500, orderOverageMinor: 900, chatOverageMinor: 150 },
  scale: { priceMinor: 420_000, orders: 600, chats: 3_000, orderOverageMinor: 840, chatOverageMinor: 150 },
};

export const SUSPENSION_REASON: Record<SuspensionReason, string> = {
  UNPAID_INVOICE: 'Payment failed',
  POLICY_VIOLATION: 'Misuse or abuse',
  SELLER_REQUEST: 'Seller asked to pause',
  OTHER: 'Other',
};

export const SETUP_STEP: Record<SetupStepKey, string> = {
  profile: 'Shop profile',
  channel: 'Chat app connected',
  owner: 'Owner linked',
  catalog: 'Products added',
  payout: 'Payout set',
  activated: 'Live',
};

export const ATTENTION: Record<AttentionKind, { label: string; tone: Tone }> = {
  TRIAL_LIMIT_REACHED: { label: 'Trial limit reached', tone: 'danger' },
  WHATSAPP_REQUESTED: { label: 'Asked for WhatsApp', tone: 'warning' },
  TRIAL_ENDING: { label: 'Trial ending', tone: 'warning' },
  STUCK_IN_SETUP: { label: 'Stuck in setup', tone: 'warning' },
  OVER_PLAN: { label: 'Over plan', tone: 'danger' },
};

/** What a shop sells, as a short list to pick from. */
export const SHOP_CATEGORIES = ['Fashion and clothing', 'Shoes and bags', 'Beauty and hair', 'Jewellery and accessories', 'Food and drinks', 'Electronics and phones', 'Home and living', 'Health and wellness', 'Kids and baby', 'Art and crafts', 'Other'] as const;
