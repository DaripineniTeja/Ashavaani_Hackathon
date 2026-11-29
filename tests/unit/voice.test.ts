import { describe, expect, it } from 'vitest';
import { extractDemo, nextClarification } from '../../server/voice.js';

describe('deterministic voice extraction', () => {
  it('preserves quantities and creates multiple activities', () => {
    const result = extractDemo('Today I visited five houses, checked two children vaccination records, followed up with a pregnant woman and referred one person to the health centre.');
    expect(result.activities.map(a => a.category)).toEqual(['HOUSEHOLD_VISIT', 'IMMUNISATION_CHECK', 'MATERNAL_FOLLOW_UP', 'REFERRAL']);
    expect(result.activities[0].quantity).toBe(5);
    expect(result.activities[1].quantity).toBe(2);
    expect(result.activities[3].destination).toBe('Health centre');
  });
  it('preserves unknowns and asks one concise question', () => {
    const result = extractDemo('Visited one house.');
    expect(result.activities[0].householdCode).toBeNull();
    expect(nextClarification(result)).toBe('Which household or beneficiary was involved?');
  });
  it('handles a Telugu-English fixture', () => {
    const result = extractDemo('Today ఐదు ఇళ్ల visit చేశాను and వ్యాక్సిన్ records checked', 'te-IN');
    expect(result.language).toBe('te-IN');
    expect(result.activities.length).toBeGreaterThanOrEqual(2);
    expect(result.activities[0].quantity).toBe(5);
  });
  it('parses Hindi number words from dictated speech', () => {
    const result = extractDemo('आज मैंने पाँच घरों का दौरा किया, दो बच्चों का टीका जांचा और एक गर्भवती महिला से मिली', 'hi-IN');
    expect(result.activities.map(a => [a.category, a.quantity])).toEqual([['HOUSEHOLD_VISIT', 5], ['IMMUNISATION_CHECK', 2], ['MATERNAL_FOLLOW_UP', 1]]);
  });
  it('parses Telugu number words and native-script digits', () => {
    const result = extractDemo('ఈరోజు ౩ ఇళ్లకు వెళ్ళాను, రెండు పిల్లలకు టీకా చూశాను', 'te-IN');
    expect(result.activities.map(a => [a.category, a.quantity])).toEqual([['HOUSEHOLD_VISIT', 3], ['IMMUNISATION_CHECK', 2]]);
  });
  it('falls back to quantity 1 (for worker review) when no number is spoken', () => {
    expect(extractDemo('Visited houses in the village').activities[0].quantity).toBe(1);
  });
});
