import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { PushSubscription } from "@/config/db.ts";
import { env } from "@/config/env";
import { requestMessages } from "@/i18n.ts";
import { requireAuth } from "@/middleware/requireAuth";
import { pushEnabled, sendToUser } from "@/push/push.ts";
import {
  pushSubscriptionSchema,
  pushUnsubscribeSchema,
  returnValidationError,
} from "@/validation/schemas.ts";

const router = Router();
router.use(requireAuth);

// Tells the frontend whether push is set up and which key to subscribe with
router.get("/config", (_req, res) => {
  res.json({
    enabled: pushEnabled,
    publicKey: pushEnabled ? env.VAPID_PUBLIC_KEY : null,
  });
});

router.post("/subscribe", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });
  if (!pushEnabled) {
    return res
      .status(503)
      .json({ error: requestMessages(req).errors.pushDisabled });
  }

  const parsed = pushSubscriptionSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const { endpoint, keys } = parsed.data;
  const userAgent = req.get("user-agent")?.slice(0, 512) ?? null;

  const existing = await PushSubscription.findOne({ where: { endpoint } });
  if (existing) {
    await existing.update({
      userId,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent,
    });
  } else {
    await PushSubscription.create({
      id: uuidv4(),
      userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent,
    });
  }
  res.status(201).json({ ok: true });
});

router.post("/unsubscribe", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const parsed = pushUnsubscribeSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  await PushSubscription.destroy({
    where: { userId, endpoint: parsed.data.endpoint },
  });
  res.status(204).end();
});

router.post("/test", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const delivered = await sendToUser(userId, {
    title: "SpaceTodo",
    body: requestMessages(req).push.test,
    url: "/settings",
    tag: "test",
  });
  res.json({ delivered });
});

export default router;
