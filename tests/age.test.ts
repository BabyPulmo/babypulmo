import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAgeMonths } from "../lib/whisper";

test("reads an age with its unit", () => {
  for (const [text, months] of [
    ["8 months", 8], ["৮ মাস", 8], ["৮মাস", 8], ["বয়স আট মাস", 8], ["ছয় মাসের", 6], ["8 mas", 8],
    ["2 years", 24], ["২ বছর", 24], ["tin bochor", 36], ["doy bochor", 24], ["দেড় বছর", 18], ["আড়াই বছর", 30],
    ["1 year 6 months", 18], ["এক বছর দুই মাস", 14], ["7 years", 84],
    ["বয়স ২০ দিন", 0], ["age 6 weeks", 1], ["0 months", 0]
  ] as const) {
    assert.equal(parseAgeMonths(text), months, text);
  }
});

test("does not guess an age", () => {
  for (const text of [
    "8", "৫", "", "doctor", "একটু কাশি আছে", "amar bacchar boyos ekhon koto", "3 days", "৩ দিন ধরে কাশি",
    "২ মাস ধরে কাশি", "cough for 2 months", "40 years", "মাস"
  ]) {
    assert.equal(parseAgeMonths(text), null, text);
  }
});
