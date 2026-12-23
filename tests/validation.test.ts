import assert from "node:assert/strict";
import { test } from "node:test";
import { validateRequest } from "../lib/validation";

const valid = { title: "API", priority: 1, skill: "api", effortPoints: 1 };

test("trim titles and accept the inclusive boundaries", () => {
  assert.deepEqual(validateRequest({ ...valid, title: " API " }), { ok: true, value: valid });
  const upper = { title: "x".repeat(120), priority: 3, skill: "security", effortPoints: 5 };
  assert.deepEqual(validateRequest(upper), { ok: true, value: upper });
});

test("reject non-objects, missing fields and client-supplied identity or assignment", () => {
  for (const value of [null, 123, "request", [], {}, { ...valid, id: "R101" },
    { ...valid, createdAt: "2026-02-02" }, { ...valid, assignedAgentId: "A1" }]) {
    assert.equal(validateRequest(value).ok, false);
  }
});

test("report invalid fields without silently coercing JSON types", () => {
  const cases = {
    title: ["", "  ", "  hi ", "x".repeat(121), 123, "a\0b"],
    priority: [0, 4, 1.5, "2", false],
    skill: ["API", "network", null, ["api"]],
    effortPoints: [0, -1, 6, 2.5, "1", true, null],
  };
  for (const [field, values] of Object.entries(cases)) {
    for (const value of values) {
      const result = validateRequest({ ...valid, [field]: value });
      assert.equal(result.ok, false, `${field} accepted ${JSON.stringify(value)}`);
      assert.deepEqual(Object.keys(result.fields ?? {}), [field]);
    }
  }
});
