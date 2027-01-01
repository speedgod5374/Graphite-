import { Engine } from "../desktop/engine.mjs";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
const tmp = mkdtempSync(join(tmpdir(), "folio-engine-"));
const fixture = http.createServer(async (req, res) => {
  let buf = "";
  for await (let x of req) buf += x;
  const b = JSON.parse(buf);
  console.log(
    "Fixture called",
    req.url,
    b.model,
    "shell available?",
    !!b.tools?.length,
  );
  const chunk = (delta) => ({
    id: "chatcmpl-1",
    created: 1,
    model: "study",
    object: "chat.completion.chunk",
    choices: [
      { index: 0, delta, finish_reason: delta.content ? null : "stop" },
    ],
  });
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.write(
    "data: " +
      JSON.stringify(chunk({ role: "assistant", content: "My study " })) +
      "\n\n",
  );
  setTimeout(
    () =>
      res.end(
        "data: " +
          JSON.stringify(chunk({ content: "guide." })) +
          "\n\ndata: " +
          JSON.stringify(chunk({})) +
          "\n\ndata: [DONE]\n\n",
      ),
    1800,
  );
});
fixture.listen(0, "127.0.0.1");
await new Promise((r) => fixture.on("listening", r));
const url = "http://127.0.0.1:" + fixture.address().port + "/v1";
process.env.OPENCODE_CONFIG = join(tmp, "test.json");
writeFileSync(
  process.env.OPENCODE_CONFIG,
  JSON.stringify({
    provider: {
      ollama: {
        npm: "@ai-sdk/openai-compatible",
        name: "Ollama",
        options: { baseURL: url, apiKey: "fixture" },
        models: { study: { name: "Study", cost: { input: 0, output: 0 } } },
      },
    },
  }),
);
const engine = new Engine(tmp);
try {
  const opts = await engine.start();
  console.log(opts.slice(0, 15));
  assert(opts.some((x) => x.id === "ollama/study"));
  let events = [];
  await engine.run(
    {
      model: "ollama/study",
      system: "Answer directly.",
      prompt: "Write a title.",
    },
    (e) => {
      console.log(e);
      events.push(e);
    },
    AbortSignal.timeout(30000),
  );
  assert.equal(events.at(-1).text, "My study guide.");
} finally {
  engine.stop();
  fixture.close();
  rmSync(tmp, { recursive: true, force: true });
}
