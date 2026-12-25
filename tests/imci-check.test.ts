// Safety tests for the WHO IMCI-based check. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { COUGH_THRESHOLD, summarizeCoughScores } from "../lib/cough-detector";
import { decideImciCheck, signsForAge } from "../lib/imci-check";

const AGES = Array.from({ length: 60 }, (_, i) => i);

test("any danger sign means hospital now, at every age and breathing rate", () => {
  for (const ageMonths of AGES)
    for (const { id } of signsForAge(ageMonths))
      for (const breathsPerMin of [null, 30, 70])
        assert.equal(decideImciCheck({ ageMonths, breathsPerMin, dangerSigns: [id] }).level, "hospital_now");
});

test("home care needs age 2 months or more, a plausible count below the WHO limit and no signs", () => {
  for (const ageMonths of AGES)
    for (const breathsPerMin of [null, 0, 14, ...Array.from({ length: 136 }, (_, i) => i + 15), 151, NaN]) {
      const limit = ageMonths < 12 ? 50 : 40;
      const safe = ageMonths >= 2 && breathsPerMin !== null && breathsPerMin >= 15 && breathsPerMin < limit;
      const d = decideImciCheck({ ageMonths, breathsPerMin, dangerSigns: [] });
      assert.equal(d.level === "home_care", safe, `${ageMonths} mo at ${breathsPerMin}`);
      assert.equal(d.mustEscalate, !safe);
    }
});

test("fast breathing: hospital under 2 months, health worker today from 2 months", () => {
  for (const [ageMonths, limit, level] of [
    [1, 60, "hospital_now"], [2, 50, "health_worker_today"], [11, 50, "health_worker_today"],
    [12, 40, "health_worker_today"], [59, 40, "health_worker_today"]
  ] as const) {
    const d = decideImciCheck({ ageMonths, breathsPerMin: limit, dangerSigns: [] });
    assert.equal(d.level, level);
    assert.match(d.reason, /^fast_breathing/);
    assert.doesNotMatch(decideImciCheck({ ageMonths, breathsPerMin: limit - 1, dangerSigns: [] }).reason, /^fast/);
  }
});

test("an age outside 0-59 months is refused, not guessed", () => {
  for (const ageMonths of [-1, 60, 96, 1.5, NaN])
    assert.throws(() => decideImciCheck({ ageMonths, breathsPerMin: 30, dangerSigns: [] }), RangeError);
});

test("cough summary merges neighbouring windows and needs the threshold", () => {
  const t = COUGH_THRESHOLD;
  assert.deepEqual(summarizeCoughScores([0, t - 0.01, 0]), { heard: false, startsSec: [] });
  assert.deepEqual(summarizeCoughScores([t, 0.9, 0, 0, 0.9]).startsSec, [0, 1.92]);
  assert.equal(summarizeCoughScores([]).heard, false);
});
