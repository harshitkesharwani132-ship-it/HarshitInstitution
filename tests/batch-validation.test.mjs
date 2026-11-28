// Run: node --experimental-strip-types --test tests/batch-validation.test.mjs   (Node 22+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateBatch, validateTeacherIds } from "../src/lib/batches/validation.ts";

const ok = { name: "  Class 10 Maths  ", classGrade: "10", subjectId: "", scheduleDays: ["Wed", "Mon", "Mon"], startTime: "16:00", endTime: "17:30", status: "active" };

test("create: trims, dedupes and orders days, empty subject becomes null", () => {
  const r = validateBatch(ok, false);
  assert.equal(r.ok, true);
  assert.equal(r.value.name, "Class 10 Maths");
  assert.deepEqual(r.value.schedule_days, ["Mon", "Wed"]);
  assert.equal(r.value.subject_id, null);
});
test("create: name required", () => assert.equal(validateBatch({ ...ok, name: "   " }, false).ok, false));
test("create: end must be after start", () => assert.equal(validateBatch({ ...ok, endTime: "16:00" }, false).ok, false));
test("create: both times or neither", () => assert.equal(validateBatch({ ...ok, endTime: "" }, false).ok, false));
test("create: bad day / status / subject / time rejected", () => {
  assert.equal(validateBatch({ ...ok, scheduleDays: ["Funday"] }, false).ok, false);
  assert.equal(validateBatch({ ...ok, status: "deleted" }, false).ok, false);
  assert.equal(validateBatch({ ...ok, subjectId: "nope" }, false).ok, false);
  assert.equal(validateBatch({ ...ok, startTime: "25:00" }, false).ok, false);
});
test("create: no times is fine", () => assert.equal(validateBatch({ name: "A", startTime: "", endTime: "" }, false).ok, true));
test("edit: only present fields are returned; empty edit rejected", () => {
  const r = validateBatch({ status: "inactive" }, true);
  assert.deepEqual(r.value, { status: "inactive" });
  assert.equal(validateBatch({}, true).ok, false);
});
test("teacher ids: uuid only, duplicates collapsed, empty list allowed", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  assert.deepEqual(validateTeacherIds([id, id.toUpperCase()]).value, [id]);
  assert.equal(validateTeacherIds(["x"]).ok, false);
  assert.equal(validateTeacherIds("x").ok, false);
  assert.deepEqual(validateTeacherIds([]).value, []);
});
