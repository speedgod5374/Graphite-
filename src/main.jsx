import React, { useState as state, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  PanelLeft,
  PanelRight,
  BookOpen,
  FileText,
  Layers,
  NotebookPen,
  ChevronDown,
  ChevronRight,
  Plus,
  Folder,
  FolderOpen,
  FolderPlus,
  Clock3,
  History,
  PlusSquare,
  SquarePen,
  Check,
  MoreHorizontal,
  Ellipsis,
  Settings2,
  Settings,
  Search,
  FileUp,
  FilePlus2,
  Upload,
  CalendarDays,
  Brain,
  Bookmark,
  Maximize,
  Minimize,
  BookMarked,
  MessageCircle,
  MessageSquare,
  MessageSquarePlus,
  ArrowUp,
  Paperclip,
  Command,
  ChevronUp,
  Scan,
  Columns2,
  ChartNoAxesColumn,
  GraduationCap,
  Library,
  SendHorizontal,
  Square,
  X,
  CodeXml,
  PanelRightOpen,
  Copy,
  Eye,
  RotateCcw,
  BookText,
  ListChecks,
  FoldVertical,
  AlignLeft,
  Lightbulb,
  TextQuote,
  NotebookTabs,
  Quote,
  PenLine,
  Sun,
  Moon,
  FlaskConical,
  Waypoints,
} from "lucide-react";
import { Reader, Plain } from "./reader";
import { Dialog, Icon, DocIcon } from "./tools";
import {
  initial,
  doc,
  uid,
  autoCards,
  block,
  quiz,
  card,
  stamp,
  plan,
  deck,
  revise,
  cleanText,
  sourceFor,
  blocks,
  rankedPages,
  extract,
} from "./core.mjs";
import {
  desktop,
  api,
  load,
  save,
  sync,
  backup,
  restore,
  book,
} from "./storage";
import { ask, context, parseAction } from "./agent";
import "@fontsource/cmu-serif/500.css";
import "@fontsource/cmu-serif/500-italic.css";
import "@fontsource/cmu-serif/700.css";
import "katex/dist/katex.min.css";
import "./style.css";

