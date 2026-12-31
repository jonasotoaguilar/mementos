---
title: Reminder delivery
owner: mementos
sources: [apps/web/src/notifications.ts, packages/domain/src/planning.ts]
verified: 0000000
status: current
---
The in-app Today agenda (`GET /api/v1/today`) is the source of truth for reminders: tasks with `reminderAt` due today appear in the Reminders plate and due tasks/events appear in Tasks/Events.

Browser notifications are best-effort and opt-in (Settings → Enable browser reminders):
- Requires secure context and `Notification.permission === "granted"`.
- `notifyDueReminders` fires up to 3 notifications for reminders due within the last 24h, tagged by task id to avoid duplicates.
- Availability varies across PWA installs, Android/iOS browsers and private network origins; no background push or service-worker push is promised. Missing permission or platform support silently skips notifications while the in-app agenda remains complete.
