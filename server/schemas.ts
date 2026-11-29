import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12).max(128),
  preferredLanguage: z.string().regex(/^[a-z]{2,3}-[A-Z]{2}$/).default('en-IN'),
  resume: z.object({ fileName: z.string().trim().min(1).max(180), fileType: z.string().max(100), fileSize: z.number().int().positive().max(200 * 1024), data: z.string().max(280000) }).optional()
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^\d{6}$/).optional()
});

export const resendVerificationSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export const totpSchema = z.object({ totpCode: z.string().regex(/^\d{6}$/) });
export const profileLanguageSchema = z.object({ preferredLanguage: z.enum(['en-IN', 'hi-IN', 'te-IN']) });
export const adminWorkerStatusSchema = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });
export const adminVisitCancelSchema = z.object({ confirm: z.literal(true) });

export const ACTIVITY_CATEGORIES = ['HOUSEHOLD_VISIT', 'MATERNAL_FOLLOW_UP', 'POSTNATAL_FOLLOW_UP', 'CHILD_HEALTH', 'IMMUNISATION_CHECK', 'NUTRITION', 'FAMILY_PLANNING_COUNSELLING', 'COMMUNICABLE_DISEASE_FOLLOW_UP', 'SCREENING', 'HEALTH_AWARENESS', 'REFERRAL', 'OTHER'] as const;

export const activitySchema = z.object({
  category: z.enum(ACTIVITY_CATEGORIES),
  quantity: z.number().int().positive().max(100),
  householdCode: z.string().max(50).nullable().default(null),
  beneficiaryName: z.string().max(100).nullable().default(null),
  date: z.string().date().nullable().default(null),
  destination: z.string().max(120).nullable().default(null),
  notes: z.string().max(500).nullable().default(null),
  // Verbatim words the activity was extracted from (shown to the worker for review).
  sourceText: z.string().max(500).nullable().default(null)
});

export const extractionSchema = z.object({
  language: z.string().min(2).max(20),
  transcript: z.string().min(1).max(5000),
  activities: z.array(activitySchema).min(1).max(25),
  missingFields: z.array(z.string()).max(20),
  confidence: z.number().min(0).max(1)
});

export type Extraction = z.infer<typeof extractionSchema>;
export type ExtractionInput = z.input<typeof extractionSchema>;

export const confirmVisitSchema = z.object({
  idempotencyKey: z.string().uuid(),
  language: z.string().min(2).max(20),
  transcript: z.string().min(1).max(5000),
  activities: z.array(activitySchema).min(1).max(25),
  explicitConfirmation: z.literal(true)
});