const byId = (db, id) => db.docs.find((d) => d.id === id);
const emptyChat = () => ({ id: uid(), title: "New conversation", items: [] });
const navItems = [
  ["find", Search, "Search"],
  ["plan", CalendarDays, "Study plan"],
  ["review", Layers, "Flashcards"],
  ["progress", ChartNoAxesColumn, "Progress"],
];
function Sidebar({ app }) {
  const { db, d, modal, open, nav, setNav, prefs } = app;
  const collapsed =
    db.prefs.folders ?? db.subjects.filter((s) => s !== d.subject);
  const today = stamp();
  const count = useMemo(
    () => deck(db).filter((c) => c.stat.due <= today).length,
    [db.docs, db.cards, today],
  );
  return (
    <aside className="sidebar">
      <div className="row brand spread">
        <div className="row">
          <span className="logomark" />
          Folio
        </div>
        <Icon
          i={PanelLeft}
          title="Hide sidebar"
          onClick={() => setNav(false)}
        />
      </div>
      <nav>
        {navItems.map(([k, I, t]) => (
          <button key={k} onClick={() => modal(k)}>
            <I />
            {t}
            {k === "find" ? (
              <kbd>⌘ K</kbd>
            ) : k === "review" && count > 0 ? (
              <small className="badge">{count}</small>
            ) : null}
          </button>
        ))}
      </nav>
      <div className="row navtitle">
        <span>Library</span>
        <Icon
          i={FolderPlus}
          title="New subject"
          onClick={() => modal("folder")}
        />
        <Icon
          i={Plus}
          title="New page"
          onClick={() => {
            app.setSubject("");
            modal("create");
          }}
        />
      </div>
      <div className="tree scroll">
        {db.subjects.map((s) => {
          const folded = collapsed.includes(s);
          return (
            <div key={s} className="subtree">
              <button
                className="sub"
                onClick={() =>
                  prefs({
                    folders: folded
                      ? collapsed.filter((x) => x !== s)
                      : [...collapsed, s],
                  })
                }
              >
                {folded ? <ChevronRight /> : <ChevronDown />}
                {folded ? <Folder /> : <FolderOpen />}
                <span>{s}</span>
              </button>
              {!folded && (
                <div className="leaves">
                  {db.docs
                    .filter((x) => x.subject === s)
                    .map((x) => (
                      <button
                        className={x.id === d.id ? "current" : ""}
                        key={x.id}
                        title={x.title}
                        onClick={() => open(x.id)}
                      >
                        <DocIcon d={x} />
                        <span>{x.title}</span>
                      </button>
                    ))}
                  <button
                    className="newleaf"
                    onClick={() => {
                      app.setSubject(s);
                      modal("create");
                    }}
                  >
                    <Plus />
                    New page
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="foot">
        <button onClick={() => modal("import")}>
          <Upload />
          Import files
        </button>
        <button onClick={() => modal("settings")}>
          <Settings />
          Settings
        </button>
      </div>
    </aside>
  );
}

function Agent({ app }) {
  const {
    db,
    d,
    model,
    modal,
    session,
    action,
    send,
    busy,
    draft,
    live,
    quote,
    setQuote,
    attach,
    sourceDoc,
  } = app;
  const [value, set] = state("");
  const box = useRef(),
    compose = useRef();
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [session.items.length, live, busy, session.id]);
  useEffect(() => {
    if (quote) compose.current?.focus();
  }, [quote]);
  function submit() {
    if (!busy && value.trim()) {
      send(value.trim());
      set("");
    }
  }
  function fresh() {
    const s = emptyChat();
    app.patch({ sessions: [s, ...db.sessions], session: s.id });
    set("");
    setQuote("");
    attach("");
  }
  const caught = session.items.at(-1)?.error;
  const actions = [
    [AlignLeft, "Summarize", "summary"],
    [ListChecks, "Quiz me", "practice"],
    [Layers, "Make flashcards", "cards"],
  ];
  return (
    <aside className="agent">
      <header className="row spread">
        <div className="row agentname">
          {desktop && model.id.includes("/") ? (
            <span className="oc">
              <i />
            </span>
          ) : (
            <MessageSquare />
          )}
          {desktop && model.id.includes("/") ? "OpenCode" : "Study assistant"}
        </div>
        <div className="row mini">
          <Icon
            i={History}
            disabled={!!busy}
            title="Conversations"
            onClick={() => modal("sessions")}
          />
          <Icon
            i={SquarePen}
            disabled={!!busy}
            title="New conversation"
            onClick={fresh}
          />
          <Icon
            i={PanelRight}
            title="Hide assistant"
            onClick={() => app.setChat(false)}
          />
        </div>
      </header>
      <div ref={box} className="messages scroll">
        {!session.items.length ? (
          <div className="welcome">
            <div className="quick">
              {actions.map(([I, t, id]) => (
                <button key={id} onClick={() => action(id)}>
                  <I />
                  {t}
                </button>
              ))}
            </div>
          </div>
        ) : (
          session.items.map((m, i) => (
            <div
              key={i}
              className={"message " + m.role + (m.error ? " failed" : "")}
            >
              {m.role === "assistant" && (
                <div className="row engineName">
                  <span className="oc">
                    <i />
                  </span>
                  {m.name || "Folio"}
                </div>
              )}
              <div className="chattext">
                <Plain>{m.text}</Plain>
              </div>
              {m.pages?.length > 0 && (
                <div className="row cites">
                  {m.pages.map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        app.savePos(m.src, p);
                        app.open(m.src);
                      }}
                    >
                      p. {p}
                    </button>
                  ))}
                </div>
              )}
              {m.target && (
                <button className="change" onClick={() => app.open(m.target)}>
                  <BookText />
                  {byId(db, m.target)?.title || "Archived page"}
                  <ChevronRight />
                </button>
              )}
              {m.role === "assistant" && !m.error && (
                <div className="row mini chatops">
                  <Icon
                    i={Copy}
                    title="Copy"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(m.text)
                        .then(() => app.notice("Copied"))
                        .catch(app.notify)
                    }
                  />
                  <button
                    onClick={() =>
                      app.add(
                        doc(
                          m.text.replace(/[#*]/g, "").slice(0, 34),
                          d.subject,
                          m.text,
                          "note",
                        ),
                      )
                    }
                  >
                    Save note
                  </button>
                  {m.before && (
                    <button onClick={() => app.undo(m)}>Undo edit</button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
        {busy && (
          <div className="botwork">
            <div className="row">
              <span className="spinner" />
              {busy}
            </div>
            {live && (
              <div className="chattext">
                <Plain>{live}</Plain>
              </div>
            )}
          </div>
        )}
        {caught && !busy && (
          <div className="quick">
            <button
              onClick={() =>
                send(session.items.findLast((x) => x.role === "user")?.text)
              }
            >
              <RotateCcw />
              Retry
            </button>
            <button onClick={() => modal("models")}>Choose model</button>
          </div>
        )}
      </div>
      <div className="dock">
        {app.loading && (
          <small className="connection">Connecting to OpenCode…</small>
        )}
        {app.connection && (
          <button className="connection" onClick={() => modal("models")}>
            OpenCode unavailable · Settings
          </button>
        )}
        <div className="composer">
          {quote && (
            <div className="row cite">
              <Quote />
              <span>{quote}</span>
              <Icon
                i={X}
                title="Clear selection"
                onClick={() => setQuote("")}
              />
            </div>
          )}
          <div className="row">
            <button className="context" onClick={() => modal("source")}>
              <DocIcon d={sourceDoc || d} />
              <span>{(sourceDoc || d).title}</span>
              <ChevronDown />
            </button>
            {sourceDoc && (
              <Icon i={X} title="Detach source" onClick={() => attach("")} />
            )}
          </div>
          <textarea
            ref={compose}
            placeholder={
              model.id === "tools"
                ? "Search or ask for a study aid…"
                : "Ask about anything…"
            }
            aria-label="Message"
            value={value}
            onChange={(e) => {
              set(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height =
                Math.min(160, e.target.scrollHeight) + "px";
            }}
            rows={2}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                submit();
                e.target.style.height = "";
              }
            }}
          />
          <div className="row controls">
            <Icon
              i={Plus}
              title="Attach a source"
              onClick={() => modal("source")}
            />
            <button
              className="model"
              onClick={() => modal("models")}
              title={model.label}
            >
              <span>{model.label}</span>
              <ChevronDown />
            </button>
            <button
              className="send"
              title={busy ? "Stop" : "Send"}
              onClick={() => (busy ? app.stop() : submit())}
              disabled={!busy && !value.trim()}
            >
              {busy ? <Square /> : <SendHorizontal />}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

function App({ start }) {
  const [db, setDB] = state(start),
    cur = useRef(start),
    queue = useRef(Promise.resolve()),
    pending = useRef(0),
    timer = useRef(),
    positions = useRef(null),
    [error, fail] = state("");
  const [nav, setNav] = state(innerWidth > 1050),
    [chat, setChat] = state(innerWidth > 760),
    [focus, setFocus] = state(false),
    [split, setSplit] = state(""),
    [edit, setEdit] = state(""),
    [view, modal] = state(""),
    [toast, tell] = state(""),
    [subject, setSubject] = state(""),
    [attached, attach] = state(""),
    [quote, setQuote] = state(""),
    [busy, working] = state(""),
    [live, writing] = state(""),
    [draft, preview] = state(null),
    [loading, connecting] = state(false),
    [connection, problem] = state(""),
    [available, list] = state([]),
    [system, scheme] = state(matchMedia("(prefers-color-scheme:dark)").matches),
    [closed, close] = state(false);
  const input = useRef(),
    uploadMode = useRef(),
    restoring = useRef(),
    flash = useRef(),
    abort = useRef(),
    reader = useRef(),
    [uploading, progress] = state("");
  const p = db.prefs,
    d = byId(db, db.active) || db.docs[0],
    session = db.sessions.find((x) => x.id === db.session) || db.sessions[0];
  if (!positions.current) {
    try {
      positions.current =
        JSON.parse(localStorage.getItem("folio.positions")) || {};
    } catch {
      positions.current = {};
    }
  }
  function notice(t) {
    clearTimeout(flash.current);
    tell(t);
    flash.current = setTimeout(() => tell(""), 3600);
  }
  const notify = (e) => notice(e.message || String(e));
  function flush() {
    clearTimeout(timer.current);
    if (!pending.current) return queue.current;
    pending.current = 0;
    const now = {
      ...cur.current,
      pos: { ...cur.current.pos, ...positions.current },
    };
    cur.current = now;
    queue.current = queue.current
      .then(async () => {
        const changed = await save(now);
        if (changed && cur.current === now) {
          setDB(changed);
          cur.current = changed;
        }
        fail("");
      })
      .catch((e) => fail(e.message || "Could not save. Export a backup."));
    return queue.current;
  }
  function schedule(delay = 250) {
    clearTimeout(timer.current);
    pending.current = 1;
    timer.current = setTimeout(flush, delay);
  }
  function change(fn) {
    let v = fn({
      ...cur.current,
      pos: { ...cur.current.pos, ...positions.current },
    });
    cur.current = v;
    setDB(v);
    schedule();
  }
  function patch(v) {
    change((b) => ({ ...b, ...v }));
  }
  function prefs(v) {
    change((b) => ({ ...b, prefs: { ...b.prefs, ...v } }));
  }
  function update(id, fn) {
    change((b) => ({
      ...b,
      docs: b.docs.map((x) => (x.id === id ? fn(x) : x)),
    }));
  }
  const scrollTimer = useRef();
  function saveScroll() {
    try {
      localStorage.setItem(
        "folio.positions",
        JSON.stringify(positions.current),
      );
    } catch {}
  }
  useEffect(() => {
    window.addEventListener("pagehide", saveScroll);
    return () => window.removeEventListener("pagehide", saveScroll);
  }, []);
  function savePos(id, value) {
    positions.current[id] = value;
    if (byId(cur.current, id)?.kind === "pdf")
      change((b) => ({ ...b, pos: { ...b.pos, [id]: value } }));
    else {
      clearTimeout(scrollTimer.current);
      scrollTimer.current = setTimeout(saveScroll, 300);
    }
  }
  function open(id, editing = false) {
    const x = byId(cur.current, id);
    if (!x) return notice("Restore this page from the archive first.");
    if (split === id) setSplit("");
    setEdit(editing ? id : "");
    modal("");
    setSubject("");
    setQuote("");
    attach("");
    if (innerWidth <= 1050) setNav(false);
    if (innerWidth <= 760) setChat(false);
    change((b) => ({
      ...b,
      active: id,
      tabs: b.tabs.includes(id) ? b.tabs : [...b.tabs, id],
      prefs: {
        ...b.prefs,
        folders: (
          b.prefs.folders || b.subjects.filter((y) => y !== d.subject)
        ).filter((y) => y !== x.subject),
      },
    }));
  }
  function add(x, editing = false) {
    change((b) => ({
      ...b,
      docs: [...b.docs, x],
      subjects: [...new Set([...b.subjects, x.subject])],
    }));
    open(x.id, editing);
  }
  function archive() {
    if (db.docs.length === 1) return;
    const docs = db.docs.filter((x) => x.id !== d.id),
      tabs = db.tabs.filter((id) => id !== d.id);
    patch({ archive: [d, ...db.archive], docs, tabs });
    open(tabs.at(-1) || docs[0].id);
  }
  function wiki(title) {
    const found = db.docs.find(
      (x) => x.title.toLowerCase() === title.toLowerCase(),
    );
    if (found) open(found.id);
    else add(doc(title, d.subject, "", "note"), true);
  }
  function source(doc, n) {
    if (!doc.source || !byId(db, doc.source))
      return notice("No linked PDF for this citation.");
    savePos(doc.source, n);
    open(doc.source);
  }
  function select(s) {
    setNav(innerWidth > 1050 && nav);
    setQuote(s);
    setChat(true);
    setFocus(false);
  }
  function mark(s, x) {
    const title = x.title + " · Highlights",
      base = db.docs.find((z) => z.title === title && z.subject === x.subject),
      text = "\n\n> " + s.replace(/\n/g, "\n> ") + "\n\n[[" + x.title + "]]";
    if (base) update(base.id, (y) => revise(y, y.body + text));
    else
      change((b) => ({
        ...b,
        docs: [...b.docs, doc(title, x.subject, text, "note")],
      }));
    notice("Saved to " + title);
  }
  function closeTab(id) {
    if (db.tabs.length === 1) return;
    const tabs = db.tabs.filter((x) => x !== id);
    patch({ tabs });
    if (d.id === id) open(tabs.at(-1));
  }
  async function connect() {
    if (loading) return;
    connecting(true);
    problem("");
    try {
      let models = [];
      if (desktop) {
        models = await (await api("models")).json();
        if (!models.length)
          problem(
            "No zero-cost models are connected. You can use on-device AI.",
          );
      }
      if (
        window.LanguageModel &&
        (await window.LanguageModel.availability().catch(() => false)) ===
          "available"
      )
        models.push({ id: "browser", label: "Browser AI" });
      list(models);
    } catch (e) {
      problem(e.message);
    } finally {
      connecting(false);
    }
  }
  const models = [
    ...available,
    { id: "tools", label: "Study tools" },
    { id: "ondevice", label: "On-device AI" },
  ];
  const model =
    models.find(
      (m) => m.id === p.model && (m.id !== "ondevice" || p.localOK),
    ) || (p.model ? models.find((m) => m.id === "tools") : models[0]);
  const sourceDoc = byId(db, attached);
  useEffect(() => {
    connect();
    const mq = matchMedia("(prefers-color-scheme:dark)"),
      m = (e) => scheme(e.matches);
    mq.addEventListener("change", m);
    const onHidden = () => {
      if (document.hidden) flush();
    };
    const poll = setInterval(
      async () => {
        if (pending.current || (document.hidden && !desktop)) return;
        await queue.current;
        const old = cur.current;
        try {
          await sync((data) => {
            if (old !== cur.current || pending.current || abort.current)
              return false;
            cur.current = data;
            setDB(data);
            positions.current = {};
            saveScroll();
            return true;
          });
        } catch (e) {
          if (desktop)
            fail("Desktop disconnected. Reopen Folio before editing.");
        }
      },
      desktop ? 6500 : 11000,
    );
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHidden);
    function resize() {
      if (innerWidth <= 1050) setNav(false);
      if (innerWidth <= 760) setChat(false);
    }
    window.addEventListener("resize", resize);
    return () => {
      clearInterval(poll);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onHidden);
      mq.removeEventListener("change", m);
    };
  }, []);
  useEffect(() => {
    document.title = d.title + " · Folio";
    document
      .querySelector(".tab.chosen")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    function hot(e) {
      if (view) return;
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const action = {
          k: () => modal("find"),
          b: () => setNav(!nav),
          e: () => d.kind !== "pdf" && setEdit(edit ? "" : d.id),
          j: () => setChat(!chat),
          s: () => flush(),
        }[e.key.toLowerCase()];
        if (action) {
          e.preventDefault();
          action();
        }
      }
      if (e.key === "Escape") {
        setFocus(false);
        if (innerWidth <= 1050) setNav(false);
        if (innerWidth <= 760) setChat(false);
        setQuote("");
      }
    }
    window.addEventListener("keydown", hot);
    return () => window.removeEventListener("keydown", hot);
  }, [view, nav, chat, d.id, edit]);
  function upload(mode) {
    uploadMode.current = mode;
    let el = input.current;
    el.multiple = mode !== "backup";
    el.webkitdirectory = mode === "folder";
    el.accept =
      mode === "backup" ? ".zip" : ".md,.txt,.pdf,.docx,.pptx,.markdown";
    el.value = "";
    el.click();
  }
  async function files(arr, mode) {
    if (!arr.length) return;
    if (mode === "backup") {
      restoring.current = arr[0];
      modal("restore");
      return;
    }
    modal("");
    let items = [],
      errors = [];
    try {
      for (let f of arr) {
        if (f.webkitRelativePath?.split("/").some((s) => s.startsWith(".")))
          continue;
        if (!/\.(md|txt|pdf|docx|pptx|markdown)$/i.test(f.name)) continue;
        progress("Importing " + f.name);
        try {
          let title = f.name.replace(/\.[^.]+$/, ""),
            kind = /\.pdf$/i.test(f.name) ? "pdf" : "note";
          const x = doc(
            title,
            f.webkitRelativePath?.split("/").at(-2) || d.subject,
            "",
            kind,
          );
          if (kind === "pdf") {
            let meta = await (
              await import("./pdf")
            ).indexPDF(f, x.id, progress);
            Object.assign(x, meta);
            if (meta.scanned) errors.push(title + " has no searchable text.");
          } else if (/\.docx$/i.test(f.name)) {
            const mammoth = (await import("mammoth/mammoth.browser.min.js"))
              .default;
            x.body = (
              await mammoth.extractRawText({
                arrayBuffer: await f.arrayBuffer(),
              })
            ).value;
          } else if (f.name.toLowerCase().endsWith(".pptx"))
            x.body = await (await import("./slides")).slides(f);
          else x.body = await f.text();
          items.push(x);
        } catch (e) {
          errors.push(f.name + " · " + e.message);
        }
      }
      if (items.length) {
        change((b) => ({
          ...b,
          docs: [...b.docs, ...items],
          subjects: [
            ...new Set([...b.subjects, ...items.map((x) => x.subject)]),
          ],
        }));
        open(items[0].id);
      }
      notice(
        errors.length
          ? errors.join("\n")
          : items.length
            ? items.length + " imported"
            : "Choose PDF, DOCX, PPTX, TXT or Markdown.",
      );
    } finally {
      progress("");
    }
  }
  async function doRestore() {
    try {
      modal("");
      progress("Backing up library…");
      await backup(cur.current);
      progress("Reading backup…");
      const x = await restore(restoring.current);
      positions.current = {};
      saveScroll();
      setSplit("");
      setEdit("");
      attach("");
      setQuote("");
      change(() => ({
        ...x,
        prefs: { ...x.prefs, localOK: false, model: "tools" },
      }));
      await flush();
      notice("Library restored");
    } catch (e) {
      notify(e);
    } finally {
      progress("");
    }
  }
  const append = (s, item) =>
    change((b) => ({
      ...b,
      sessions: b.sessions.map((x) =>
        x.id !== s
          ? x
          : {
              ...x,
              title: !x.items.length ? item.text.slice(0, 48) : x.title,
              items: [...x.items, item],
            },
      ),
    }));
  function undo(m) {
    const target = byId(db, m.target);
    if (!target || target.updated !== m.at) {
      if (target) open(m.target);
      modal("history");
      return;
    }
    update(m.target, (x) => revise(x, m.before));
    notice("Edit undone");
  }
  function stop() {
    abort.current?.abort();
    abort.current = null;
    working("");
    writing("");
    preview(null);
  }
  function action(type) {
    if (type === "practice" && !sourceDoc && blocks(d.body, "check").length)
      return modal("practice");
    const request = {
      summary: "Summarize this page in clear, concise notes.",
      practice: "Create a practice lesson with challenging questions.",
      cards: "Make flashcards from this material.",
    }[type];
    send(request, type);
  }
  async function send(request, type = "") {
    if (abort.current || !request) return;
    if (loading && desktop && !p.model) {
      notice("Still connecting. Choose Study tools for immediate offline use.");
      return;
    }
    setChat(true);
    setFocus(false);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const signal = ctrl.signal;
    const s = session.id,
      origin = d,
      src = sourceFor(db, d, request, attached);
    const reply = (m) => {
      if (!signal.aborted)
        append(s, { role: "assistant", name: model.label, ...m });
    };
    append(s, { text: request, role: "user" });
    working("Reading " + (src || d).title + "…");
    setQuote("");
    try {
      if (
        !src &&
        /\b(?:chapter|ch\.)\s*\d+/i.test(request) &&
        !new RegExp(request.match(/\b(?:chapter|ch\.)\s*\d+/i)[0], "i").test(
          d.title + " " + d.body,
        )
      )
        throw Error(
          "I couldn’t identify the textbook. Use the + button to attach it.",
        );
      if (model.id === "tools") {
        const data =
          src?.kind === "pdf"
            ? extract(
                await book(src.assetId || src.id),
                type ? "this page" : request,
                db.pos[src.id] || 1,
              )
            : null;
        if (data?.error) throw Error(data.error);
        signal.throwIfAborted();
        const text = quote || data?.text || src?.body || d.body,
          body = cleanText(text),
          label = (src || d).title;
        const cites = data ? { pages: data.selected, src: src.id } : {};
        const formula = request.match(
          /^(?:plot|graph)\s+(?:y\s*=\s*)?([-a-z0-9\s+*/^().]+)$/i,
        );
        if (
          formula ||
          /^(?:show|add|draw|create) (?:a |an |the )?(?:interactive )?(unit circle|diffusion model)$/i.test(
            request,
          )
        ) {
          const x = doc(
            formula
              ? "Graph · " + formula[1]
              : /circle/i.test(request)
                ? "Unit circle lab"
                : "Diffusion lab",
            d.subject,
            formula
              ? block("graph", formula[1])
              : block(/circle/i.test(request) ? "circle" : "diffusion", ""),
          );
          add(x);
          reply({ text: "Added the interactive model.", target: x.id });
          return;
        }
        if (!body)
          throw Error("Write a few sentences or attach a document first.");
        if (
          type === "cards" ||
          type === "practice" ||
          /flash\s*cards?|quiz|practice/i.test(request)
        ) {
          const rows = autoCards(text).filter(
            (c) =>
              type === "cards" ||
              /flash\s*card/i.test(request) ||
              c.front.includes("[ … ]"),
          );
          if (rows.length < 2)
            throw Error(
              "I need at least two complete sentences to build a recall set.",
            );
          const cards = type === "cards" || /flash\s*card/i.test(request);
          const output = rows
            .map((r, i) => {
              if (cards) return card(r.front, r.back);
              const others = [...new Set(rows.map((x) => x.back))]
                .filter((x) => x !== r.back)
                .slice(0, 3);
              if (!others.length) return card(r.front, r.back);
              const k = (i * 3 + 1) % (others.length + 1);
              others.splice(k, 0, r.back);
              return quiz(r.front, others, k, r.front.replace("[ … ]", r.back));
            })
            .join("\n");
          let x = doc(
            label + (cards ? " (cards)" : " (exercises)"),
            d.subject,
            output,
            cards ? "cards" : "lesson",
          );
          if (src) x.source = src.id;
          add(x);
          reply({
            text:
              "Created " +
              rows.length +
              " fill-in prompts from the source text.",
            target: x.id,
            ...cites,
          });
          if (!cards && blocks(output, "check").length) modal("practice");
        } else if (
          type === "summary" ||
          /summar|notes|chapter|teach|lesson/i.test(request)
        ) {
          const paras = body
            .split(/(?<=[.?!])\s+/)
            .filter((x) => x.length > 28 && x.length < 550);
          const texts =
            paras.length <= 5
              ? paras
              : Array.from(
                  { length: 5 },
                  (_, i) => paras[Math.floor((i * paras.length) / 5)],
                );
          const cards = autoCards(text).slice(0, 4);
          const summary = texts.length
            ? texts.map((x) => "- " + x).join("\n\n")
            : body.slice(0, 560);
          let x = doc(
            label + " (notes)",
            d.subject,
            "Excerpts from [[" +
              label +
              "]]\n\n" +
              summary +
              (data
                ? "\n\n" +
                  data.selected.map((p) => "[PDF p. " + p + "]").join(" ")
                : "") +
              (cards.length
                ? "\n\n## Review questions\n" +
                  cards.map((c) => card(c.front, c.back)).join("")
                : ""),
            "note",
          );
          if (src) x.source = src.id;
          add(x);
          reply({
            text: "Saved excerpts and " + cards.length + " review questions.",
            target: x.id,
            ...cites,
          });
        } else {
          const hits = rankedPages(body.split(/(?<=[.?!])\s+/), request, 3);
          reply({
            text:
              (hits.length
                ? "**Matching passages**\n\n" +
                  hits.map((x) => "> " + x.text).join("\n\n")
                : "No matching passage found.") +
              "\n\nStudy tools search your material. For a generated explanation or custom edit, choose an AI model in the composer.",
            ...cites,
          });
        }
        return;
      }
      if (model.id.includes("/") && p.sent !== model.id) {
        if (
          !confirm(
            "Send your request, selected page excerpts, relevant attempts and recent chat to " +
              model.label +
              " through OpenCode? Free providers may retain inputs. Only send material you are comfortable sharing.",
          )
        )
          throw Error(
            "Nothing sent. Choose on-device AI to keep content local.",
          );
        prefs({ sent: model.id });
      }
      const ctx = await context(
        db,
        d,
        request + (type && src?.kind === "pdf" ? " Use this page." : ""),
        quote,
        src,
        ["ondevice", "browser"].includes(model.id),
      );
      signal.throwIfAborted();
      working("Thinking…");
      const answer = await ask(
        model.id,
        ctx,
        (t) => {
          if (signal.aborted) return;
          const a = parseAction(t, true);
          writing(a.answer);
          if (a.op && a.op !== "schedule") {
            working("Writing " + (a.title || d.title) + "…");
            preview({
              ...d,
              origin: d.id,
              title: a.title || d.title,
              body: a.op === "append" ? d.body + "\n" + a.body : a.body,
            });
          } else working("Responding…");
        },
        signal,
        (t) => {
          if (!signal.aborted) working(t);
        },
      );
      signal.throwIfAborted();
      const a = parseAction(answer);
      const result = { text: a.answer, pages: ctx.pages, src: src?.id };
      const latest = byId(cur.current, d.id);
      if (
        a.op === "schedule" &&
        /^\d{4}-\d\d-\d\d$/.test(a.title) &&
        !isNaN(Date.parse(a.title))
      ) {
        change((b) => ({
          ...b,
          tasks: [...b.tasks, ...plan(a.body || d.title, a.title, d.id)],
        }));
        result.text += "\n\nAdded three reviews to your study plan.";
        modal("plan");
      } else if (a.op && a.body) {
        if (
          a.op === "lesson" ||
          d.kind === "pdf" ||
          !latest ||
          latest.body !== origin.body ||
          (a.op === "replace" && d.body.length > 14400)
        ) {
          const x = doc(
            a.title || d.title + " · Study guide",
            d.subject,
            a.body,
            type === "cards" ? "cards" : type === "summary" ? "note" : "lesson",
          );
          if (src?.kind === "pdf") x.source = src.id;
          add(x);
          result.target = x.id;
        } else {
          const x = revise(
            latest,
            a.op === "append" ? latest.body + "\n\n" + a.body : a.body,
          );
          result.before = latest.body;
          result.at = x.updated;
          result.target = x.id;
          update(x.id, () => x);
          setEdit("");
        }
        result.text ||= "Saved the new material in your library.";
      } else if (
        (type ||
          /^(?:teach|build|create|make|write|generate)\b/i.test(request)) &&
        answer &&
        !answer.includes(":::") &&
        answer.length > 140
      ) {
        const x = doc(
          answer.match(/^# ([^\n]+)/)?.[1]?.trim() ||
            d.title +
              ({
                cards: " (cards)",
                summary: " (notes)",
                practice: " (exercises)",
              }[type] || " (lesson)"),
          d.subject,
          answer,
        );
        if (src?.kind === "pdf") x.source = src.id;
        add(x);
        result.target = x.id;
        result.text = "Saved the response as a study page.";
      }
      reply(result);
    } catch (e) {
      if (!signal.aborted)
        reply({
          text: e.message || "Unable to complete that request.",
          error: true,
        });
    } finally {
      if (abort.current === ctrl) stop();
    }
  }
  function resize(e) {
    const el = reader.current;
    function move(ev) {
      el.style.setProperty(
        "--panel",
        Math.max(
          284,
          Math.min(innerWidth * 0.48, innerWidth - ev.clientX - 14),
        ) + "px",
      );
    }
    function end() {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", end);
      prefs({ panel: el.style.getPropertyValue("--panel") });
    }
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", end);
  }
  async function quit() {
    await flush();
    if (error) return;
    await api("exit", "POST");
    close(true);
  }
  const app = {
    db,
    d,
    nav,
    setNav,
    view,
    modal,
    change,
    update,
    add,
    open,
    prefs,
    patch,
    archive,
    notice,
    notify,
    toast,
    edit,
    setEdit,
    scrollPosition: (id) => positions.current[id] ?? db.pos[id] ?? 0,
    savePos,
    wiki,
    source,
    select,
    mark,
    upload,
    doRestore,
    quote,
    setQuote,
    attach,
    sourceDoc,
    available,
    models,
    connect,
    connection,
    loading,
    model,
    send,
    stop,
    action,
    undo,
    busy,
    live,
    draft,
    session,
    setChat,
    setSplit,
    subject,
    setSubject,
    quit,
  };
  const side = byId(db, split),
    dark = p.theme === "dark" || (p.theme === "system" && system);
  if (closed)
    return (
      <div className="placeholder">
        Folio is closed. You can close this tab.
      </div>
    );
  return (
    <div
      ref={reader}
      className={[
        "desk",
        dark ? "dark" : "",
        nav && !focus ? "hasNav" : "",
        chat && !focus ? "hasChat" : "",
        focus ? "focus" : "",
        side ? "split" : "",
      ].join(" ")}
      style={{
        "--theme": p.accent,
        "--font": p.size + "px",
        "--panel": p.panel,
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files.length)
          files([...e.dataTransfer.files], "doc");
      }}
    >
      <input
        hidden
        type="file"
        ref={input}
        onChange={(e) => files([...e.target.files], uploadMode.current)}
      />
      {nav && !focus && (
        <>
          <div className="scrim" onClick={() => setNav(false)} />
          <Sidebar app={app} />
        </>
      )}
      <main>
        <div className="row top">
          {!nav && !focus && (
            <Icon
              i={PanelLeft}
              title="Show sidebar"
              onClick={() => setNav(true)}
            />
          )}
          <div className="tabs row">
            {db.tabs.map((id) => {
              let x = byId(db, id);
              return (
                x && (
                  <div
                    key={id}
                    className={"row tab " + (x === d ? "chosen" : "")}
                  >
                    <button onClick={() => open(id)}>
                      <DocIcon d={x} />
                      <span>{x.title}</span>
                    </button>
                    {db.tabs.length > 1 && (
                      <Icon
                        i={X}
                        title={"Close " + x.title}
                        onClick={() => closeTab(x.id)}
                      />
                    )}
                  </div>
                )
              );
            })}
          </div>
          <Icon
            i={Plus}
            title="Create page"
            onClick={() => {
              setSubject("");
              modal("create");
            }}
          />
          <div className="row rightTools">
            {d.kind !== "pdf" && (
              <Icon
                title={edit ? "Read page" : "Edit Markdown"}
                lit={!!edit}
                i={edit ? Check : PenLine}
                onClick={() => setEdit(edit ? "" : d.id)}
              />
            )}
            <Icon
              i={Columns2}
              title="Split view"
              lit={!!side}
              onClick={() => (side ? setSplit("") : modal("split"))}
            />
            <Icon
              title={focus ? "Exit focus" : "Focus"}
              i={focus ? Minimize : Maximize}
              onClick={() => setFocus(!focus)}
            />
            <Icon
              title="Page options"
              i={Ellipsis}
              onClick={() => modal("tools")}
            />
            {(!chat || focus) && (
              <Icon
                title="Show assistant"
                i={PanelRightOpen}
                onClick={() => {
                  setChat(true);
                  setFocus(false);
                }}
              />
            )}
          </div>
        </div>
        <div className="panes">
          <section className="pane">
            <Reader key={d.id} d={d} app={app} />
          </section>
          {side && (
            <section className="pane secondary">
              <div className="row spread">
                <button
                  onClick={() => {
                    open(side.id);
                    setSplit(d.id);
                  }}
                >
                  <DocIcon d={side} />
                  {side.title}
                </button>
                <Icon title="Close split" i={X} onClick={() => setSplit("")} />
              </div>
              <Reader key={side.id} d={side} side app={app} />
            </section>
          )}
        </div>
      </main>
      {chat && !focus && (
        <>
          <div className="resize" onPointerDown={resize} />
          <Agent app={app} />
        </>
      )}
      {!!view && <Dialog key={view} app={app} />}
      {((toast && !view) || error || uploading) && (
        <div className="toast" role="status">
          {error || uploading || toast}
          {error && (
            <button onClick={() => backup(cur.current).catch(notify)}>
              Export backup
            </button>
          )}
        </div>
      )}
    </div>
  );
}

class Boundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(e) {
    return { error: e.message };
  }
  render() {
    return this.state.error ? (
      <div className="placeholder">
        <h2>Couldn’t display this page.</h2>
        {this.state.error}
        <button onClick={() => location.reload()}>Reload</button>
        <button onClick={() => load().then(backup)}>Export library</button>
      </div>
    ) : (
      this.props.children
    );
  }
}
const root = createRoot(document.querySelector("#root"));
load()
  .then((data) =>
    root.render(
      <Boundary>
        <App start={data} />
      </Boundary>,
    ),
  )
  .catch((e) =>
    root.render(
      <div className="placeholder">
        Your study library could not be opened. {e.message}
        <button onClick={() => location.reload()}>Retry</button>
      </div>,
    ),
  );
