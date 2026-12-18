import { useEffect, useState } from 'react';

// Who is signed in (tutors only; students never need an account), shared by every component
// that asks, and refreshed after signing in or out.
let current = null;
const listeners = new Set();

let pending = null;
let requestVersion = 0;

function load({ fresh = false } = {}) {
  if (pending && !fresh) return pending;
  const version = ++requestVersion;
  // Publish only the latest request. An initial anonymous lookup must not overwrite
  // a newer sign-in or sign-out response that completed first.
  const request = Promise.resolve().then(async () => {
    let next;
    try {
      const res = await fetch('/api/me', { cache: 'no-store' });
      next = res.ok ? await res.json() : { tutor: null, signIn: null };
    } catch {
      next = { tutor: null, signIn: null };
    }
    if (version !== requestVersion) return pending || current;
    current = next;
    listeners.forEach((listener) => listener(current));
    return current;
  }).finally(() => {
    if (pending === request) pending = null;
  });
  pending = request;
  return request;
}

export const refreshAccount = () => load({ fresh: true });

export async function signOut() {
  await fetch('/auth/logout', { method: 'POST' }).catch(() => {});
  return refreshAccount();
}

export function useAccount() {
  const [state, setState] = useState(current);
  useEffect(() => {
    listeners.add(setState);
    // A shared refresh may finish between render and subscribing. Catch up to it.
    if (current) setState(current);
    else load();
    return () => listeners.delete(setState);
  }, []);
  return {
    loading: !state,
    tutor: state?.tutor || null,
    googleClientId: state?.signIn?.google || null,
    lesson: state?.lesson || { ok: true }, // may this person start a lesson now? { ok, reason }
  };
}

// Whether a tutor's account has access (the owner, free access, or a past plan still current).
export const hasAccess = (tutor) => Boolean(tutor?.access?.ok);

// Stripe's billing page, where a tutor with a past plan sees receipts or cancels. Returns an
// error message, or navigates away. (The app is free: there's no checkout to open.)
async function openStripe(path) {
  const res = await fetch(path, { method: 'POST' }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (res?.ok && data?.url) {
    window.location.assign(data.url);
    return null;
  }
  return data?.error || 'Billing is not available right now. Please try again.';
}
export const openBilling = () => openStripe('/api/billing/portal');
