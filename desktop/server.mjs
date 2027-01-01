import { DatabaseSync } from "node:sqlite";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
  lstatSync,
  realpathSync,
} from "node:fs";
import { basename, extname, join, resolve, sep } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { Engine } from "./engine.mjs";

const root = process.env.FOLIO_HOME || join(homedir(), "Folio");
const vault = join(root, "Library"),
  privateDir = join(root, ".folio"),
  work = join(privateDir, "engine");
for (const dir of [root, vault, privateDir, work]) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (lstatSync(dir).isSymbolicLink())
    throw Error("Unexpected symbolic link at " + dir);
}
const site = fileURLToPath(new URL("../dist/", import.meta.url));
const db = new DatabaseSync(join(privateDir, "study.sqlite"));
db.exec(
  "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT);CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, path TEXT, body TEXT);",
);
const get = (k) => db.prepare("SELECT v FROM kv WHERE k=?").get(k)?.v;
const set = (k, v) =>
  db.prepare("INSERT OR REPLACE INTO kv VALUES(?,?)").run(k, v);
const engine = new Engine(work);
const secret = randomBytes(32).toString("hex");
const clean = (s) =>
  s
    .replace(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i, "_$&")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/^\.+|[. ]+$/g, "")
    .trim()
    .slice(0, 85) || "Untitled";
