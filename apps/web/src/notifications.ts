/**
 * Reminder delivery is best-effort: the in-app Today agenda is the source of truth.
 * Background notifications vary by platform/PWA install; see docs/operations/reminders.md.
 */

export function notificationSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { Notification?: unknown }).Notification === "function"
  );
}

export function notificationPermission(): NotificationPermission | "unsupported" {
  if (!notificationSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (!notificationSupported()) return "unsupported";
  return Notification.requestPermission();
}

export interface ReminderItem {
  id: string;
  title: string;
  reminderAt: string | null;
}

/** Fire best-effort notifications for due reminders; returns the ids that were notified. */
export function notifyDueReminders(
  items: ReminderItem[],
  now: Date = new Date(),
  limit = 3,
): string[] {
  if (!notificationSupported() || Notification.permission !== "granted") return [];
  const notified: string[] = [];
  for (const item of items) {
    if (notified.length >= limit) break;
    if (!item.reminderAt) continue;
    const at = new Date(item.reminderAt).getTime();
    if (Number.isNaN(at) || at > now.getTime()) continue;
    if (now.getTime() - at > 24 * 60 * 60 * 1000) continue;
    try {
      const notification = new Notification("Mementos reminder", {
        body: item.title,
        tag: `mementos-reminder-${item.id}`,
      });
      void notification;
      notified.push(item.id);
    } catch {
      // Some platforms throw when notifications are unavailable in the current context; safe to ignore.
    }
  }
  return notified;
}
