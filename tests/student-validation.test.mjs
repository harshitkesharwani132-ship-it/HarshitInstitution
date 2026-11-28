// Run: node --experimental-strip-types --test tests/student-validation.test.mjs   (Node 22+)
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateNewStudent, validateStudentEdit, validateParentChoice, nextSequentialId } from "../src/lib/students/validation.ts";

const id = "123e4567-e89b-12d3-a456-426614174000";
const base = { studentCode: "STU-0001", fullName: " Asha Verma ", classGrade: "9", batchIds: [id, id.toUpperCase()] };

test("new student: trims, defaults (active, create login), dedupes batches", () => {
  const r = validateNewStudent(base);
  assert.equal(r.ok, true);
  assert.equal(r.value.fullName, "Asha Verma");
  assert.equal(r.value.status, "active");
  assert.equal(r.value.createLogin, true);
  assert.deepEqual(r.value.batchIds, [id]);
  assert.deepEqual(r.value.parent, { mode: "none" });
});
test("new student: bad ID, missing name, bad status, bad batch rejected", () => {
  assert.equal(validateNewStudent({ ...base, studentCode: "ab" }).ok, false);
  assert.equal(validateNewStudent({ ...base, studentCode: "bad id!" }).ok, false);
  assert.equal(validateNewStudent({ ...base, fullName: "  " }).ok, false);
  assert.equal(validateNewStudent({ ...base, status: "deleted" }).ok, false);
  assert.equal(validateNewStudent({ ...base, batchIds: ["x"] }).ok, false);
});
test("parent: existing needs uuid; new needs valid ID + name; email optional but valid", () => {
  assert.equal(validateParentChoice({ mode: "existing", parentId: "nope" }).ok, false);
  assert.equal(validateParentChoice({ mode: "existing", parentId: id }).ok, true);
  assert.equal(validateParentChoice({ mode: "new", loginId: "PAR-0001", fullName: "R Verma" }).ok, true);
  assert.equal(validateParentChoice({ mode: "new", loginId: "x", fullName: "R Verma" }).ok, false);
  assert.equal(validateParentChoice({ mode: "new", loginId: "PAR-0001", fullName: "" }).ok, false);
  assert.equal(validateParentChoice({ mode: "new", loginId: "PAR-0001", fullName: "R", email: "bad" }).ok, false);
  assert.equal(validateParentChoice({ mode: "wat" }).ok, false);
  assert.equal(validateParentChoice({ mode: "new", loginId: "PAR-0001", fullName: "R", confirmDuplicate: true }).value.confirmDuplicate, true);
});
test("edit: only present fields; student ID cannot be edited; empty rejected", () => {
  assert.deepEqual(validateStudentEdit({ status: "inactive" }).value, { status: "inactive" });
  assert.deepEqual(validateStudentEdit({ studentCode: "HACK-1", fullName: "B" }).value, { full_name: "B" });
  assert.equal(validateStudentEdit({ studentCode: "HACK-1" }).ok, false);
  assert.equal(validateStudentEdit({}).ok, false);
});
test("next sequential ID", () => {
  assert.equal(nextSequentialId("STU", []), "STU-0001");
  assert.equal(nextSequentialId("STU", ["stu-0009", "STU-0002", "T-014", "STU-ab"]), "STU-0010");
  assert.equal(nextSequentialId("PAR", ["STU-0100"]), "PAR-0001");
});
