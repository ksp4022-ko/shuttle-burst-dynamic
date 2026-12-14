import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync(new URL("../src/lib/v9-rian-binding.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const {
  getV9RianBinding: binding,
  getV9RianOtherBinding: otherBinding,
  isV9RianBindingDemo: demo,
} = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));
const monday = { memberId: "M", siteId: "rian", memberName: "王大明", groupId: "rian__D01" };
const thursday = { memberId: "T", siteId: "rian", memberName: "王大明", groupId: "rian__D04" };
const otherSite = {
  memberId: "K",
  siteId: "kangxuan",
  memberName: "王大明",
  groupId: "kangxuan__G001",
};
const person = (claims) => ({ claims, confirmedName: "王大明" });

assert.equal(binding("rian", "rian__D01", null).bindLabel, "綁定週一季打");
assert.equal(binding("rian", "rian__D04", person([])).bindLabel, "綁定週四季打");
assert.equal(binding("rian", "rian__D01", person([otherSite])).currentMemberId, null);
assert.deepEqual(binding("rian", "rian__D01", person([otherSite])).otherSlots, []);
assert.equal(binding("rian", "rian__D04", person([monday])).currentMemberId, null);
assert.deepEqual(binding("rian", "rian__D04", person([monday])).otherSlots, ["週一"]);
assert.equal(binding("rian", "rian__D01", person([thursday])).currentMemberId, null);
assert.deepEqual(binding("rian", "rian__D01", person([thursday])).otherSlots, ["週四"]);
assert.equal(binding("rian", "rian__D04", person([monday, thursday])).currentMemberId, "T");
assert.equal(binding("rian", "rian__D01", person([monday, thursday])).currentMemberId, "M");
const legacy = person([{ memberId: "M", siteId: "rian", memberName: "王大明" }]);
assert.equal(binding("rian", "rian__D01", legacy, "M").currentMemberId, "M");
assert.deepEqual(binding("rian", "rian__D04", legacy).otherSlots, []);
assert.equal(binding("rian", undefined, person([])), null);
assert.equal(binding("rian", "unknown", person([])), null);
assert.equal(binding("kangxuan", "rian__D01", person([monday])), null);
const identity = person([monday, thursday]);
const before = JSON.stringify(identity);
binding("rian", "rian__D04", identity);
assert.equal(JSON.stringify(identity), before);
console.log("PASS: 16 Rian binding state, slot isolation, legacy and non-mutation assertions");

assert.equal(otherBinding("rian", "rian__D01", person([monday])).groupId, "rian__D04");
assert.equal(otherBinding("rian", "rian__D04", person([thursday])).groupId, "rian__D01");
assert.equal(otherBinding("rian", "rian__D01", person([monday, thursday])), null);
assert.equal(otherBinding("rian", "rian__D01", person([])), null);
assert.equal(otherBinding("rian", "rian__D04", person([monday])), null);
assert.equal(otherBinding("kangxuan", "rian__D01", person([monday])), null);
assert.equal(otherBinding("rian", "rian__D01", { claimedMemberId: "M" }), null);
assert.equal(demo("/v9test/rian", "?demo=bindings"), true);
assert.equal(demo("/shuttle-burst-dynamic/v9test/rian/", "?demo=typo&state=both"), true);
assert.equal(demo("/v9test/rian", "?demo"), true);
for (const path of [
  "/v9/rian",
  "/v9test/kangxuan",
  "/v9test/rianx",
  "/v9test/rian/more",
  "/v8test/rian",
]) {
  assert.equal(demo(path, "?demo=bindings"), false);
}
assert.equal(demo("/v9test/rian", "?state=unbound"), false);
console.log("PASS: optional other-slot offer and exact safe demo route (including typo isolation)");
