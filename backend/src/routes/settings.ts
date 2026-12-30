import { Router } from "express";
import { User } from "@/config/db.ts";
import { requireAuth } from "@/middleware/requireAuth";
import {
  returnValidationError,
  updateSettingsSchema,
} from "@/validation/schemas.ts";

const router = Router();
router.use(requireAuth);

function toSettings(user: User) {
  return {
    reviewDay: user.reviewDay,
    reviewTime: user.reviewTime,
    timezone: user.timezone,
    language: user.language,
    lastReviewAt: user.lastReviewAt,
  };
}

router.get("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const user = await User.findByPk(userId);
  if (!user) return res.status(401).json({ error: "unauthenticated" });
  res.json(toSettings(user));
});

router.patch("/", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const user = await User.findByPk(userId);
  if (!user) return res.status(401).json({ error: "unauthenticated" });

  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) return returnValidationError(res, parsed.error);
  const { reviewDay, reviewTime, timezone, language } = parsed.data;

  await user.update({
    ...(reviewDay !== undefined ? { reviewDay } : {}),
    ...(reviewTime !== undefined ? { reviewTime } : {}),
    ...(timezone !== undefined ? { timezone } : {}),
    ...(language !== undefined ? { language } : {}),
  });
  res.json(toSettings(user));
});

// Marks the weekly review as done
router.post("/review-complete", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ error: "unauthenticated" });

  const user = await User.findByPk(userId);
  if (!user) return res.status(401).json({ error: "unauthenticated" });

  await user.update({ lastReviewAt: new Date() });
  res.json(toSettings(user));
});

export default router;
