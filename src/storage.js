import { get, set, update } from "idb-keyval";
import { strToU8, strFromU8, zip, unzip } from "fflate";
import { initial, uid, updateStarters } from "./core.mjs";
const token = document.querySelector('meta[name="folio-desktop"]')?.content;
export const desktop = !!token;
let rev = 0;
const key = "folio-v1";
export async function api(path, method = "GET", body, signal) {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "x-folio": token, "x-revision": String(rev) },
    body,
    signal,
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => ({}))).error || "Could not open " + path,
    );
  return res;
}
async function current() {
  return desktop ? (await api("state")).json() : (await get(key)) || { rev: 0 };
}
export async function load() {
  const s = await current();
  rev = s.rev;
  if (!s.data) {
    let data = initial();
    await save(data);
    return data;
  }
  const updated = updateStarters(s.data);
  if (updated !== s.data) return (await save(updated)) || updated;
  return s.data;
}
export async function save(data) {
  if (desktop) {
    const res = await (
      await api("state", "PUT", JSON.stringify({ version: rev, data }))
    ).json();
    rev = res.rev;
    return res.changes;
  }
  let old = rev;
  await update(key, (s) => {
    if ((s?.rev || 0) !== old)
      throw Error(
        "Library changed in another tab. Back up this window before reloading.",
      );
    return { rev: old + 1, data };
  });
  rev = old + 1;
}
export async function sync(accept) {
  const old = rev;
  const s = desktop ? await (await api("version")).json() : await current();
  if (s.data && old === rev && s.rev > old && accept(s.data)) rev = s.rev;
}
export async function asset(id, ext, bytes) {
  if (bytes !== undefined) {
    if (desktop) await api("asset/" + id + "." + ext, "PUT", bytes);
    else await set(id + "." + ext, bytes);
    return;
  }
  if (desktop)
    return new Uint8Array(
      await (await api("asset/" + id + "." + ext)).arrayBuffer(),
    );
  const result = await get(id + "." + ext);
  if (!result)
    throw Error("Missing source file. Import the original PDF again.");
  return result;
}
const books = new Map();
export async function book(id) {
  if (!books.has(id)) {
    if (books.size > 2) books.clear();
    books.set(id, JSON.parse(strFromU8(await asset(id, "json"))));
  }
  return books.get(id);
}
export function download(name, bytes) {
  const blob = new Blob([bytes]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function backup(data) {
  const files = { "folio.json": strToU8(JSON.stringify(data)) };
  for (const d of [...data.docs, ...data.archive]) {
    const name = (d.subject + "/" + d.title)
      .replace(/[^a-zA-Z0-9 ()_\u00c0-\uffff.-]/g, "_")
      .replace(/^\.+/, "");
    if (d.kind === "pdf") {
      for (const ext of ["pdf", "json"])
        files["Sources/" + d.id + "." + ext] = [
          await asset(d.assetId || d.id, ext),
          { level: 0 },
        ];
    } else
      files["Markdown/" + name + "-" + d.id.slice(0, 6) + ".md"] = strToU8(
        d.body,
      );
  }
  const bytes = await new Promise((ok, no) =>
    zip(files, { level: 3 }, (e, d) => (e ? no(e) : ok(d))),
  );
  download("Folio-backup.zip", bytes);
}
export async function restore(file) {
  let total = 0;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const files = await new Promise((ok, no) =>
    unzip(
      bytes,
      {
        filter: (x) =>
          (total += x.originalSize) < 850000000 && !x.name.includes(".."),
      },
      (e, d) => (e ? no(e) : ok(d)),
    ),
  );
  if (!files["folio.json"]) throw Error("Choose a Folio backup ZIP.");
  const data = JSON.parse(strFromU8(files["folio.json"]));
  if (
    data.v !== 1 ||
    !data.docs.length ||
    !data.sessions?.length ||
    !data.subjects?.length ||
    !data.docs.some((d) => d.id === data.active)
  )
    throw Error("Invalid Folio library.");
  for (const d of [...data.docs, ...data.archive]) {
    if (
      typeof d.body !== "string" ||
      typeof d.title !== "string" ||
      !/^[\w-]{1,90}$/.test(d.id)
    )
      throw Error("Invalid backup entry");
    if (d.kind === "pdf") {
      const id = uid();
      for (let ext of ["json", "pdf"]) {
        const entry = files["Sources/" + d.id + "." + ext];
        if (!entry) throw Error("A source is missing from the backup.");
        await asset(id, ext, entry);
      }
      // Keep document references intact, even when the restored PDF differs.
      d.assetId = id;
    }
  }
  books.clear();
  return data;
}
