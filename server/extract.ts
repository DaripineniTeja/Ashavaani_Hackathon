import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { ACTIVITY_CATEGORIES, extractionSchema, type Extraction } from './schemas.js';

// Claude reads the (possibly mis-transcribed, code-switched) visit summary and returns every point as a structured
// activity. Output is an untrusted proposal: it is re-validated with the server's Zod schema and the worker must
// review and explicitly confirm before anything is saved.

const MODEL = 'claude-opus-5-5';

// Schema Claude must fill. Kept JSON-Schema-simple (no numeric bounds); bounds are enforced afterwards.
const claudeActivity = z.object({
  category: z.enum(ACTIVITY_CATEGORIES),
  quantity: z.number().int().describe('How many people/households/items this point covers, exactly as spoken. 1 if not stated.'),
  quantityStated: z.boolean().describe('true only if the worker actually said a number for this point'),
  householdCode: z.string().nullable().describe('Household ID/code if spoken, else null'),
  beneficiaryName: z.string().nullable().describe('Person name as spoken (romanised), else null'),
  date: z.string().nullable().describe('YYYY-MM-DD if a date or relative day was spoken, else null'),
  destination: z.string().nullable().describe('Referral destination if spoken, else null'),
  notes: z.string().nullable().describe('Other details of this point in short plain English, without adding anything not said'),
  sourceText: z.string().describe('The exact words from the transcript this point came from, in the original language/script')
});
const claudeOutput = z.object({ activities: z.array(claudeActivity) });

const SYSTEM = `You turn an ASHA (community health) worker's spoken visit summary into structured documentation.
The text comes from speech recognition in Indian languages (often Hindi, Telugu or English, frequently mixed), so it may contain misheard words, missing punctuation or words in the wrong script.

Rules:
- Capture EVERY distinct point the worker mentioned as its own activity. Never drop a point. If a point fits no category, use OTHER and describe it in notes.
- Never invent facts: no names, numbers, dates, codes, destinations, diagnoses, medicines or outcomes that were not said. Use null when unknown.
- Keep numbers exactly as spoken (number words in any language count). If no number was said, quantity = 1 and quantityStated = false.
- Where speech recognition clearly garbled a common health-visit word (e.g. a near-sound of "vaccination", "pregnant", "referral"), interpret it; if you are not reasonably sure, keep the point as OTHER with the original words in sourceText rather than guessing.
- Record what the worker reported; do not add medical advice or clinical judgement.
- notes are short English; sourceText is copied verbatim from the transcript.
- Category guide: HOUSEHOLD_VISIT (homes visited), MATERNAL_FOLLOW_UP (pregnancy/antenatal), POSTNATAL_FOLLOW_UP (mother/newborn after delivery), CHILD_HEALTH (child check, weight, illness follow-up), IMMUNISATION_CHECK (vaccines/immunisation), NUTRITION (feeding, supplements, anaemia, Anganwadi nutrition), FAMILY_PLANNING_COUNSELLING, COMMUNICABLE_DISEASE_FOLLOW_UP (TB, malaria, dengue, fever surveys etc.), SCREENING (BP, sugar, other screening), HEALTH_AWARENESS (group sessions, education), REFERRAL (sent someone to a facility), OTHER (anything else).`;

// Created on first use so the server starts (in demo mode) when no API key is configured.
let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ timeout: 60_000, maxRetries: 2 }));

export const claudeConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

const INDIVIDUAL = new Set(['MATERNAL_FOLLOW_UP', 'POSTNATAL_FOLLOW_UP', 'CHILD_HEALTH', 'REFERRAL']);
const clip = (value: string | null, max: number) => (value ? value.trim().slice(0, max) || null : null);

type ModelOutput = z.infer<typeof claudeOutput>;

/** Clamp, default and re-validate a model's proposal; flags details the worker must still supply. */
function toExtraction(parsed: ModelOutput, transcript: string, language: string, today: string, confidence: number): Extraction {
  if (!parsed.activities.length) throw new Error('Model returned no activities');
  const activities = parsed.activities.slice(0, 25).map(a => ({
    category: a.category,
    quantity: Math.min(100, Math.max(1, Math.round(a.quantity) || 1)),
    householdCode: clip(a.householdCode, 50),
    beneficiaryName: clip(a.beneficiaryName, 100),
    date: a.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : today,
    destination: clip(a.destination, 120),
    notes: clip([a.notes, a.quantityStated ? null : 'Quantity not stated'].filter(Boolean).join(' · ') || null, 500),
    sourceText: clip(a.sourceText, 500)
  }));
  const missingFields = activities.flatMap((a, i) => [
    INDIVIDUAL.has(a.category) && !a.householdCode && !a.beneficiaryName ? `activities.${i}.householdCode` : '',
    a.category === 'REFERRAL' && !a.destination ? `activities.${i}.destination` : ''
  ]).filter(Boolean);
  return extractionSchema.parse({ language, transcript, activities, missingFields, confidence });
}

const userMessage = (transcript: string, language: string, today: string) => `Today's date: ${today}\nSelected language: ${language}\n\n<transcript>\n${transcript}\n</transcript>`;

