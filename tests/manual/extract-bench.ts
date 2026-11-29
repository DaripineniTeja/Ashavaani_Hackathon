// Manual benchmark: runs the local-AI extractor on multilingual visit summaries and prints what it found.
// Usage: OLLAMA_URL=http://localhost:11434 npx tsx tests/manual/extract-bench.ts
import { extractWithOllama } from '../../server/extract.js';

const cases: { lang: string; text: string; expect: string[] }[] = [
  { lang: 'en-IN', text: 'Today I visited six houses. Gave iron tablets to two pregnant women. Lakshmi in house 12 has fever for three days so I referred her to the PHC. Also counselled one couple on family planning and did BP check for four elders.',
    expect: ['HOUSEHOLD_VISIT×6', 'MATERNAL/NUTRITION×2', 'REFERRAL Lakshmi PHC', 'FAMILY_PLANNING×1', 'SCREENING×4'] },
  { lang: 'hi-IN', text: 'आज मैंने पाँच घरों का दौरा किया। तीन बच्चों को टीका लगवाया। रानी जो सात महीने की गर्भवती है उसका चेकअप किया। एक बूढ़े आदमी को खांसी दो हफ्ते से है, उसे टीबी जांच के लिए अस्पताल भेजा।',
    expect: ['HOUSEHOLD_VISIT×5', 'IMMUNISATION×3', 'MATERNAL Rani', 'REFERRAL/COMMUNICABLE TB hospital'] },
  { lang: 'te-IN', text: 'ఈరోజు నేను ఎనిమిది ఇళ్లకు వెళ్ళాను. ఇద్దరు పిల్లలకు టీకాలు వేయించాను. సరిత గర్భిణి, ఆమెకు ఐరన్ మాత్రలు ఇచ్చాను. ఒక బాబు బరువు తక్కువగా ఉంది, అంగన్వాడీకి పంపించాను.',
    expect: ['HOUSEHOLD_VISIT×8', 'IMMUNISATION×2', 'MATERNAL/NUTRITION Saritha', 'CHILD_HEALTH/NUTRITION/REFERRAL Anganwadi'] },
  { lang: 'te-IN', text: 'Today 5 houses visit chesanu, two children ki vaccination ichanu, oka pregnant lady ni PHC ki refer chesanu, village lo health awareness meeting kuda pettanu.',
    expect: ['HOUSEHOLD_VISIT×5', 'IMMUNISATION×2', 'REFERRAL PHC', 'HEALTH_AWARENESS'] }
];

for (const c of cases) {
  const t = Date.now();
  try {
    const r = await extractWithOllama(c.text, c.lang);
    console.log(`\n[${c.lang}] ${((Date.now() - t) / 1000).toFixed(1)}s  expected: ${c.expect.join(' | ')}`);
    for (const a of r.activities) console.log(`  - ${a.category} ×${a.quantity}${a.beneficiaryName ? ` name=${a.beneficiaryName}` : ''}${a.destination ? ` → ${a.destination}` : ''}${a.notes ? `  (${a.notes})` : ''}`);
  } catch (e) { console.log(`\n[${c.lang}] FAILED: ${e instanceof Error ? e.message : e}`); }
}
