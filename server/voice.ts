import { extractionSchema, type Extraction, type ExtractionInput } from './schemas.js';

// English, Hindi and Telugu number words 1–10 (longer variants first so alternation matches them before prefixes).
const numberWords: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ఒకటి': 1, 'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10
};
const N = `(\\d+|${Object.keys(numberWords).sort((a, b) => b.length - a.length).join('|')})`;
const near = (nouns: string) => new RegExp(`${N}\\s+(?:${nouns})`, 'i');

// Speech engines may emit native-script digits (०-९, ౦-౯); normalise them to ASCII.
const normaliseDigits = (text: string) => text.replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966)).replace(/[౦-౯]/g, d => String(d.charCodeAt(0) - 0xc66));

function quantity(text: string, pattern: RegExp, fallback = 1) {
  const match = text.match(pattern);
  if (!match?.[1]) return fallback;
  return Number(match[1]) || numberWords[match[1].toLowerCase()] || fallback;
}

export function extractDemo(transcript: string, language = 'en-IN'): Extraction {
  const t = normaliseDigits(transcript.toLowerCase());
  const activities: ExtractionInput['activities'] = [];
  if (/house|home|घर|ఇళ్ల|ఇళ్ళ|ఇంటి/.test(t)) activities.push({ category: 'HOUSEHOLD_VISIT', quantity: quantity(t, near('houses?|homes?|घरों|घर|ఇళ్లకు|ఇళ్లు|ఇళ్ల|ఇళ్ళు|ఇళ్ళ')), householdCode: null, beneficiaryName: null, date: new Date().toISOString().slice(0, 10), destination: null, notes: null });
  if (/vaccin|immuni|टीका|वैक्सीन|వ్యాక్సిన్|టీకా/.test(t)) activities.push({ category: 'IMMUNISATION_CHECK', quantity: quantity(t, near('children|kids|बच्चों|बच्चे|పిల్లలకు|పిల్లలు|పిల్లల')), householdCode: null, beneficiaryName: null, date: new Date().toISOString().slice(0, 10), destination: null, notes: null });
  if (/pregnan|antenatal|गर्भवती|గర్భిణి/.test(t)) activities.push({ category: 'MATERNAL_FOLLOW_UP', quantity: 1, householdCode: null, beneficiaryName: null, date: new Date().toISOString().slice(0, 10), destination: null, notes: null });
  if (/refer|रेफर|రిఫర్/.test(t)) activities.push({ category: 'REFERRAL', quantity: quantity(t, new RegExp(`(?:referred?|refer)\\s+${N}`, 'i')), householdCode: null, beneficiaryName: null, date: new Date().toISOString().slice(0, 10), destination: /health cent(?:re|er)|phc|स्वास्थ्य केंद्र|ఆరోగ్య కేంద్రం/.test(t) ? 'Health centre' : null, notes: null });
  if (!activities.length) activities.push({ category: 'OTHER', quantity: 1, householdCode: null, beneficiaryName: null, date: null, destination: null, notes: 'Could not classify automatically. Read the original words and edit this point.', sourceText: transcript.slice(0, 500) });
  const missingFields = activities.flatMap((a, i) => [!a.householdCode ? `activities.${i}.householdCode` : '', a.category === 'REFERRAL' && !a.destination ? `activities.${i}.destination` : '']).filter(Boolean);
  return extractionSchema.parse({ language, transcript, activities, missingFields, confidence: 0.82 });
}

export const nextClarification = (extraction: Extraction) => {
  const field = extraction.missingFields[0];
  if (!field) return null;
  if (field.endsWith('householdCode')) return 'Which household or beneficiary was involved?';
  if (field.endsWith('destination')) return 'What was the referral destination?';
  return 'Please provide the missing detail.';
};
