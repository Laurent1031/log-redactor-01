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

// Character classes of the email pattern, indexed by byte value.
const LOCAL = new Uint8Array(256); // [A-Za-z0-9._%+-]
const DOMAIN = new Uint8Array(256); // [A-Za-z0-9.-]
const LETTER = new Uint8Array(256); // [A-Za-z]
for (let c = 48; c <= 57; c++) {
  LOCAL[c] = 1;
  DOMAIN[c] = 1;
}
for (let c = 65; c <= 90; c++) {
  LOCAL[c] = 1;
  DOMAIN[c] = 1;
  LETTER[c] = 1;
}
for (let c = 97; c <= 122; c++) {
  LOCAL[c] = 1;
  DOMAIN[c] = 1;
  LETTER[c] = 1;
}
LOCAL[46] = 1; // .
LOCAL[95] = 1; // _
LOCAL[37] = 1; // %
LOCAL[43] = 1; // +
LOCAL[45] = 1; // -
DOMAIN[46] = 1; // .
DOMAIN[45] = 1; // -

// Exactly text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
// '[EMAIL]'), but anchored on '@' instead of trying every position.
// For a given '@', the only local part that can reach it is the maximal
// run of local characters ending just before it (the pattern's greedy
// local part cannot stop earlier, since the next character would not be
// '@', and cannot cross a non-local character or a previous match), and
// its leftmost start is that run's start. The greedy domain part then
// gives back characters until a dot followed by at least two letters
// ends the match, i.e. the last such dot inside the maximal domain run,
// with the letter run after it taken whole. If no such dot exists, no
// match uses this '@' at all, and the search moves to the next one.
function redactEmails(text) {
  const n = text.length;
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
    const domainStart = at + 1;
    let dot = -1;
    for (let i = domainStart; i < n; i++) {
      const c = text.charCodeAt(i);
      if (!DOMAIN[c]) break;
      if (
        c === 46 &&
        i > domainStart &&
        LETTER[text.charCodeAt(i + 1)] &&
        LETTER[text.charCodeAt(i + 2)]
      ) {
        dot = i;
      }
    }
    if (dot < 0) {
      pos = at + 1;
      continue;
    }
    let end = dot + 1;
    while (end < n && LETTER[text.charCodeAt(end)]) end++;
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
