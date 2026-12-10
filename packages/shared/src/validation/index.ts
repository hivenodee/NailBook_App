import { z } from "zod";

// ─── Provider ──────────────────────────────────────────────

export const createProviderSchema = z.object({
  businessName: z.string().min(1).max(100),
  slug: z
    .string()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers, and hyphens"),
  bio: z.string().max(1500).optional(),
  locationAddress: z.string().max(200).optional(),
  locationLat: z.number().min(-90).max(90).optional(),
  locationLng: z.number().min(-180).max(180).optional(),
  instagramUrl: z.string().url().optional().or(z.literal("")),
  tiktokUrl: z.string().url().optional().or(z.literal("")),
  category: z.enum(["NAILS", "HAIR", "ESTHETICS", "BROWS_LASHES", "MASSAGE", "OTHER"]).optional(),
});

export const updateProviderSchema = createProviderSchema.partial();

// ─── Service ───────────────────────────────────────────────

export const createServiceSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  // Free-text group shown on the public page, e.g. "Sew ins".
  category: z.string().max(40).optional(),
  priceInCents: z.number().int().min(0),
  durationMinutes: z.number().int().min(15).max(480),
  depositType: z.enum(["NONE", "FLAT", "PERCENT"]).default("NONE"),
  depositValue: z.number().int().min(0).default(0),
});

export const updateServiceSchema = createServiceSchema.partial();

// ─── Availability ──────────────────────────────────────────

export const availabilityRuleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:mm format"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:mm format"),
  isActive: z.boolean().default(true),
});

export const timeOffSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  reason: z.string().max(200).optional(),
});

// ─── Booking ───────────────────────────────────────────────

export const createBookingSchema = z.object({
  serviceId: z.string().cuid(),
  startTime: z.string().datetime(),
  // For web bookings without auth
  clientName: z.string().min(1).max(100).optional(),
  clientEmail: z.string().email().optional(),
  clientPhone: z.string().max(20).optional(),
  // Optional inspiration photo
  inspirationUrl: z.string().url().optional(),
  // Selected add-ons
  addOnIds: z.array(z.string().cuid()).max(20).optional(),
  paymentMethod: z.enum([
    "CARD",
    "APPLE_PAY",
    "GOOGLE_PAY",
    "CASH_APP_PAY",
    "CASH",
  ]),
  // Optional coupon code
  couponCode: z.string().max(50).optional(),
  // Intake form responses
  intakeResponses: z.array(z.object({
    questionId: z.string().cuid(),
    answer: z.string().max(5000),
  })).optional(),
  // Recurring booking
  recurrence: z.object({
    frequency: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY"]),
    count: z.number().int().min(2).max(12),
  }).optional(),
});

// ─── AddOn Group ──────────────────────────────────────────

export const createAddOnGroupSchema = z.object({
  name: z.string().min(1).max(100),
  sortOrder: z.number().int().min(0).default(0),
  rule: z.enum(["OPTIONAL", "EXACTLY_ONE", "AT_LEAST_ONE"]).default("OPTIONAL"),
});

// ─── AddOn ─────────────────────────────────────────────────

export const createAddOnSchema = z.object({
  name: z.string().min(1).max(100),
  priceInCents: z.number().int().min(0),
  durationMinutes: z.number().int().min(0).max(120).default(0),
  groupId: z.string().cuid().optional(),
  isMandatory: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});

// ─── Message ───────────────────────────────────────────────

export const sendMessageSchema = z.object({
  threadId: z.string().cuid(),
  body: z.string().min(1).max(2000),
});

// ─── Feedback ──────────────────────────────────────────────

export const submitFeedbackSchema = z.object({
  appointmentId: z.string().cuid(),
  rating: z.number().int().min(1).max(5).optional(),
  body: z.string().min(1).max(2000),
});

// ─── Coupon ───────────────────────────────────────────────

export const createCouponSchema = z.object({
  code: z.string().min(1).max(50),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.number().int().min(1),
  expiresAt: z.string().datetime().optional(),
  maxUses: z.number().int().min(1).optional(),
  serviceIds: z.array(z.string().cuid()).optional(),
});

// ─── Waitlist ──────────────────────────────────────────────

export const joinWaitlistSchema = z.object({
  serviceId: z.string().min(1),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetTime: z.string().datetime().optional(),
  timePreference: z.enum(["ANY", "MORNING", "AFTERNOON", "EVENING"]).default("ANY"),
  clientName: z.string().min(1).max(100),
  clientEmail: z.string().email(),
  clientPhone: z.string().max(20).optional(),
});

// ─── Provider Settings ─────────────────────────────────────

export const providerSettingsSchema = z.object({
  acceptsCard: z.boolean().optional(),
  acceptsApplePay: z.boolean().optional(),
  acceptsGooglePay: z.boolean().optional(),
  acceptsCashAppPay: z.boolean().optional(),
  acceptsCash: z.boolean().optional(),
  instantBook: z.boolean().optional(),
  requireInspirationPhoto: z.boolean().optional(),
  arrivalGraceMinutes: z.number().int().min(0).max(60).optional(),
  cancellationHours: z.number().int().min(0).max(168).optional(),
  noShowFeePercent: z.number().int().min(0).max(100).optional(),
  bufferMinutes: z.number().int().min(0).max(60).optional(),
});

// ─── Intake Questions ─────────────────────────────────────

export const createIntakeQuestionSchema = z.object({
  label: z.string().min(1).max(300),
  type: z.enum(["TEXT", "SELECT", "CHECKBOX"]),
  options: z.array(z.string().min(1).max(100)).max(20).optional(),
  isRequired: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});

export const updateIntakeQuestionSchema = createIntakeQuestionSchema.partial();

// ─── Push Tokens ──────────────────────────────────────────

export const registerPushTokenSchema = z.object({
  token: z.string().min(1),
  platform: z.enum(["IOS", "ANDROID", "WEB"]),
});

// ─── Reminder Settings ────────────────────────────────────

export const updateReminderSettingsSchema = z.object({
  settings: z.array(z.object({
    hoursBefore: z.number().int().min(1).max(168),
    channels: z.array(z.enum(["EMAIL", "SMS", "PUSH"])).min(1),
    enabled: z.boolean(),
  })).min(1).max(5),
});

// ─── Provider Search / Discovery ─────────────────────────

export const providerSearchSchema = z.object({
  category: z.enum(["NAILS", "HAIR", "ESTHETICS", "BROWS_LASHES", "MASSAGE", "OTHER"]).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusMiles: z.coerce.number().min(1).max(100).default(25),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});