const safeId = (s) => typeof s === "string" && /^[\w-]{1,90}$/.test(s);
function write(path, body) {
  const tmp = path + "." + randomBytes(5).toString("hex") + ".tmp";
  writeFileSync(tmp, body, { mode: 0o600, flag: "wx" });
  renameSync(tmp, path);
}
function reveal(path) {
  if (path.startsWith("http://127.0.0.1:")) {
    const chrome =
      process.platform === "darwin"
        ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
        : process.platform === "win32"
          ? [process.env.ProgramFiles, process.env["ProgramFiles(x86)"]]
              .filter(Boolean)
              .flatMap((dir) => [
                join(dir, "Microsoft", "Edge", "Application", "msedge.exe"),
                join(dir, "Google", "Chrome", "Application", "chrome.exe"),
              ])
          : [];
    const exec = chrome.find((v) => existsSync(v));
    if (exec) {
      const p = spawn(exec, ["--app=" + path], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
      p.on("error", () => {});
      p.unref();
      return;
    }
  }
  const cmd =
    process.platform === "darwin"
      ? "open"
      : process.platform === "win32"
        ? "explorer.exe"
        : "xdg-open";
  const p = spawn(cmd, [path], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  p.on("error", () => {});
  p.unref();
}
function sync(state) {
  let changed = false;
  for (let d of state.docs) {
    if (!safeId(d.id) || typeof d.body !== "string")
      throw Error("Invalid document");
    const folder = join(vault, clean(d.subject));
    mkdirSync(folder, { recursive: true });
    if (
      lstatSync(folder).isSymbolicLink() ||
      !realpathSync(folder).startsWith(realpathSync(vault) + sep)
    )
      throw Error("Invalid subject folder");
    const prev = db.prepare("SELECT * FROM files WHERE id=?").get(d.id);
    const ext = d.kind === "pdf" ? ".pdf" : ".md";
    const base = join(folder, clean(d.title));
    let target = base + ext,
      n = 1;
    while (target !== prev?.path && existsSync(target))
      target = base + " (" + ++n + ")" + ext;
    if (prev && existsSync(prev.path)) {
      if (
        !realpathSync(prev.path).startsWith(realpathSync(vault) + sep) ||
        lstatSync(prev.path).isSymbolicLink()
      )
        throw Error("File moved outside Folio");
      if (ext === ".md" && prev.path.endsWith(".md")) {
        const now = readFileSync(prev.path, "utf8");
        if (now !== prev.body && now !== d.body) {
          const externalOnly = prev.body === d.body;
          d.history = [
            { at: Date.now(), body: externalOnly ? d.body : now },
            ...(d.history || []),
          ].slice(0, 12);
          if (externalOnly) d.body = now;
          else d.conflict = true;
          changed = true;
          d.updated = Date.now();
        }
      }
      if (prev.path !== target && extname(prev.path) === ext)
        renameSync(prev.path, target);
    }
    if (
      ext === ".md" &&
      (!existsSync(target) || prev?.body !== d.body || d.conflict)
    )
      write(target, d.body);
    if (
      ext === ".pdf" &&
      (!existsSync(target) || (d.assetId && prev?.body !== d.assetId)) &&
      existsSync(
        join(
          privateDir,
          safeId(d.assetId) ? d.assetId + ".pdf" : d.id + ".pdf",
        ),
      )
    )
      write(
        target,
        readFileSync(
          join(
            privateDir,
            safeId(d.assetId) ? d.assetId + ".pdf" : d.id + ".pdf",
          ),
        ),
      );
    db.prepare("INSERT OR REPLACE INTO files VALUES(?,?,?)").run(
      d.id,
      target,
      ext === ".pdf" ? d.assetId || d.id : d.body,
    );
  }
  return changed;
}
let rev = +(get("rev") || 0);
function commit(s) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const changes = sync(s);
    set("state", JSON.stringify(s));
    set("rev", String(rev + 1));
    db.exec("COMMIT");
    rev++;
    return changes;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
function snapshot() {
  const data = JSON.parse(get("state") || "null");
  if (data && sync(data)) {
    commit(data);
  }
  return { data, rev };
}
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".ttf": "font/ttf",
};
async function read(req, max = 64000000) {
  let bufs = [],
    len = 0;
  for await (let b of req) {
    len += b.length;
    if (len > max) throw Error("File too large");
    bufs.push(b);
  }
  return Buffer.concat(bufs);
}
let origin,
  last = Date.now(),
  active = 0;
const server = createServer(async (req, res) => {
  const json = (o, n = 200) => {
    res.writeHead(n, { "Content-Type": "application/json" });
    res.end(JSON.stringify(o));
  };
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  try {
    if (
      req.headers.host !== origin.slice(7) ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return json({ error: "Local access only" }, 403);
    const path = new URL(req.url, origin).pathname;
    if (path === "/folio-running") return json({ app: "folio-study" });
    if (!path.startsWith("/api/")) {
      if (req.method !== "GET") return json({}, 405);
      const file = resolve(site, "." + (path === "/" ? "/index.html" : path));
      if (!file.startsWith(resolve(site) + sep) || !existsSync(file))
        return json({}, 404);
      res.setHeader(
        "Content-Type",
        mime[extname(file)] || "application/octet-stream",
      );
      let data = readFileSync(file);
      if (basename(file) === "index.html")
        data = data
          .toString()
          .replace(
            "<head>",
            '<head><meta name="folio-desktop" content="' + secret + '">',
          );
      return res.end(data);
    }
    if (req.headers["x-folio"] !== secret)
      return json({ error: "Reopen Folio to reconnect" }, 403);
    last = Date.now();
    if (path === "/api/state") {
      if (req.method === "GET") return json(snapshot());
      if (req.method !== "PUT") return json({}, 405);
      const { data, version } = JSON.parse(await read(req));
      if (version !== rev || rev !== Number(get("rev") || 0))
        return json(
          {
            error:
              "Your library changed in another window. Export a backup here before reloading.",
          },
          409,
        );
      const changes = commit(data);
      return json({ rev, changes: changes ? data : null });
    }
    if (path === "/api/version") {
      if (rev !== Number(req.headers["x-revision"])) return json(snapshot());
      const data = JSON.parse(get("state") || "null");
      if (data && sync(data)) {
        commit(data);
        return json({ rev, data });
      }
      return json({ rev });
    }
    if (path.startsWith("/api/asset/")) {
      const key = path.split("/").pop();
      if (!/^[\w-]{1,90}\.(pdf|json)$/.test(key)) return json({}, 400);
      const fp = join(privateDir, key);
      if (req.method === "PUT") {
        write(fp, await read(req, 550000000));
        return json({ ok: true });
      }
      if (!existsSync(fp)) return json({}, 404);
      res.setHeader(
        "Content-Type",
        key.endsWith("pdf") ? "application/pdf" : "application/json",
      );
      return res.end(readFileSync(fp));
    }
    if (path === "/api/show") {
      reveal(vault);
      return json({ ok: true });
    }
    if (path === "/api/models") return json(await engine.start());
    if (path === "/api/ask" && req.method === "POST") {
      const data = JSON.parse(await read(req, 500000));
      const ctrl = new AbortController();
      res.on("close", () => ctrl.abort());
      res.writeHead(200, { "Content-Type": "application/x-ndjson" });
      const send = (evt) => res.write(JSON.stringify(evt) + "\n");
      active++;
      try {
        await engine.run(data, send, ctrl.signal);
      } catch (e) {
        send({ error: e.message });
      } finally {
        active--;
        res.end();
      }
      return;
    }
    if (path === "/api/exit" && req.method === "POST") {
      json({ ok: true });
      return setTimeout(close, 250);
    }
    json({}, 404);
  } catch (e) {
    if (!res.headersSent) json({ error: e.message }, 500);
    else res.end();
  }
});
function close() {
  engine.stop();
  server.close();
  db.close();
  process.exit(0);
}
for (let event of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(event, close);
server.once("error", async (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  const address = "http://127.0.0.1:" + Number(process.env.FOLIO_PORT || 41467);
  try {
    const check = await (
      await fetch(address + "/folio-running", {
        signal: AbortSignal.timeout(1500),
      })
    ).json();
    if (check.app === "folio-study") {
      reveal(address);
      close();
      return;
    }
  } catch {}
  server.listen(0, "127.0.0.1");
});
server.on("listening", () => {
  origin = "http://127.0.0.1:" + server.address().port;
  console.log("Folio is open at " + origin);
  if (!process.env.FOLIO_HEADLESS) reveal(origin);
  setInterval(() => {
    if (!active && Date.now() - last > 180 * 60000) close();
  }, 60000).unref();
});
server.listen(Number(process.env.FOLIO_PORT || 41467), "127.0.0.1");