export async function extractWithClaude(transcript: string, language: string): Promise<Extraction> {
  const today = new Date().toISOString().slice(0, 10);
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(claudeOutput) },
    system: SYSTEM,
    messages: [{ role: 'user', content: userMessage(transcript, language, today) }]
  });
  if (response.stop_reason === 'refusal') throw new Error('Claude declined to process this transcript');
  if (!response.parsed_output) throw new Error('Claude returned no parseable output');
  return toExtraction(response.parsed_output, transcript, language, today, 0.9);
}

// ---- Free local model via Ollama (runs on the operator's machine; nothing leaves it) ----

export const ollamaConfigured = () => Boolean(process.env.OLLAMA_URL);
const ollamaModel = () => process.env.OLLAMA_MODEL || 'qwen2.5:3b';

// One worked example: small models follow demonstrations far better than long rule lists.
const EXAMPLE_IN = 'आज मैंने 4 घरों का दौरा किया, सुनीता को टीबी की दवा के बारे में याद दिलाया, और एक बच्चे का वजन लिया जो कम था। गाँव में मीटिंग भी की।';
const EXAMPLE_OUT = JSON.stringify({ activities: [
  { category: 'HOUSEHOLD_VISIT', quantity: 4, quantityStated: true, householdCode: null, beneficiaryName: null, date: null, destination: null, notes: 'Visited 4 houses', sourceText: 'आज मैंने 4 घरों का दौरा किया' },
  { category: 'COMMUNICABLE_DISEASE_FOLLOW_UP', quantity: 1, quantityStated: false, householdCode: null, beneficiaryName: 'Sunita', date: null, destination: null, notes: 'Reminded about TB medicine', sourceText: 'सुनीता को टीबी की दवा के बारे में याद दिलाया' },
  { category: 'CHILD_HEALTH', quantity: 1, quantityStated: true, householdCode: null, beneficiaryName: null, date: null, destination: null, notes: 'Weighed a child; weight reported as low', sourceText: 'एक बच्चे का वजन लिया जो कम था' },
  { category: 'HEALTH_AWARENESS', quantity: 1, quantityStated: false, householdCode: null, beneficiaryName: null, date: null, destination: null, notes: 'Held a village meeting', sourceText: 'गाँव में मीटिंग भी की' }
] });

export async function extractWithOllama(transcript: string, language: string): Promise<Extraction> {
  const today = new Date().toISOString().slice(0, 10);
  const response = await fetch(`${process.env.OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(180_000),
    body: JSON.stringify({
      model: ollamaModel(),
      stream: false,
      keep_alive: '30m',
      format: z.toJSONSchema(claudeOutput),
      options: { temperature: 0, num_ctx: 4096 },
      messages: [
        { role: 'system', content: `${SYSTEM}\nReply with JSON only.` },
        { role: 'user', content: userMessage(EXAMPLE_IN, 'hi-IN', today) },
        { role: 'assistant', content: EXAMPLE_OUT },
        { role: 'user', content: userMessage(transcript, language, today) }
      ]
    })
  });
  if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
  const body = await response.json() as { message?: { content?: string } };
  const parsed = claudeOutput.safeParse(JSON.parse(body.message?.content ?? '{}'));
  if (!parsed.success) throw new Error('Ollama output did not match the schema');
  return toExtraction(parsed.data, transcript, language, today, 0.7);
}

const resumeReviewSchema = z.object({ score: z.number().int(), rating: z.enum(['GOOD', 'BETTER', 'NEEDS_REVIEW', 'POOR']), summary: z.string(), strengths: z.array(z.string()).max(5), concerns: z.array(z.string()).max(5) });
export type ResumeReview = z.infer<typeof resumeReviewSchema>;

export async function scoreResumeWithOllama(resumeText: string): Promise<ResumeReview> {
  if (!ollamaConfigured()) throw new Error('Local AI is not configured');
  const response = await fetch(`${process.env.OLLAMA_URL}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(180_000), body: JSON.stringify({ model: ollamaModel(), stream: false, keep_alive: '30m', format: z.toJSONSchema(resumeReviewSchema), options: { temperature: 0, num_ctx: 2048 }, messages: [{ role: 'system', content: 'You are an advisory resume reviewer for a synthetic ASHA worker prototype. Evaluate only role relevance from the resume: education, community or health outreach experience, communication, and Indian-language skills. Do not assess health, diagnose, prescribe, infer protected traits, or make a hiring decision. Never reject a person. Return JSON only. Score 0-100. Use GOOD for 80-100, BETTER for 60-79, NEEDS_REVIEW for 40-59, POOR for 0-39. Keep summary, strengths, and concerns concise and evidence-based.' }, { role: 'user', content: `Review this resume text for ASHA field-work relevance. It is synthetic demo data; missing text means the administrator must review the PDF manually.\n\n<resume>\n${resumeText || '[No readable text extracted from this PDF]'}\n</resume>` }] }) });
  if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
  const body = await response.json() as { message?: { content?: string } };
  const parsed = resumeReviewSchema.parse(JSON.parse(body.message?.content ?? '{}'));
  return { ...parsed, score: Math.min(100, Math.max(0, parsed.score)), summary: parsed.summary.trim().slice(0, 500), strengths: parsed.strengths.map(x => x.trim().slice(0, 180)), concerns: parsed.concerns.map(x => x.trim().slice(0, 180)) };
}
