import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import data from "../src/data/diseaseData.js";

test("offline guide lists every trained class once and keeps old record aliases", () => {
  const registry = JSON.parse(readFileSync(new URL("../../LeafDiseaseAPI/registry/class_registry.json", import.meta.url)));
  const trained = registry.classes.filter(item => item.status === "trained");
  assert.deepEqual(Object.keys(data).sort(), trained.map(item => item.id).sort());
  for (const item of trained) {
    for (const alias of item.aliases ?? []) assert.equal(data[alias], data[item.id]);
  }
});
