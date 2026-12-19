// CommonJS on purpose: a .ts file's module system is decided like a .js
// file's, so require() runs this without the ES module loader, which
// measured measurably cheaper at process start than the import form.
const { readdirSync, readFileSync, writeFileSync } = require('node:fs');

// The log is read and written as latin1, so each character is one input
// byte. Every character the three patterns name is ASCII, ASCII bytes
// never occur inside a multi-byte UTF-8 sequence, and bytes >= 0x80 are
// non-word characters just as the decoded non-ASCII characters are, so
// working on bytes gives byte-for-byte the same result as working on the
// decoded text, without paying for UTF-8 decode/encode.

// The email pattern's local-part class [A-Za-z0-9._%+-], indexed by byte
// value. The domain half needs no table: it is matched by the sticky
// pattern below, anchored at each '@'.
const LOCAL = new Uint8Array(256);
for (let c = 48; c <= 57; c++) LOCAL[c] = 1;
for (let c = 65; c <= 90; c++) LOCAL[c] = 1;
for (let c = 97; c <= 122; c++) LOCAL[c] = 1;
LOCAL[46] = 1; // .
LOCAL[95] = 1; // _
LOCAL[37] = 1; // %
LOCAL[43] = 1; // +
LOCAL[45] = 1; // -

// Exactly text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
// '[EMAIL]'), but anchored on '@' instead of trying every position:
// the full pattern backtracks at nearly every offset, while here each
// '@' is settled in one step. For a given '@', the only local part that
// can reach it is the maximal run of local characters ending just
// before it (the greedy local part cannot stop earlier, since the next
// character would not be '@', and cannot cross a non-local character or
// a previous match), so its leftmost start is that run's start, found
// by walking back over the table above. The domain half is then the
// pattern's own tail, stuck to this '@': the sticky match applies the
// same greedy domain run and the same give-back to a final dot with at
// least two letters after it, but in the native regex engine instead
// of a per-character script loop, which measured clearly cheaper on a
// cold start. If the sticky match fails, no match uses this '@' and
// the search moves to the next one; a match starting inside a failed
// domain is still found, since the next '@' scan resumes just past
// this one and the local walk-back may reach into that domain.
const DOMAIN_TAIL = /@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/y;
function redactEmails(text) {
  let pos = 0;
  let last = 0;
  // The output is assembled by concatenation, letting the engine keep it
  // as a rope of slices until the card pass or the write flattens it;
  // collecting the slices in an array and joining copied the whole text
  // an extra time and measured slower, most when emails are dense.
  let out = null;
  for (;;) {
    const at = text.indexOf('@', pos);
    if (at < 0) break;
    let start = at;
    while (start > pos && LOCAL[text.charCodeAt(start - 1)]) start--;
    if (start === at) {
      pos = at + 1;
      continue;
    }
    DOMAIN_TAIL.lastIndex = at;
    const tail = DOMAIN_TAIL.exec(text);
    if (tail === null) {
      pos = at + 1;
      continue;
    }
    const end = at + tail[0].length;
    out = (out === null ? text.slice(0, start) : out + text.slice(last, start)) + '[EMAIL]';
    last = end;
    pos = end;
  }
  if (out === null) return text;
  return out + text.slice(last);
}

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inputDir)[0];

let text = readFileSync(inputDir + '/' + name, 'latin1');
// The three passes, in the brief's order, each on the previous result.
// [\w-] is exactly [A-Za-z0-9_-], and \d\d\d\d with the separator moved
// before groups 2-4 matches the same cards with the same greedy parse as
// (?:\d{4}[- ]?){3}\d{4}; both forms measured faster than the brief's.
// A key needs '_', a card needs a digit: when the trigger is absent the
// pass cannot match, so skipping it is exact. (The email pass already
// skips itself when there is no '@'.)
if (text.includes('_')) {
  text = text.replace(/(?:sk|pk|mfk)_[\w-]{12,}/g, '[KEY]');
}
text = redactEmails(text);
if (/\d/.test(text)) {
  text = text.replace(/\b\d\d\d\d(?:[- ]?\d\d\d\d){3}\b/g, '[CARD]');
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(outputDir + '/' + outName, text, 'latin1');
