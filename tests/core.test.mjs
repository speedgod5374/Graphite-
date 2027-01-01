import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  uid,
  blocks,
  chapterRange,
  extract,
  doc,
  revise,
  deck,
  autoCards,
  cleanText,
  stamp,
  shift,
  plan,
  rate,
  sourceFor,
} from "../src/core.mjs";
import { freeCatalog } from "../desktop/engine.mjs";
import { parseAction } from "../src/protocol.mjs";
const b = {
  pages: [
    "Contents\nChapter 8 ..........\nChapter 9 .....",
    "Chapter 8\nLight reactions",
    "Glycolysis and the view",
    "Chapter 9\nAnother topic",
  ],
};
test("retrieve a whole short chapter without leaking its neighbors", () => {
  const c = extract(b, "teach me chapter 8");
  assert.deepEqual(c.selected, [2, 3]);
  assert(!c.text.includes("Another topic"));
  assert(extract(b, "chapter 8 page 4").error);
});
test("unknown and image-only pages fail clearly", () => {
  assert(extract(b, "Chapter 3").error);
  assert(extract({ pages: [""] }, "this page").error);
});
test("outline and subordinate sections", () => {
  assert.deepEqual(
    chapterRange(
      {
        ...b,
        outline: [
          { title: "8 — test", page: 2, depth: 0 },
          { title: "8.1", page: 3, depth: 1 },
          { title: "Chapter 9", page: 4, depth: 0 },
        ],
      },
      8,
    ),
    [2, 3],
  );
});
test("agent commits only a complete action", () => {
  const text = "Done.\n:::append\n## Example\n$2+2=4$";
  assert.equal(parseAction(text).op, undefined);
  assert.equal(parseAction(text, true).body, "## Example\n$2+2=4$");
  assert.equal(parseAction(text + "\n:::end").op, "append");
  assert.equal(
    parseAction("An ordinary response").answer,
    "An ordinary response",
  );
});
test("source routing honors attachment, subject and explicit title", () => {
  const db = initial(),
    a = doc("Campbell", "Biology", "", "pdf"),
    m = doc("Functions", "Precalculus", "", "pdf");
  db.docs.push(a, m);
  assert.equal(sourceFor(db, db.docs[0], "chapter 8"), a);
  assert.equal(sourceFor(db, db.docs[0], "chapter 8", m.id), m);
  assert.equal(sourceFor(db, db.docs[0], "Functions chapter 8"), m);
});
test("initial deck and Markdown", () => {
  const db = initial();
  assert.equal(deck(db).length, 6);
  assert.equal(blocks(db.docs[0].body, "check").length, 2);
  assert(!cleanText(db.docs[0].body).includes('"why":'));
  assert(autoCards(db.docs[4].body).some((x) => x.front.includes("$\\frac")));
});
test("review scheduling and exam dates", () => {
  assert.equal(rate({ interval: 3 }, 0).due, stamp());
  assert.equal(rate({ interval: 0 }, 2).due, shift(2));
  const dates = plan("My exam", shift(7), "circle").map((x) => x.date);
  assert.deepEqual(dates, [stamp(), shift(3), shift(6)]);
});
test("revisions preserve prior work and bound history", () => {
  let x = doc("a", "b", "before");
  x = revise(x, "after");
  assert.equal(x.history[0].body, "before");
  for (let i = 0; i < 50; i++) x = revise(x, String(i));
  assert.equal(x.history.length, 12);
});
test("exclude providers and models with unknown or metered token costs", () => {
  const c = freeCatalog({
    connected: ["opencode"],
    all: [
      {
        id: "opencode",
        models: [
          { id: "bad-free", cost: { input: 10, output: 0 } },
          { id: "test-free", cost: { input: 0, output: 0 } },
          { id: "full-free" },
        ],
      },
    ],
  });
  assert.deepEqual(
    c.map((x) => x.id),
    ["opencode/test-free"],
  );
});

test("starter revision preserves personal edits, attempts and review keys", async () => {
  const { updateStarters } = await import("../src/core.mjs");
  const previous = initial(true);
  const custom = previous.docs[1];
  custom.body += "\nMy prediction.";
  previous.attempts.push({ id: "diffusion", correct: true });
  const next = updateStarters(previous);
  assert.equal(next.docs[0].body, initial().docs[0].body);
  assert.equal(next.docs[0].history[0].body, previous.docs[0].body);
  assert.equal(next.docs[1], custom);
  assert.equal(next.attempts, previous.attempts);
  assert.deepEqual(
    deck(next).map((x) => x.key),
    deck(previous).map((x) => x.key),
  );
  assert.equal(updateStarters(next), next);
});

test("lesson ink stays out of extracted text and preserves editable plots", () => {
  const db = initial();
  assert.match(db.docs[0].body, /#ink-blue/);
  assert.match(cleanText(db.docs[0].body), /drop of ink/);
  assert.doesNotMatch(
    cleanText(db.docs.map((x) => x.body).join("\n")),
    /#ink-/,
  );
  const graph = db.docs.find((x) => x.id === "graph");
  assert.match(graph.body, /```wave/);
  assert.match(graph.body, /```graph/);
  for (const color of ["blue", "lavender", "teal", "gold"])
    assert.ok(graph.body.includes("\\textcolor{" + color + "}"));
});
