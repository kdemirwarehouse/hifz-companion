import { deleteReminder, getReminderKey, putReminder } from './api.ts';
import type { Item, Lang } from './state.ts';

export type Support = 'yes' | 'install' | 'no';

/** iPhones allow notifications only for apps added to the home screen. */
export function support(): Support {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'yes';
  return /iPhone|iPad/.test(navigator.userAgent) ? 'install' : 'no';
}

/** How many reviews fall on each day. The server needs no more than this. */
export function dueDays(items: Item[], today: string): Record<string, number> {
  const days: Record<string, number> = {};
  for (const { status, due } of items) {
    if (status !== 'memorized' || due === null) continue;
    const day = due < today ? today : due;
    days[day] = (days[day] ?? 0) + 1;
  }
  return days;
}

async function subscribe(key: string): Promise<PushSubscription> {
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: key };
  try {
    return await pushManager.subscribe(options);
  } catch (error) {
    // Subscribed with an earlier key: that one can no longer be reached.
    const old = await pushManager.getSubscription();
    if (!old) throw error;
    await old.unsubscribe();
    return pushManager.subscribe(options);
  }
}

export interface Reminder {
  /** Minutes since midnight. */
  time: number;
  lang: Lang;
  days: Record<string, number>;
}

/** Tells the server when to remind this device, and on which days. */
export async function saveReminder(reminder: Reminder, closing = false) {
  const { pushManager } = await navigator.serviceWorker.ready;
  const subscription =
    (await pushManager.getSubscription()) ?? (await subscribe(await getReminderKey()));
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  await putReminder({ ...reminder, zone, subscription: subscription.toJSON() }, closing);
}

/** Asks for permission, then turns reminders on. Answers false if they are not allowed. */
export async function startReminder(reminder: Reminder): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  await subscribe(await getReminderKey());
  await saveReminder(reminder);
  return true;
}

export async function stopReminder() {
  const { pushManager } = await navigator.serviceWorker.ready;
  const subscription = await pushManager.getSubscription();
  if (!subscription) return;
  // Without the subscription nothing arrives, even if the server cannot be told now.
  await subscription.unsubscribe();
  await deleteReminder(subscription.endpoint).catch(() => {});
}
