import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const source = fs.readFileSync(
  new URL("../src/lib/v6admin-event-order.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const { orderManageEvents: order } = await import(
  "data:text/javascript;base64," + Buffer.from(compiled).toString("base64")
);
const row = (id, date, status = "open") => ({ id, eventDate: date, status });
const events = [
  row("march", "2027-03-29"),
  row("closed-future", "2027-04-01", "closed"),
  row("past-old", "2026-12-14"),
  row("next", "2026-12-21"),
  row("past-new", "2026-12-17"),
  row("closed-past", "2026-12-14", "closed"),
  row("today", "2026-12-18"),
  row("next-thu", "2026-12-24"),
];
const before = JSON.stringify(events);
assert.deepEqual(
  order(events, "2026-12-18").map((x) => x.id),
  ["today", "next", "next-thu", "march", "past-new", "past-old", "closed-future", "closed-past"],
);
assert.equal(JSON.stringify(events), before);
assert.deepEqual(order([], "2026-12-18"), []);
assert.deepEqual(
  order([row("b", "2027-01-01"), row("a", "2027-01-01")], "2026-12-18").map((x) => x.id),
  ["a", "b"],
);
assert.deepEqual(
  order([row("y", "2026-12-31"), row("n", "2027-01-01")], "2027-01-01").map((x) => x.id),
  ["n", "y"],
);
assert.equal(
  order(events, "2027-04-02")
    .slice(-2)
    .every((x) => x.status === "closed"),
  true,
);
console.log(
  "PASS: upcoming/today first, past latest first, closed always last, stable ties, year rollover, no mutation",
);
