const decodePdfString = (value: string) => value.replace(/\\([\\()nrt])/g, (_, code: string) => ({ '\\': '\\', '(': '(', ')': ')', n: '\n', r: '\r', t: '\t' }[code] ?? code));

/** Extracts readable literal text from simple text-based PDFs without adding a PDF dependency. */
export function textFromPdfBase64(base64: string) {
  const pdf = Buffer.from(base64, 'base64').toString('latin1');
  const chunks: string[] = [];
  for (const match of pdf.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) chunks.push(decodePdfString(match[1]));
  for (const match of pdf.matchAll(/\[((?:\\.|[^\]])*)\]\s*TJ/g)) for (const text of match[1].matchAll(/\(((?:\\.|[^\\)])*)\)/g)) chunks.push(decodePdfString(text[1]));
  return chunks.join(' ').replace(/\s+/g, ' ').trim().slice(0, 12000);
}
