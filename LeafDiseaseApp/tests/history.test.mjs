import test from "node:test";
import assert from "node:assert/strict";
import { getScans, addScan, clearScans, deleteScan } from "../src/services/historyService.js";

const storage = new Map();
Object.defineProperty(globalThis, "localStorage", { value: {
  getItem: (key) => storage.get(key),
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
} });
const scan = { disease: "Apple___healthy" };

test("guest account cannot read anonymous device history", () => {
  const item = addScan(null, scan);
  assert.deepEqual(getScans("guest"), []);
  assert.deepEqual(getScans(null), [item]);
  assert.ok(deleteScan(null, item.id));
  assert.deepEqual(getScans(null), []);
});

test("do not report a successful save or erase history when storage fills", () => {
  const original = addScan("farmer", scan);
  localStorage.setItem = () => { throw new Error("full"); };
  assert.equal(addScan("farmer", scan), null);
  assert.deepEqual(getScans("farmer"), [original]);
  assert.ok(clearScans("farmer"));
});
