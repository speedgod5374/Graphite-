import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function freeCatalog(r) {
  let options = [];
  for (const p of r.all || []) {
    if (!r.connected.includes(p.id)) continue;
    for (const m of Object.values(p.models || {})) {
      if (
        m.status === "deprecated" ||
        m.cost?.input !== 0 ||
        m.cost?.output !== 0 ||
        m.cost?.cache?.write > 0 ||
        m.cost?.cache?.read > 0
      )
        continue;
      if (
        p.id === "opencode" &&
        !(/-free$/.test(m.id) || m.id === "big-pickle")
      )
        continue;
      if (
        ![
          "opencode",
          "ollama",
          "lmstudio",
          "openai",
          "github-copilot",
          "ollama-cloud",
        ].includes(p.id)
      )
        continue;
      if (p.id === "ollama-cloud") continue;
      if (m.capabilities?.attachment && !m.capabilities?.output?.text) continue;
      options.push({
        id: p.id + "/" + m.id,
        label: (p.id === "opencode" ? "" : p.name + " · ") + m.name,
      });
    }
  }
  return options.sort((a, b) =>
    a.id === "opencode/big-pickle"
      ? -1
      : b.id === "opencode/big-pickle"
        ? 1
        : a.label.localeCompare(b.label),
  );
}

export class Engine {
  constructor(root) {
    this.root = root;
    this.models = [];
  }
  async start() {
    if (!this.ready)
      this.ready = this.boot().catch((e) => {
        this.stop();
        throw e;
      });
    return this.ready;
  }
  stop() {
    this.proc?.kill();
    this.proc = null;
    this.ready = null;
  }
  async boot() {
    const sock = createServer();
    sock.listen(0, "127.0.0.1");
    await once(sock, "listening");
    const port = sock.address().port;
    sock.close();
    const pw = randomBytes(24).toString("hex");
    this.url = "http://127.0.0.1:" + port;
    this.auth = "Basic " + Buffer.from("opencode:" + pw).toString("base64");
    const bundled = fileURLToPath(
      new URL(
        "./bin/opencode" + (process.platform === "win32" ? ".exe" : ""),
        import.meta.url,
      ),
    );
    const binary =
      process.env.FOLIO_ENGINE || (existsSync(bundled) ? bundled : "opencode");
    const cfg = {
      permission: { "*": "deny" },
      agent: {
        title: { disable: true },
        summary: { disable: true },
        build: { permission: { "*": "deny" } },
      },
      autoupdate: false,
      share: "disabled",
      snapshot: false,
    };
    const p = spawn(
      binary,
      ["serve", "--pure", "--hostname", "127.0.0.1", "--port", String(port)],
      {
        cwd: this.root,
        windowsHide: true,
        stdio: "ignore",
        env: {
          ...process.env,
          OPENCODE_SERVER_PASSWORD: pw,
          OPENCODE_SERVER_USERNAME: "opencode",
          OPENCODE_DISABLE_AUTOUPDATE: "true",
          OPENCODE_DISABLE_PROJECT_CONFIG: "1",
          OPENCODE_CONFIG_CONTENT: JSON.stringify(cfg),
        },
      },
    );
    this.proc = p;
    let failure;
    p.on("error", (e) => {
      failure = e;
    });
    p.once("exit", () => {
      if (p === this.proc) this.ready = null;
    });
    let deadline = Date.now() + 65000;
    while (Date.now() < deadline) {
      if (failure || p.exitCode != null)
        throw new Error(
          "Could not launch OpenCode. " +
            (failure?.message || "Check the local OpenCode configuration."),
        );
      try {
        const res = await this.req("/provider", {
          signal: AbortSignal.timeout(25000),
        });
        const data = await res.json();
        this.models = freeCatalog(data);
        return this.models;
      } catch (e) {
        await pause(300);
      }
    }
    throw new Error("OpenCode did not start in time. Try connecting again.");
  }
  async req(path, opts = {}) {
    const res = await fetch(this.url + path, {
      ...opts,
      headers: { Authorization: this.auth, "Content-Type": "application/json" },
    });
    if (!res.ok)
      throw new Error(
        "OpenCode " + res.status + " " + (await res.text()).slice(0, 220),
      );
    return res;
  }
  async run({ model, prompt, system }, send, signal) {
    await this.start();
    if (!this.models.some((m) => m.id === model))
      throw new Error("Select an available free model.");
    const [providerID, ...rest] = model.split("/");
    const modelID = rest.join("/");
    const session = await (
      await this.req("/session", {
        method: "POST",
        body: JSON.stringify({
          title: "Folio study",
          permission: [{ permission: "*", pattern: "*", action: "deny" }],
        }),
        signal,
      })
    ).json();
    const url = "/session/" + session.id;
    const ctrl = new AbortController();
    const both = AbortSignal.any([
      signal,
      ctrl.signal,
      AbortSignal.timeout(180000),
    ]);
    let error = "",
      text = "";
    const watch = async () => {
      const events = await this.req("/event", { signal: both });
      let kept = "";
      for await (const s of events.body.pipeThrough(new TextDecoderStream())) {
        kept += s;
        const lines = kept.split("\n");
        kept = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          let evt;
          try {
            evt = JSON.parse(line.slice(5));
          } catch {
            continue;
          }
          const p = evt.properties || {};
          if ((p.sessionID || p.part?.sessionID) !== session.id) continue;
          if (evt.type === "session.status" && p.status?.type === "retry") {
            error = String(
              p.status.message || "Provider is busy. Please retry later.",
            );
            ctrl.abort();
          }
          if (evt.type === "session.error") {
            error =
              p.error?.data?.message || p.error?.name || "OpenCode failed";
            ctrl.abort();
          }
          if (evt.type === "message.part.updated" && p.part?.type === "text")
            parts.set(p.part.id, true);
          if (
            evt.type === "message.part.delta" &&
            p.field === "text" &&
            parts.has(p.partID)
          ) {
            text += p.delta;
            send({ text });
          }
        }
      }
    };
    const parts = new Map();
    const watching = watch().catch(() => {});
    try {
      const result = await (
        await this.req(url + "/message", {
          method: "POST",
          body: JSON.stringify({
            agent: "build",
            model: { providerID, modelID },
            system,
            parts: [{ type: "text", text: prompt }],
          }),
          signal: both,
        })
      ).json();
      if (result.info?.error)
        throw new Error(
          result.info.error.data?.message || result.info.error.name,
        );
      let answer =
        result.parts
          ?.filter((p) => p.type === "text" && !p.ignored)
          .map((p) => p.text)
          .join("\n") || text;
      if (!answer)
        throw new Error(
          "The model returned no text. Try a different free model.",
        );
      send({ end: true, text: answer });
    } catch (e) {
      this.req(url + "/abort", {
        method: "POST",
        body: "{}",
        signal: AbortSignal.timeout(3000),
      }).catch(() => {});
      let msg = error || e.message;
      throw new Error(
        /usage limit|429|rate limit/i.test(msg)
          ? "OpenCode’s free usage limit was reached. Try again later or select on-device AI."
          : msg.slice(0, 280),
      );
    } finally {
      ctrl.abort();
      await watching;
      this.req(url, {
        method: "DELETE",
        signal: AbortSignal.timeout(3500),
      }).catch(() => {});
    }
  }
}
