import type { Response } from "express";
import { z } from "zod";
import { LANGUAGES } from "@/i18n.ts";
import { RECURRENCE_PATTERN, type Recurrence } from "@/services/recurrence.ts";

export const createSpaceSchema = z.object({
  name: z.string().min(1).trim(),
  color: z
    .string()
    .regex(/^#[0-9A-F]{6}$/i)
    .default("#3E7C6B"),
  icon: z.string().default("folder"),
});

export const updateSpaceSchema = z
  .object({
    name: z.string().min(1).trim().optional(),
    color: z
      .string()
      .regex(/^#[0-9A-F]{6}$/i)
      .optional(),
    icon: z.string().optional(),
    position: z.number().int().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Atleast one field must be provided",
  });

const dateSchema = z.iso.date();
const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format HH:MM");

// Links may point to web pages or Obsidian notes; anything else (e.g.
// "javascript:") is refused, because the frontend renders it as a link.
const LINK_PROTOCOLS = new Set(["http:", "https:", "obsidian:"]);
export const linkSchema = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    try {
      return LINK_PROTOCOLS.has(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Only http(s) or obsidian:// links");

// The pattern guarantees the type; a plain string schema keeps the pattern
// visible to MCP clients.
export const recurrenceSchema = z
  .string()
  .regex(
    RECURRENCE_PATTERN,
    'Allowed: daily, weekdays, weekly, monthly or e.g. "3-months"',
  ) as unknown as z.ZodType<Recurrence>;

export const itemKindSchema = z.enum(["inbox", "task", "someday", "note"]);

export const createItemSchema = z.object({
  title: z.string().trim().min(1).max(2000),
  body: z.string().max(20000).nullable().optional(),
  link: linkSchema.nullable().optional(),
  kind: itemKindSchema.default("inbox"),
  spaceId: z.string().nullable().optional(),
  dueDate: dateSchema.nullable().optional(),
  dueTime: timeSchema.nullable().optional(),
  recurrence: recurrenceSchema.nullable().optional(),
});

export const updateItemSchema = z
  .object({
    title: z.string().trim().min(1).max(2000).optional(),
    body: z.string().max(20000).nullable().optional(),
    link: linkSchema.nullable().optional(),
    kind: itemKindSchema.optional(),
    spaceId: z.string().nullable().optional(),
    done: z.boolean().optional(),
    priority: z.boolean().optional(),
    position: z.number().int().optional(),
    dueDate: dateSchema.nullable().optional(),
    dueTime: timeSchema.nullable().optional(),
    recurrence: recurrenceSchema.nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Atleast one field must be provided",
  });

export const todayQuerySchema = z.object({
  date: dateSchema,
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
});

export const timezoneSchema = z.string().refine((tz) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, "Unknown time zone");

export const updateSettingsSchema = z
  .object({
    reviewDay: z.number().int().min(0).max(6).optional(),
    reviewTime: timeSchema.optional(),
    timezone: timezoneSchema.optional(),
    language: z.enum(LANGUAGES).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Atleast one field must be provided",
  });

export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(2000),
  keys: z.object({
    p256dh: z.string().min(1).max(255),
    auth: z.string().min(1).max(255),
  }),
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().min(1).max(2000),
});

const rightsSchema = z.object({ read: z.boolean(), write: z.boolean() });

export const accessSchema = z.object({
  mode: z.enum(["all", "selected"]),
  inbox: rightsSchema,
  spaces: z
    .array(rightsSchema.extend({ id: z.string().min(1).max(255) }))
    .max(1000),
});

const requestTokenSchema = z.string().min(1).max(10_000);

// Allowing needs an explicit choice of the spaces; there is no default.
export const decideConnectionSchema = z.discriminatedUnion("allow", [
  z.object({ allow: z.literal(false), request: requestTokenSchema }),
  z.object({
    allow: z.literal(true),
    request: requestTokenSchema,
    scope: z.enum(["read", "write"]).default("read"),
    access: accessSchema,
  }),
]);

export const listItemsQuerySchema = z.object({
  kind: itemKindSchema.optional(),
  spaceId: z.string().optional(),
});

const formatZodError = (e: z.ZodError) => {
  return e.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
};

export const returnValidationError = (res: Response, e: z.ZodError) => {
  return res.status(400).json({ errors: formatZodError(e) });
};
