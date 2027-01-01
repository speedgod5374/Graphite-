import React, { useEffect, useState, useRef } from "react";
import * as pdf from "pdfjs-dist/build/pdf.mjs";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  TextSearch,
  BookOpen,
  CaseSensitive,
} from "lucide-react";
import { asset, book } from "./storage";
import { rankedPages } from "./core.mjs";
pdf.GlobalWorkerOptions.workerSrc = worker;
const resources = import.meta.env.DEV
  ? "/node_modules/pdfjs-dist/"
  : "/pdf-resources/";
function read(bytes) {
  return pdf.getDocument({
    data: bytes,
    cMapUrl: resources + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: resources + "standard_fonts/",
    wasmUrl: resources + "wasm/",
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
}
export async function indexPDF(file, id, progress) {
  if (file.size > 500000000) throw Error("Please import a PDF under 500 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await read(bytes);
  try {
    const pages = [],
      outline = [];
    const items = await doc.getOutline().catch(() => null);
    async function visit(list, depth = 0) {
      for (let entry of list || []) {
        try {
          const dest =
            typeof entry.dest === "string"
              ? await doc.getDestination(entry.dest)
              : entry.dest;
          if (dest) {
            const p =
              typeof dest[0] === "number"
                ? dest[0]
                : await doc.getPageIndex(dest[0]);
            outline.push({ title: entry.title, page: p + 1, depth });
          }
        } catch {}
        await visit(entry.items, depth + 1);
      }
    }
    await visit(items);
    for (let i = 1; i <= doc.numPages; i++) {
      if (i % 4 === 0 || i === 1)
        progress("Indexing page " + i + " of " + doc.numPages);
      let page = await doc.getPage(i),
        s = "";
      try {
        for (const t of (await page.getTextContent()).items)
          if (t.str !== undefined) s += t.str + (t.hasEOL ? "\n" : " ");
      } catch {}
      pages.push(s);
      page.cleanup();
    }
    await asset(id, "pdf", new Uint8Array(await file.arrayBuffer()));
    await asset(
      id,
      "json",
      new TextEncoder().encode(JSON.stringify({ pages, outline })),
    );
    return { length: pages.length, scanned: !pages.some((s) => s.trim()) };
  } finally {
    await doc.destroy();
  }
}
export default function PDF({ d, page, setPage }) {
  const [data, setData] = useState(),
    [paper, setPaper] = useState(),
    [query, setQuery] = useState(""),
    [zoom, setZoom] = useState(1),
    [error, setError] = useState(""),
    [text, setText] = useState(false),
    [width, setWidth] = useState(0);
  const canvas = useRef(),
    wrap = useRef();
  useEffect(() => {
    let dead = false,
      obj;
    const id = d.assetId || d.id;
    Promise.all([book(id), asset(id, "pdf").then(read)])
      .then(([a, b]) => {
        if (dead) {
          b.destroy();
          return;
        }
        obj = b;
        setPaper(b);
        setData(a);
      })
      .catch((e) => setError(e.message));
    const ob = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ob.observe(wrap.current);
    return () => {
      dead = true;
      ob.disconnect();
      obj?.destroy();
    };
  }, [d.id]);
  useEffect(() => {
    if (!paper || text || !width) return;
    let dead = false,
      job;
    paper
      .getPage(page)
      .then((p) => {
        if (dead) return;
        const c = canvas.current,
          w = (width - 30) * zoom,
          ratio = Math.min(2, devicePixelRatio),
          scale = w / p.getViewport({ scale: 1 }).width;
        const viewport = p.getViewport({ scale: scale * ratio });
        c.width = viewport.width;
        c.height = viewport.height;
        c.style.width = w + "px";
        job = p.render({
          canvas: c,
          canvasContext: c.getContext("2d"),
          viewport,
        });
        return job.promise;
      })
      .catch((e) => {
        if (!dead) setError(e.message);
      });
    return () => {
      dead = true;
      job?.cancel();
    };
  }, [paper, page, zoom, text, width]);
  useEffect(() => {
    wrap.current?.scrollTo(0, 0);
  }, [page]);
  const jump = (n) => {
    setPage(Math.min(d.length, Math.max(1, n)));
    setQuery("");
  };
  const results = query && data ? rankedPages(data.pages, query, 12) : [];
  return (
    <div className="pdfview">
      <div className="row pdfhead">
        <button
          title="Previous page"
          disabled={page === 1}
          onClick={() => jump(page - 1)}
        >
          <ChevronLeft />
        </button>
        <input
          className="pageno"
          key={page}
          type="number"
          aria-label="Page"
          min="1"
          max={d.length}
          defaultValue={page}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.target.blur();
          }}
          onBlur={(e) => jump(parseInt(e.target.value) || page)}
        />{" "}
        / {d.length}
        <button
          title="Next page"
          disabled={page === d.length}
          onClick={() => jump(page + 1)}
        >
          <ChevronRight />
        </button>
        <button
          title="Zoom out"
          onClick={() => setZoom(Math.max(0.5, zoom - 0.2))}
        >
          <Minus />
        </button>
        <button
          title="Zoom in"
          onClick={() => setZoom(Math.min(3, zoom + 0.2))}
        >
          <Plus />
        </button>
        <button title="Toggle selectable text" onClick={() => setText(!text)}>
          {text ? <BookOpen /> : <CaseSensitive />}
        </button>
        {data?.outline.length > 0 && (
          <select
            value=""
            aria-label="Contents"
            onChange={(e) => jump(+e.target.value)}
          >
            <option disabled value="">
              Contents
            </option>
            {data.outline.map((o, i) => (
              <option key={i} value={o.page}>
                {"· ".repeat(o.depth) + o.title}
              </option>
            ))}
          </select>
        )}
        <input
          aria-label="Find in PDF"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find in PDF"
        />
      </div>
      {query && (
        <div className="results">
          {results.length
            ? results.map((r) => (
                <button key={r.page} onClick={() => jump(r.page)}>
                  p. {r.page} · {r.text.slice(0, 100)}
                </button>
              ))
            : "No matching text"}
        </div>
      )}
      <div ref={wrap} className="pdfwrap">
        {error ? (
          <p>{error}</p>
        ) : !paper ? (
          <p>Opening PDF…</p>
        ) : text ? (
          <article style={{ whiteSpace: "pre-wrap" }}>
            {data.pages[page - 1] || "This page has no text layer."}
          </article>
        ) : (
          <canvas ref={canvas} />
        )}
      </div>
    </div>
  );
}
