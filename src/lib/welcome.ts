import { MIN_SHOP_DESCRIPTION } from './checklist';
import type { ChannelSummary, OnboardingState, SellerProfile } from './types';

// The onboarding wizard's steps, in order. Item comes first on purpose: it needs nothing from
// outside the app and is the step that makes the shop feel real. Connecting a chat app is the
// hardest step, so it comes once the seller has something to sell.
export const WIZARD_STEPS = [
  { id: 'item', title: 'Your first product' },
  { id: 'details', title: 'About your shop' },
  { id: 'chat', title: 'Connect your chat app' },
  { id: 'install', title: 'Install the app' },
  { id: 'alerts', title: 'Get alerts' },
  { id: 'payout', title: 'Payment details' },
  { id: 'test', title: 'Share your shop' },
  { id: 'open', title: 'Open your shop' },
] as const;

export const STEP = { item: 0, details: 1, chat: 2, install: 3, alerts: 4, payout: 5, test: 6, open: 7 } as const;

export interface WizardProgress {
  item: boolean;
  details: boolean;
  chat: boolean;
  payout: boolean;
}

/**
 * Completion is derived from the data itself, never stored, so the wizard resumes in the right
 * place after a refresh, a different phone, or a login days later.
 * - item: the backend's own readiness check says there is a sellable item (stock + a photo it can match).
 * - chat: a channel is switched on. The seller's own chat does not need linking: alerts arrive in the app.
 */
export function wizardProgress(state: OnboardingState, profile: SellerProfile, channels: ChannelSummary[]): WizardProgress {
  return {
    item: !state.blockers.some((b) => b.startsWith('Add at least one available item')),
    details: profile.shopName.trim().length > 0 && profile.shopDescription.trim().length >= MIN_SHOP_DESCRIPTION,
    chat: channels.some((c) => c.active),
    payout: state.payoutConfigured,
  };
}

/** The step to open on: the first of item/details/chat/payout not done yet (alerts is optional, never resumed to), else the test step. */
export function firstIncompleteStep(done: WizardProgress): number {
  if (!done.item) return STEP.item;
  if (!done.details) return STEP.details;
  if (!done.chat) return STEP.chat;
  if (!done.payout) return STEP.payout;
  return STEP.test;
}

/** Which wizard step fixes a backend activation blocker (they are matched by their opening words, as in lib/checklist.ts). */
export function stepForBlocker(blocker: string): number {
  if (blocker.startsWith('Connect at least one channel')) return STEP.chat;
  if (blocker.startsWith('Add at least one available item')) return STEP.item;
  if (blocker.startsWith('Add your payout details')) return STEP.payout;
  return STEP.details; // shop name / description
}
