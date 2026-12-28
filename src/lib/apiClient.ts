import type { AdminOverview, AdminShopDetail, AdminShopRow, AdminUsageReport, Bank, CatalogImage, CatalogItem, ChannelSummary, ConversationMode, ChatsRepliedToday, FeedConversation, FeedHandoff, FeedOrder, NewVariantInput, OnboardingState, PlanTier, SellerProfile, SellerStatus, SuspensionReason, TranscriptMessage, UsageSummary } from './types';

export const DEFAULT_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000';

export const SESSION_EXPIRED_EVENT = 'shoply:session-expired';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${DEFAULT_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    // A 401 on a seller route means the session is no longer valid (password changed elsewhere,
    // account closed). Tell useSessionToken so every page drops back to the login screen instead of
    // sitting on an error. Admin calls are excluded: they carry a different kind of token and
    // handle their own 401 (see app/admin/page.tsx). Wrong-password errors are 400s, not 401s.
    if (response.status === 401 && !path.startsWith('/admin') && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    throw await parseError(response);
  }

  return response.json() as Promise<T>;
}

// No Content-Type header — the browser sets multipart/form-data with the correct boundary itself.
// The backend reads a JSON "payload" field before a "file" field, so callers must append payload first.
async function requestMultipart<T>(token: string, path: string, formData: FormData, method: 'POST' = 'POST'): Promise<T> {
  const response = await fetch(`${DEFAULT_BASE_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
    throw new ApiError(body?.error ?? 'UNKNOWN', body?.message ?? `Request failed (${response.status})`, response.status);
  }

  return response.json() as Promise<T>;
}

export function getOrders(token: string, status?: string, limit?: number): Promise<{ orders: FeedOrder[] }> {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (limit) params.set('limit', String(limit));
  const query = params.size > 0 ? `?${params.toString()}` : '';
  return request(token, `/feed/orders${query}`);
}

export function getConversationMessages(token: string, conversationId: string): Promise<{ messages: TranscriptMessage[]; mode: ConversationMode; buyer: { name: string; channel: 'whatsapp' | 'telegram' } }> {
  return request(token, `/feed/conversations/${encodeURIComponent(conversationId)}/messages`);
}

/** The chats you have taken over. */
export function getTakenOverConversations(token: string): Promise<{ conversations: FeedConversation[] }> {
  return request(token, '/feed/conversations');
}

export function takeoverConversation(token: string, conversationId: string): Promise<{ outcome: string }> {
  return request(token, `/feed/conversations/${encodeURIComponent(conversationId)}/takeover`, { method: 'POST' });
}

export function handBackConversation(token: string, conversationId: string): Promise<{ outcome: string }> {
  return request(token, `/feed/conversations/${encodeURIComponent(conversationId)}/handback`, { method: 'POST' });
}

/** Your own message to the buyer, while you have the chat taken over. */
export function sendSellerMessage(token: string, conversationId: string, text: string): Promise<{ outcome: string }> {
  return request(token, `/feed/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export function getChatsRepliedToday(token: string): Promise<{ chatsReplied: ChatsRepliedToday }> {
  return request(token, '/feed/stats/today');
}

export function getHandoffs(token: string, status?: string): Promise<{ handoffs: FeedHandoff[] }> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(token, `/feed/handoffs${query}`);
}

export function answerHandoff(token: string, handoffId: string, reply: string): Promise<{ outcome: string }> {
  return request(token, `/feed/handoffs/${handoffId}/answer`, {
    method: 'POST',
    body: JSON.stringify({ reply }),
  });
}

// `line` says which item of a several-item order to hide; a one-item order needs none.
export function markSoldOut(token: string, orderId: string, line?: number): Promise<{ outcome: string }> {
  return request(token, `/feed/orders/${orderId}/sold-out`, {
    method: 'POST',
    ...(line === undefined ? {} : { body: JSON.stringify({ line }) }),
  });
}

export function dispatchOrder(token: string, orderId: string): Promise<{ order: FeedOrder }> {
  return request(token, `/feed/orders/${orderId}/dispatch`, { method: 'POST' });
}

export function deliverOrder(token: string, orderId: string): Promise<{ order: FeedOrder }> {
  return request(token, `/feed/orders/${orderId}/deliver`, { method: 'POST' });
}

// --- Accounts ------------------------------------------------------------
// Calls a seller makes with no session yet. Login and the signup-confirmation link hand back the
// sessionToken that is this device's session from then on. Signup itself does not: it only sends
// the confirmation email.

export interface AuthResult {
  sessionToken: string;
  seller: { id: string; shopName: string; status: SellerStatus };
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${DEFAULT_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await parseError(response);
  return response.json();
}

/** Always the same answer, whether or not the email already has an account: "check your inbox". */
export function signupSeller(input: { email: string; password: string; shopName: string }): Promise<{ ok: true; message: string }> {
  return postJson('/auth/signup', input);
}

/**
 * Spends the link from a confirmation email. The signup link also returns the new shop's first
 * session (`sessionToken`); the link from the reminder banner or an address change only confirms.
 */
export function verifyEmail(token: string): Promise<{ ok: true; alreadyVerified: boolean } & Partial<AuthResult>> {
  return postJson('/auth/verify-email', { token });
}

/** Always succeeds with the same answer, so it never reveals which emails have an account. */
export function forgotPassword(email: string): Promise<{ ok: true; message: string }> {
  return postJson('/auth/forgot-password', { email });
}

/** Signs every device out. It does not sign this one in: the person signs in with the new password. */
export function resetPassword(token: string, newPassword: string): Promise<{ ok: true }> {
  return postJson('/auth/reset-password', { token, newPassword });
}

export function resendVerification(token: string): Promise<{ alreadyVerified: boolean }> {
  return request(token, '/me/verify-email/resend', { method: 'POST' });
}

export function loginSeller(input: { email: string; password: string }): Promise<AuthResult> {
  return postJson('/auth/login', input);
}

/** Ends this device's session on the server. Never fails loudly: an already-dead session is fine. */
export async function logout(token: string): Promise<void> {
  await fetch(`${DEFAULT_BASE_URL}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
}

export interface DeviceSession {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

export function listDevices(token: string): Promise<{ sessions: DeviceSession[] }> {
  return request(token, '/me/sessions');
}

export function signOutDevice(token: string, sessionId: string): Promise<{ ok: boolean }> {
  return request(token, `/me/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
}

/** Signs out every other device (this one stays signed in). */
export function signOutOtherDevices(token: string): Promise<{ signedOutDevices: number }> {
  return request(token, '/me/sessions/revoke-all', { method: 'POST', body: JSON.stringify({}) });
}

/** A one-time pass for opening the live feed: EventSource cannot send headers, so the URL carries this instead of the session. */
export function getFeedTicket(token: string): Promise<{ ticket: string; expiresInSeconds: number }> {
  return request(token, '/feed/sse-ticket', { method: 'POST' });
}

// --- Onboarding ---------------------------------------------------------

// --- Admin (the Shoply team's side — separate account type, see backend/src/routes/admin.route.ts) ---

async function parseError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
  return new ApiError(body?.error ?? 'UNKNOWN', body?.message ?? `Request failed (${response.status})`, response.status);
}

/** Ends this browser's admin session on the server. Never fails loudly: an already-dead session is fine. */
export async function adminLogout(adminToken: string): Promise<void> {
  await fetch(`${DEFAULT_BASE_URL}/admin/logout`, { method: 'POST', headers: { Authorization: `Bearer ${adminToken}` } });
}

export async function adminLogin(email: string, password: string): Promise<{ sessionToken: string; email: string }> {
  const response = await fetch(`${DEFAULT_BASE_URL}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw await parseError(response);
  return response.json();
}

// The team connects a seller's WhatsApp number on their behalf; the result carries the link the
// seller opens on their own phone to start receiving alerts there.
export function connectSellerWhatsApp(
  adminToken: string,
  sellerId: string,
  input: { phoneNumberId: string; wabaId: string; accessToken: string },
): Promise<{ routingId: string; displayName: string | null; ownerBindingUrl: string | null }> {
  return request(adminToken, `/admin/sellers/${encodeURIComponent(sellerId)}/channels/whatsapp`, { method: 'POST', body: JSON.stringify(input) });
}

export function listAdminSellers(adminToken: string): Promise<{ sellers: AdminShopRow[] }> {
  return request(adminToken, '/admin/sellers');
}

export function getAdminOverview(adminToken: string, period?: string): Promise<AdminOverview> {
  return request(adminToken, `/admin/overview${period ? `?period=${encodeURIComponent(period)}` : ''}`);
}

/** A 30-minute read-only session for looking at a shop as its owner would. */
export function adminViewAsShop(adminToken: string, sellerId: string, reason?: string): Promise<{ sessionToken: string; expiresAt: string }> {
  return request(adminToken, `/admin/sellers/${encodeURIComponent(sellerId)}/view-as`, { method: 'POST', body: JSON.stringify({ reason }) });
}

export function getAdminShop(adminToken: string, sellerId: string): Promise<AdminShopDetail> {
  return request(adminToken, `/admin/sellers/${encodeURIComponent(sellerId)}`);
}

export function getAdminUsage(adminToken: string, period?: string): Promise<AdminUsageReport> {
  return request(adminToken, `/admin/usage${period ? `?period=${encodeURIComponent(period)}` : ''}`);
}

// Pauses a shop (a reason is required) or reinstates it. notifySeller also tells the seller.
export function setAdminShopStatus(
  adminToken: string,
  sellerId: string,
  input: { status: 'SUSPENDED'; reason: SuspensionReason; note?: string; notifySeller?: boolean } | { status: 'LIVE'; reason?: string; notifySeller?: boolean },
): Promise<{ sellerId: string; status: SellerStatus }> {
  return request(adminToken, `/admin/sellers/${encodeURIComponent(sellerId)}/status`, { method: 'PATCH', body: JSON.stringify(input) });
}

// Puts a shop on a plan, or back on the free trial with null.
export function setAdminShopPlan(adminToken: string, sellerId: string, tier: PlanTier | null, reason?: string): Promise<{ sellerId: string; plan: PlanTier | null }> {
  return request(adminToken, `/admin/sellers/${encodeURIComponent(sellerId)}/plan`, { method: 'PATCH', body: JSON.stringify({ tier, reason }) });
}

// A fresh 30-minute link for the seller to link their own phone to an unlinked chat app.
export function refreshAdminOwnerBinding(adminToken: string, sellerId: string, routingId: string): Promise<ChannelSummary> {
  return request(adminToken, `/admin/sellers/${encodeURIComponent(sellerId)}/channels/${encodeURIComponent(routingId)}/owner-binding`, { method: 'POST' });
}

export function getOnboardingState(token: string): Promise<OnboardingState> {
  return request(token, '/onboarding/state');
}

export function activateSeller(token: string): Promise<{ status: SellerStatus; active: boolean }> {
  return request(token, '/onboarding/activate', { method: 'POST' });
}

export function getMe(token: string): Promise<SellerProfile> {
  return request(token, '/me');
}

export function updateProfile(
  token: string,
  patch: { shopName?: string; shopDescription?: string; phone?: string; location?: string; category?: string; email?: string; currentPassword?: string },
): Promise<{ id: string; shopName: string; email: string | null; emailVerified: boolean; shopDescription: string }> {
  return request(token, '/me', { method: 'PATCH', body: JSON.stringify(patch) });
}

// Changing the password signs every other device out; this device keeps its session.
export function changePassword(token: string, input: { currentPassword: string; newPassword: string }): Promise<{ signedOutDevices: number }> {
  return request(token, '/me/password', { method: 'POST', body: JSON.stringify(input) });
}

export function deleteAccount(token: string, password: string): Promise<{ deleted: boolean }> {
  return request(token, '/me', { method: 'DELETE', body: JSON.stringify({ password }) });
}

export function listChannels(token: string): Promise<{ channels: ChannelSummary[] }> {
  return request(token, '/me/channels');
}

export function connectTelegramChannel(token: string, botToken: string): Promise<{ channel: ChannelSummary }> {
  return request(token, '/me/channels/telegram', { method: 'POST', body: JSON.stringify({ botToken }) });
}

// Asks the Shoply team to connect the seller's WhatsApp number (team-assisted for now).
export function requestWhatsAppConnection(token: string): Promise<{ whatsappRequestedAt: string }> {
  return request(token, '/me/channels/whatsapp/request', { method: 'POST' });
}

// Sends a message to the seller's own chat on that channel, so they can see alerts will reach them.
export function sendTestAlert(token: string, routingId: string): Promise<{ sent: boolean }> {
  return request(token, `/me/channels/${encodeURIComponent(routingId)}/test`, { method: 'POST' });
}

export function refreshOwnerBinding(token: string, routingId: string): Promise<{ channel: ChannelSummary }> {
  return request(token, `/me/channels/${encodeURIComponent(routingId)}/owner-binding`, { method: 'POST' });
}

export function disconnectChannel(token: string, routingId: string): Promise<{ deleted: boolean }> {
  return request(token, `/me/channels/${encodeURIComponent(routingId)}`, { method: 'DELETE' });
}

export function listBanks(token: string): Promise<{ banks: Bank[] }> {
  return request(token, '/me/payout/banks');
}

export type SavedPayout = { configured: false } | { configured: true; businessName: string; bankCode: string; accountNumber: string; accountName: string | null };

/** What the seller saved earlier, to show the payout form filled in. */
export function getPayout(token: string): Promise<SavedPayout> {
  return request(token, '/me/payout');
}

export function createPayout(
  token: string,
  input: { businessName: string; bankCode: string; accountNumber: string },
): Promise<{ subaccountCode: string; accountName: string | null }> {
  return request(token, '/me/payout', { method: 'POST', body: JSON.stringify(input) });
}

// --- Catalog -------------------------------------------------------------

export function listCatalogItems(token: string): Promise<{ items: CatalogItem[]; warnings: string[] }> {
  return request(token, '/catalog/items');
}

export interface NewItemInput {
  name: string;
  description: string;
  basePriceMajor: number;
  variants: NewVariantInput[];
  image: File;
}

export function createCatalogItem(
  token: string,
  input: NewItemInput,
): Promise<{ item: CatalogItem; visionReady: boolean; warnings: string[] }> {
  const formData = new FormData();
  formData.append(
    'payload',
    JSON.stringify({ name: input.name, description: input.description, basePriceMajor: input.basePriceMajor, variants: input.variants }),
  );
  formData.append('file', input.image);
  return requestMultipart(token, '/catalog/items', formData);
}

export function updateCatalogItem(
  token: string,
  itemId: string,
  patch: { name?: string; description?: string; basePriceMajor?: number; available?: boolean },
): Promise<{ item: CatalogItem; warnings?: string[] }> {
  return request(token, `/catalog/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

/** Soft delete: hides the item from buyers and from the catalog; past orders are unaffected. */
export function deleteCatalogItem(token: string, itemId: string): Promise<{ deleted: boolean }> {
  return request(token, `/catalog/items/${itemId}`, { method: 'DELETE' });
}

export function addCatalogVariant(token: string, itemId: string, input: NewVariantInput): Promise<{ item: CatalogItem }> {
  return request(token, `/catalog/items/${itemId}/variants`, { method: 'POST', body: JSON.stringify(input) });
}

export function setVariantStock(
  token: string,
  itemId: string,
  variantId: string,
  input: { delta?: number; set?: number },
): Promise<{ item: CatalogItem }> {
  return request(token, `/catalog/items/${itemId}/variants/${variantId}/stock`, { method: 'POST', body: JSON.stringify(input) });
}

export function updateCatalogVariant(
  token: string,
  itemId: string,
  variantId: string,
  patch: { color?: string; multicolor?: boolean; size?: string; priceMajor?: number | null; sku?: string | null },
): Promise<{ item: CatalogItem }> {
  return request(token, `/catalog/items/${itemId}/variants/${variantId}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export function depleteVariant(token: string, itemId: string, variantId: string): Promise<{ item: CatalogItem }> {
  return request(token, `/catalog/items/${itemId}/variants/${variantId}`, { method: 'DELETE' });
}

export function addCatalogImage(
  token: string,
  itemId: string,
  file: File,
): Promise<{ image: CatalogImage; visionReady: boolean; warning: string | null }> {
  const formData = new FormData();
  formData.append('file', file);
  return requestMultipart(token, `/catalog/items/${itemId}/images`, formData);
}

export function deleteCatalogImage(token: string, itemId: string, r2Key: string): Promise<{ deleted: boolean }> {
  return request(token, `/catalog/items/${itemId}/images/${encodeURIComponent(r2Key)}`, { method: 'DELETE' });
}

export function setPrimaryCatalogImage(token: string, itemId: string, r2Key: string): Promise<{ image: CatalogImage }> {
  return request(token, `/catalog/items/${itemId}/images/${encodeURIComponent(r2Key)}/primary`, { method: 'POST' });
}

// Notifications (web push). The browser needs `publicKey` to subscribe; `enabled` is false when the
// server has no push keys configured, in which case alerts only arrive as chat messages.
export interface PushStatus {
  enabled: boolean;
  publicKey: string | null;
  subscriptions: number;
  /** Whether alerts are also sent to the seller's own WhatsApp/Telegram. */
  chatAlerts: boolean;
}

/** `null` goes back to the server's default. */
export function setChatAlerts(token: string, chat: boolean | null): Promise<{ chatAlerts: boolean }> {
  return request(token, '/me/alert-prefs', { method: 'PATCH', body: JSON.stringify({ chat }) });
}

export function getPushStatus(token: string): Promise<PushStatus> {
  return request(token, '/me/push');
}

export function savePushSubscription(token: string, subscription: PushSubscriptionJSON): Promise<{ subscribed: boolean }> {
  return request(token, '/me/push-subscriptions', {
    method: 'POST',
    body: JSON.stringify({ endpoint: subscription.endpoint, keys: subscription.keys }),
  });
}

export function removePushSubscription(token: string, endpoint: string): Promise<{ unsubscribed: boolean }> {
  return request(token, '/me/push-subscriptions/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint }) });
}

export function sendTestPush(token: string): Promise<{ delivered: number }> {
  return request(token, '/me/push-subscriptions/test', { method: 'POST' });
}

// This month's orders and buyer chats against the shop's plan. Shown to the seller; nothing is billed from it.
export function getUsage(token: string): Promise<UsageSummary> {
  return request(token, '/me/usage');
}
