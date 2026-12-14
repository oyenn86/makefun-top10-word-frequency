// Fastest top-10 word frequency in Node, for 0.8-4 MB of lowercase ASCII.
//
// The trick is never allocating a string per word occurrence. A word of
// up to 12 letters packs exactly into two int32 keys -- five bits per
// letter (a=1 .. z=26) behind a sentinel 1 bit, so the length is part
// of the key -- and occurrences are counted in a hand-rolled
// open-addressing table over typed arrays. Packing is injective, not a
// hash, so planted 32-bit hash-collision pairs and the word
// "constructor" are counted exactly. Words longer than 12 letters are
// rare; those go through a plain Map keyed by the word itself.
//
// Grading reads /input/<id>.in and writes /output/<id>.out; the two
// optional argv overrides exist only for local testing.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const inputDir = process.argv[2] || '/input';
const outputDir = process.argv[3] || '/output';
const listing = readdirSync(inputDir);
const fileName = listing.find((f) => f.endsWith('.in')) || listing[0];
const data = readFileSync(inputDir + '/' + fileName);
const length = data.length;

// Size the table from the input up front: the densest expected case
// (~88k distinct words in 0.77 MB) sits near 0.34 load, and grow()
// doubles if a denser text ever pushes past 0.7.
let capacity = 1024;
while (capacity < 262144 && capacity * 4 < length) capacity <<= 1;
let slotMask = capacity - 1;
let headKeys = new Int32Array(capacity);
let tailKeys = new Int32Array(capacity);
let tallies = new Int32Array(capacity);
let filledSlots = new Int32Array(capacity);
let distinct = 0;
let longWords = null;

function hashOf(head, tail) {
  let h = Math.imul(head, 2654435761) ^ Math.imul(tail, 2246822519);
  h ^= h >>> 15;
  return h;
}

function growTable() {
  const oldHead = headKeys;
  const oldTail = tailKeys;
  const oldTallies = tallies;
  const oldFilled = filledSlots;
  capacity <<= 1;
  slotMask = capacity - 1;
  headKeys = new Int32Array(capacity);
  tailKeys = new Int32Array(capacity);
  tallies = new Int32Array(capacity);
  filledSlots = new Int32Array(capacity);
  for (let j = 0; j < distinct; j++) {
    const from = oldFilled[j];
    const head = oldHead[from];
    const tail = oldTail[from];
    let slot = hashOf(head, tail) & slotMask;
    while (tallies[slot] !== 0) slot = (slot + 1) & slotMask;
    headKeys[slot] = head;
    tailKeys[slot] = tail;
    tallies[slot] = oldTallies[from];
    filledSlots[j] = slot;
  }
}

// Single scan: skip separators, pack each word, bump its tally.
let pos = 0;
while (pos < length) {
  let byte = data[pos];
  if (byte < 97 || byte > 122) {
    pos++;
    continue;
  }
  const wordStart = pos;
  let head = 1;
  let taken = 0;
  while (taken < 6 && pos < length) {
    byte = data[pos];
    if (byte < 97 || byte > 122) break;
    head = (head << 5) | (byte - 96);
    pos++;
    taken++;
  }
  let tail = 1;
  if (taken === 6) {
    taken = 0;
    while (taken < 6 && pos < length) {
      byte = data[pos];
      if (byte < 97 || byte > 122) break;
      tail = (tail << 5) | (byte - 96);
      pos++;
      taken++;
    }
    if (taken === 6 && pos < length && data[pos] >= 97 && data[pos] <= 122) {
      // Thirteenth letter: this word takes the string-keyed path.
      pos++;
      while (pos < length && data[pos] >= 97 && data[pos] <= 122) pos++;
      if (longWords === null) longWords = new Map();
      const word = data.toString('latin1', wordStart, pos);
      longWords.set(word, (longWords.get(word) || 0) + 1);
      continue;
    }
  }
  let slot = hashOf(head, tail) & slotMask;
  for (;;) {
    if (tallies[slot] === 0) {
      headKeys[slot] = head;
      tailKeys[slot] = tail;
      tallies[slot] = 1;
      filledSlots[distinct++] = slot;
      if (distinct * 10 > capacity * 7) growTable();
      break;
    }
    if (headKeys[slot] === head && tailKeys[slot] === tail) {
      tallies[slot]++;
      break;
    }
    slot = (slot + 1) & slotMask;
  }
}

// Only words at or above the 10th-largest count need decoding; the
// threshold comes from a natively sorted copy of every count.
const totalDistinct = distinct + (longWords === null ? 0 : longWords.size);
let threshold = 0;
if (totalDistinct > 10) {
  const everyCount = new Int32Array(totalDistinct);
  for (let j = 0; j < distinct; j++) everyCount[j] = tallies[filledSlots[j]];
  if (longWords !== null) {
    let j = distinct;
    for (const value of longWords.values()) everyCount[j++] = value;
  }
  everyCount.sort();
  threshold = everyCount[totalDistinct - 10];
}

function unpack(head, tail) {
  let word = '';
  let key = tail;
  while (key > 1) {
    word = String.fromCharCode(96 + (key & 31)) + word;
    key >>>= 5;
  }
  key = head;
  while (key > 1) {
    word = String.fromCharCode(96 + (key & 31)) + word;
    key >>>= 5;
  }
  return word;
}

const candidates = [];
for (let j = 0; j < distinct; j++) {
  const slot = filledSlots[j];
  if (tallies[slot] >= threshold) {
    candidates.push([unpack(headKeys[slot], tailKeys[slot]), tallies[slot]]);
  }
}
if (longWords !== null) {
  for (const [word, count] of longWords) {
    if (count >= threshold) candidates.push([word, count]);
  }
}
// Count descending, then word ascending; a tie at rank 10 cuts here.
candidates.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));

let answer = '';
const shown = Math.min(candidates.length, 10);
for (let j = 0; j < shown; j++) answer += candidates[j][0] + ' ' + candidates[j][1] + '\n';

mkdirSync(outputDir, { recursive: true });
writeFileSync(outputDir + '/' + fileName.replace(/\.in$/, '.out'), answer);
