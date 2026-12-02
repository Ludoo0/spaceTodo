import { QueryTypes } from "sequelize";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import { Item, PushSubscription, sequelize, User } from "@/config/db.ts";
import { env } from "@/config/env";

export interface PushPayload {
  title: string;
  body: string;
  /** Page the notification opens when clicked */
  url: string;
  /** Notifications with the same tag replace each other */
  tag?: string;
}

export const pushEnabled = Boolean(
  env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY,
);

if (pushEnabled && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
  setVapidDetails(
    env.VAPID_SUBJECT,
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );
}

/** Sends a notification to every device of a user. Returns the number of devices reached. */
export async function sendToUser(
  userId: string,
  payload: PushPayload,
): Promise<number> {
  if (!pushEnabled) return 0;
  const subscriptions = await PushSubscription.findAll({ where: { userId } });
  let delivered = 0;
  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12 },
        );
        delivered++;
      } catch (err) {
        // 404/410: the browser dropped this subscription, so forget it
        if (
          err instanceof WebPushError &&
          (err.statusCode === 404 || err.statusCode === 410)
        ) {
          await sub.destroy();
        } else {
          console.error("Push fehlgeschlagen:", err);
        }
      }
    }),
  );
  return delivered;
}

interface DueReminder {
  id: string;
  ownerId: string;
  title: string;
  dueTime: string;
  spaceName: string | null;
}

/**
 * Reminders for tasks whose due date + time (in the owner's time zone) has
 * passed within the last 24 hours and that have not been reminded yet.
 */
async function sendDueReminders() {
  const due = await sequelize.query<DueReminder>(
    `SELECT i.id, i."ownerId", i.title, i."dueTime", s.name AS "spaceName"
       FROM "Item" i
       JOIN "User" u ON u.id = i."ownerId"
       LEFT JOIN "Space" s ON s.id = i."spaceId"
      WHERE i.kind = 'task' AND i.done = false
        AND i."dueDate" IS NOT NULL AND i."dueTime" IS NOT NULL
        AND i."remindedAt" IS NULL
        AND ((i."dueDate" + i."dueTime"::time) AT TIME ZONE u.timezone) <= now()
        AND ((i."dueDate" + i."dueTime"::time) AT TIME ZONE u.timezone) > now() - interval '24 hours'
        AND EXISTS (SELECT 1 FROM "PushSubscription" p WHERE p."userId" = i."ownerId")`,
    { type: QueryTypes.SELECT },
  );

  for (const item of due) {
    // Mark first, so a slow push never leads to a second reminder
    await Item.update({ remindedAt: new Date() }, { where: { id: item.id } });
    await sendToUser(item.ownerId, {
      title: item.title,
      body: [item.dueTime, item.spaceName].filter(Boolean).join(" · "),
      url: "/",
      tag: `item-${item.id}`,
    });
  }
}

/** Local weekday (0 = Sunday), date "YYYY-MM-DD" and time "HH:MM" in a time zone. */
export function localParts(now: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    weekday: weekdays.indexOf(parts.weekday ?? ""),
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** True when the user's weekly review slot is today and its time has passed. */
export function reviewIsDue(
  now: Date,
  user: Pick<
    User,
    | "timezone"
    | "reviewDay"
    | "reviewTime"
    | "lastReviewAt"
    | "lastReviewReminderFor"
  >,
): { due: boolean; slotDate: string } {
  const local = localParts(now, user.timezone);
  const due =
    local.weekday === user.reviewDay &&
    local.time >= user.reviewTime &&
    user.lastReviewReminderFor !== local.date &&
    // skip if the review was already done in the last 12 hours
    !(
      user.lastReviewAt &&
      now.getTime() - user.lastReviewAt.getTime() < 12 * 60 * 60 * 1000
    );
  return { due, slotDate: local.date };
}

async function sendReviewReminders() {
  const now = new Date();
  const users = await User.findAll({
    include: [
      { association: "pushSubscriptions", required: true, attributes: ["id"] },
    ],
  });

  for (const user of users) {
    const { due, slotDate } = reviewIsDue(now, user);
    if (!due) continue;
    await user.update({ lastReviewReminderFor: slotDate });
    const inboxCount = await Item.count({
      where: { ownerId: user.id, kind: "inbox" },
    });
    await sendToUser(user.id, {
      title: "Zeit für die Rückschau",
      body:
        inboxCount === 0
          ? "Dein Eingang ist leer. Ein kurzer Blick über deine Spaces genügt."
          : `${inboxCount} ${inboxCount === 1 ? "Eintrag wartet" : "Einträge warten"} im Eingang.`,
      url: "/review",
      tag: "review",
    });
  }
}

/** Checks every minute for reminders that are due. */
export function startPushScheduler() {
  if (!pushEnabled) {
    console.log("Web Push deaktiviert (VAPID-Schlüssel fehlen)");
    return;
  }
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await sendDueReminders();
      await sendReviewReminders();
    } catch (err) {
      console.error("Fehler im Push-Scheduler:", err);
    } finally {
      running = false;
    }
  };
  setInterval(tick, 60 * 1000);
  void tick();
}
