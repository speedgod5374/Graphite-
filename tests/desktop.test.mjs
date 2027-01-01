import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { initial } from "../src/core.mjs";
test("desktop origin, persistence, external edits and concurrent windows", async () => {
  const root = mkdtempSync(join(tmpdir(), "folio-test-"));
  let child;
  async function start() {
    child = spawn(process.execPath, ["desktop/server.mjs"], {
      env: {
        ...process.env,
        FOLIO_HEADLESS: "1",
        FOLIO_HOME: root,
        FOLIO_PORT: 0,
      },
    });
    const [out] = await once(child.stdout, "data");
    const url = String(out).trim().split(" ").pop();
    const html = await (await fetch(url)).text();
    const headers = {
      "x-folio": html.match(/folio-desktop" content="([^"]+)/)[1],
    };
    assert.equal((await fetch(url + "/api/state")).status, 403);
    assert.equal(
      (
        await fetch(url + "/api/state", {
          headers: { ...headers, origin: "https://example.net" },
        })
      ).status,
      403,
    );
    return (path = "state", data = null) =>
      fetch(url + "/api/" + path, {
        method: data ? "PUT" : "GET",
        body: data ? JSON.stringify(data) : undefined,
        headers,
      });
  }
  try {
    let call = await start();
    const data = initial();
    const first = await (await call("state", { data, version: 0 })).json();
    assert.equal(first.rev, 1);
    const file = join(root, "Library", "Biology", "Diffusion.md");
    assert.equal(readFileSync(file, "utf8"), data.docs[0].body);
    writeFileSync(file, "Obsidian edit");
    const next = await (await call()).json();
    assert.equal(next.data.docs[0].body, "Obsidian edit");
    assert.equal(next.data.docs[0].history[0].body, data.docs[0].body);
    assert.equal((await call("state", { data, version: 1 })).status, 409);
    const changed = next.data;
    changed.docs[0].body = "Folio edit";
    writeFileSync(file, "Another edit");
    const result = await (
      await call("state", { data: changed, version: next.rev })
    ).json();
    assert.equal(result.changes.docs[0].history[0].body, "Another edit");
    assert.equal(readFileSync(file, "utf8"), "Folio edit");
    child.kill();
    await once(child, "exit");
    call = await start();
    assert.equal((await (await call()).json()).data.docs[0].body, "Folio edit");
  } finally {
    child?.kill();
    rmSync(root, { recursive: true, force: true });
  }
});
