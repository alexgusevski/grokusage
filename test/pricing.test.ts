import assert from "node:assert/strict";
import test from "node:test";
import { computeCost } from "../dist/pricing.js";

test("grok-build splits cached input pricing", () => {
  const cost = computeCost("grok-build", 1000, 800, 100);
  const expected = (200 * 1.0 + 800 * 0.2 + 100 * 2.0) / 1_000_000;
  assert.equal(cost, expected);
});

test("composer fast uses higher output rate", () => {
  const cost = computeCost("grok-composer-2.5-fast", 1_000_000, 0, 1_000_000);
  assert.equal(cost, 18);
});