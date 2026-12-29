// Encoding check for the card source. Run with: node tests/js/check-encoding.mjs [file...]
// Also exercised by the card tests (tests/js/card.test.mjs).
//
// The file must be valid UTF-8 without BOM, with LF line endings, and must not
// contain invisible or ambiguous characters written as real characters:
// bidirectional controls, zero-width characters, combining marks, C0/C1
// controls other than \n and \t, or non-standard spaces. Write those as \uXXXX.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RULES = [
  [/[\uFEFF]/u, "byte order mark"],
  [/[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/u, "bidirectional control character"],
  [/[\u200B-\u200D\u2060]/u, "zero-width character"],
  [/[\u0300-\u036F]/u, "combining mark"],
  [/\r/u, "carriage return (CRLF line ending?)"],
  [/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/u, "control character"],
  [/[\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/u, "non-standard space or line separator"]
];

/** Returns a list of problems ("line:col U+XXXX reason"); empty when the bytes are fine. */
export function checkEncoding(bytes) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.from(bytes));
  } catch (e) {
    return ["invalid UTF-8: " + e.message];
  }
  const problems = [];
  let line = 1, col = 1;
  for (const ch of text) {
    const rule = RULES.find((r) => r[0].test(ch));
    if (rule) problems.push(line + ":" + col + " U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0") + " " + rule[1]);
    if (ch === "\n") { line++; col = 1; } else col++;
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let failed = false;
  for (const f of process.argv.slice(2)) {
    const problems = checkEncoding(readFileSync(f));
    for (const p of problems) console.error(f + ":" + p);
    failed = failed || problems.length > 0;
  }
  process.exit(failed ? 1 : 0);
}
