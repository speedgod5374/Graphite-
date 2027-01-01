import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  BookOpen,
  PanelLeft,
  Plus,
  Trash2,
  CalendarDays,
  NotebookPen,
  Layers,
  FileText,
  Check,
  FilePlus2,
  Clock3,
  FolderOpen,
  RotateCcw,
  FileDown,
  Save,
  Settings2,
  BookMarked,
  SquarePen,
  Copy,
  FolderPlus,
  X,
  FileUp,
  Import,
  Sun,
  Moon,
  Archive,
  History,
  Brain,
  CheckCheck,
  Library,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  doc,
  block,
  stamp,
  shift,
  rate,
  uid,
  deck,
  revise,
  plan,
  blocks,
  rankedPages,
} from "./core.mjs";
import { Plain, Flash, Checkpoint } from "./reader";
import { desktop, api, backup, book, asset, download } from "./storage";
export function DocIcon({ d }) {
  const I =
    { pdf: FileText, note: NotebookPen, cards: Layers, lesson: BookOpen }[
      d.kind
    ] || FileText;
  return <I />;
}
export function Icon({ i: I, title, onClick, lit, children, ...rest }) {
  return (
    <button
      className={"icon " + (lit ? "lit" : "")}
      aria-label={title}
      title={title}
      onClick={onClick}
      {...rest}
    >
      <I />
      {children}
    </button>
  );
}
function Find({ app }) {
  const { db, open, savePos } = app;
  const [q, set] = useState(""),
    [pdfs, found] = useState([]);
  useEffect(() => {
    let dead = false;
    const t = setTimeout(async () => {
      if (!q.trim()) {
        found([]);
        return;
      }
      let results = [];
      for (let d of db.docs.filter((x) => x.kind === "pdf")) {
        try {
          const b = await book(d.assetId || d.id);
          for (const p of rankedPages(b.pages, q, 3)) results.push({ d, p });
        } catch {}
      }
      if (!dead) found(results);
    }, 250);
    return () => {
      dead = true;
      clearTimeout(t);
    };
  }, [q]);
  const list = db.docs.filter((d) =>
    (d.title + " " + d.subject + " " + d.body)
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <>
      <input
        autoFocus
        className="wide"
        value={q}
        onChange={(e) => set(e.target.value)}
        placeholder="Search titles, notes and PDFs"
        onKeyDown={(e) => {
          if (e.key === "Enter" && list.length) open(list[0].id);
        }}
      />
      <div className="listing">
        {list.map((d) => (
          <button key={d.id} onClick={() => open(d.id)}>
            <DocIcon d={d} />
            {d.title}
            <small>{d.subject}</small>
          </button>
        ))}
        {pdfs.map(({ d, p }) => (
          <button
            key={d.id + p.page}
            onClick={() => {
              savePos(d.id, p.page);
              open(d.id);
            }}
          >
            <FileText />
            {d.title} · p. {p.page}
          </button>
        ))}
        {!list.length && !pdfs.length && <p>No results for this search.</p>}
      </div>
    </>
  );
}
function Create({ app, kind }) {
  const { db, d, add, update, modal, change, notice } = app;
  const [sub, setSub] = useState(
      (kind === "create" && app.subject) || d.subject,
    ),
    [folder, setFolder] = useState(""),
    [title, setTitle] = useState(kind === "rename" ? d.title : ""),
    [type, setType] = useState("note");
  const subject = sub || folder.trim();
  function submit(e) {
    e.preventDefault();
    if (!subject || (!title.trim() && kind !== "folder")) return;
    const name = title.trim();
    if (kind === "folder") {
      if (db.subjects.includes(subject))
        return notice("Subject already exists.");
      change((b) => ({ ...b, subjects: [...b.subjects, subject] }));
      modal("");
      return;
    }
    if (
      db.docs.some(
        (x) =>
          x.subject === subject &&
          x.title === name &&
          (kind !== "rename" || x.id !== d.id),
      )
    )
      return notice("There is already a page with that name.");
    if (kind === "rename") {
      change((b) => ({
        ...b,
        subjects: [...new Set([...b.subjects, subject])],
        docs: b.docs.map((x) => {
          let y = x.id === d.id ? { ...x, title: name, subject } : x;
          return y.body.includes("[[" + d.title + "]]")
            ? revise(
                y,
                y.body.replaceAll("[[" + d.title + "]]", "[[" + name + "]]"),
              )
            : y;
        }),
      }));
      modal("");
    } else add(doc(name, subject, "", type), true);
  }
  return (
    <form onSubmit={submit} className="form">
      {kind !== "folder" && (
        <>
          <label>
            Title
            <input
              required
              autoFocus
              placeholder="Untitled"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          {kind === "create" && (
            <div className="row toggles">
              {["note", "lesson"].map((t) => (
                <button
                  key={t}
                  className={t === type ? "active" : ""}
                  type="button"
                  onClick={() => setType(t)}
                >
                  {t === "note" ? "Note" : "Lesson"}
                </button>
              ))}
            </div>
          )}
          <label>
            Subject
            <select value={sub} onChange={(e) => setSub(e.target.value)}>
              {db.subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
              <option value="">New subject…</option>
            </select>
          </label>
        </>
      )}
      {(!sub || kind === "folder") && (
        <label>
          New subject
          <input
            autoFocus
            required
            value={folder}
            onChange={(e) => {
              setSub("");
              setFolder(e.target.value);
            }}
            maxLength="60"
            placeholder="e.g. Chemistry"
          />
        </label>
      )}
      <button className="primary">
        {kind === "rename" ? "Save changes" : "Create"}
      </button>
    </form>
  );
}
function Planner({ app }) {
  const { db, d, change, open } = app;
  const [title, set] = useState(""),
    [date, on] = useState(stamp()),
    [exam, setExam] = useState(false);
  const tasks = [...db.tasks].sort(
    (a, b) => a.done - b.done || a.date.localeCompare(b.date),
  );
  return (
    <>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          const next = exam
            ? plan(title, date, d.id)
            : [{ id: uid(), date, title, doc: d.id, done: false }];
          change((b) => ({ ...b, tasks: [...b.tasks, ...next] }));
          set("");
        }}
      >
        <div className="row toggles">
          <button
            type="button"
            className={exam ? "" : "active"}
            onClick={() => setExam(false)}
          >
            Task
          </button>
          <button
            type="button"
            className={exam ? "active" : ""}
            onClick={() => setExam(true)}
          >
            Exam plan
          </button>
        </div>
        <input
          autoFocus
          placeholder={exam ? "Exam topic" : "What will you study?"}
          required
          value={title}
          onChange={(e) => set(e.target.value)}
        />
        <div className="row spread">
          <input
            aria-label="Due date"
            min={stamp()}
            type="date"
            value={date}
            onChange={(e) => on(e.target.value)}
            required
          />
          <button className="primary">
            <Plus />
            {exam ? "Plan reviews" : "Add task"}
          </button>
        </div>
      </form>
      <div className="listing">
        {tasks.map((t) => (
          <div key={t.id} className="row task">
            <input
              type="checkbox"
              aria-label="Completed"
              checked={t.done}
              onChange={() =>
                change((b) => ({
                  ...b,
                  tasks: b.tasks.map((y) =>
                    y.id === t.id ? { ...y, done: !y.done } : y,
                  ),
                }))
              }
            />
            <button onClick={() => open(t.doc)}>
              <div>
                <span style={{ textDecoration: t.done ? "line-through" : "" }}>
                  {t.title}
                </span>
                <small>
                  {t.date === stamp() ? "Today" : t.date} ·{" "}
                  {db.docs.find((x) => x.id === t.doc)?.title || "Archived"}
                </small>
              </div>
            </button>
            <Icon
              i={Trash2}
              title="Delete task"
              onClick={() =>
                change((b) => ({
                  ...b,
                  tasks: b.tasks.filter((y) => y.id !== t.id),
                }))
              }
            />
          </div>
        ))}
      </div>
    </>
  );
}
function Review({ app }) {
  const { db, change, modal, d } = app;
  const cards = deck(db);
  const [all, set] = useState(false),
    [done, finish] = useState([]),
    [newCard, create] = useState(false);
  const queue = cards
    .filter((c) => !done.includes(c.key) && (all || c.stat.due <= stamp()))
    .sort((a, b) => a.stat.due.localeCompare(b.stat.due));
  const c = queue[0];
  return (
    <>
      <div className="row spread">
        <span>
          {queue.length} {all ? "remaining" : "due"} · {cards.length} total
        </span>
        <div className="row">
          <button
            className="subtle"
            onClick={() => {
              set(!all);
              finish([]);
            }}
          >
            {all ? "Due only" : "All cards"}
          </button>
          <Icon title="New card" i={Plus} onClick={() => create(!newCard)} />
        </div>
      </div>
      {newCard && (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.target);
            const body = block("card", { front: f.get("q"), back: f.get("a") });
            if (d.kind === "pdf")
              app.add(doc("Cards · " + d.title, d.subject, body, "cards"));
            else app.update(d.id, (x) => revise(x, x.body + "\n" + body));
            create(false);
          }}
        >
          <input name="q" required placeholder="Front" />
          <input name="a" required placeholder="Back" />
          <button className="primary">Add to {d.title}</button>
        </form>
      )}
      {c ? (
        <>
          <Flash
            key={c.key}
            item={c}
            onRate={(i) => {
              change((b) => ({
                ...b,
                cards: { ...b.cards, [c.key]: rate(c.stat, i) },
              }));
              finish((list) => [...list, c.key]);
            }}
          />
          <button className="subtle" onClick={() => app.open(c.doc.id)}>
            <DocIcon d={c.doc} />
            {c.doc.title}
          </button>
        </>
      ) : (
        <div className="placeholder">
          Review complete. {done.length} rated.{" "}
          <button className="subtle" onClick={() => finish([])}>
            Check again
          </button>
        </div>
      )}
    </>
  );
}
function Practice({ app }) {
  const { d, db } = app;
  const items = blocks(d.body, "check"),
    [n, step] = useState(0);
  const [queue] = useState(() =>
    items
      .map((item) => ({
        item,
        last: db.attempts.findLast((a) => a.q === item.q)?.correct,
      }))
      .sort((a, b) => (a.last === true ? 1 : 0) - (b.last === true ? 1 : 0)),
  );
  if (!items.length)
    return (
      <div className="placeholder">
        This document has no checks yet.
        <button
          className="primary"
          onClick={() => {
            app.modal("");
            app.action("practice");
          }}
        >
          Build practice
        </button>
      </div>
    );
  if (n >= queue.length)
    return (
      <div className="placeholder">
        Set complete
        <button className="primary" onClick={() => app.modal("progress")}>
          See results
        </button>
      </div>
    );
  return (
    <>
      <small>
        {d.title} · {n + 1} of {items.length}
      </small>
      <Checkpoint
        key={n}
        d={d}
        item={queue[n].item}
        app={app}
        fresh
        next={() => step(n + 1)}
      />
    </>
  );
}
function Progress({ app }) {
  const { db, open } = app;
  const attempts = db.attempts;
  const missed = attempts.filter((a) => !a.correct);
  return (
    <>
      <div className="row metrics">
        <div>
          {attempts.length}
          <small>Checks</small>
        </div>
        <div>
          {attempts.length
            ? Math.round(100 * (1 - missed.length / attempts.length)) + "%"
            : "—"}
          <small>Accuracy</small>
        </div>
        <div>
          {deck(db).filter((c) => c.stat.due <= stamp()).length}
          <small>Cards due</small>
        </div>
      </div>
      <h3>Evidence by lesson</h3>
      <div className="listing">
        {db.docs.map((d) => {
          const a = attempts.filter((x) => x.id === d.id);
          if (!a.length) return null;
          const days = new Set(
            a.filter((y) => y.correct).map((x) => stamp(new Date(x.at))),
          ).size;
          return (
            <button key={d.id} onClick={() => open(d.id)}>
              <div>
                {d.title}
                <small>
                  {a.filter((y) => y.correct).length} of {a.length} correct ·{" "}
                  {days > 1
                    ? "Recalled on " + days + " days"
                    : days
                      ? "Check again another day"
                      : "Needs review"}
                </small>
              </div>
            </button>
          );
        })}
        {!attempts.length && (
          <p>
            Answer a lesson check to start tracking recall. Reading alone
            doesn’t count toward accuracy.
          </p>
        )}
      </div>
      <h3>Recent attempts</h3>
      <div className="listing">
        {attempts
          .slice(-12)
          .reverse()
          .map((a, i) => (
            <button key={i} onClick={() => open(a.id)}>
              <div>
                {a.q}
                <small>
                  {a.correct ? "Correct" : "Missed"} · {a.answer} ·{" "}
                  {new Date(a.at).toLocaleDateString()}
                </small>
                {a.why && <small>{a.why}</small>}
              </div>
            </button>
          ))}
      </div>
    </>
  );
}
function Settings({ app }) {
  const { db, change, modal, prefs, upload, notify } = app;
  const p = db.prefs;
  return (
    <div className="settings">
      <div className="row spread">
        Appearance
        <div className="row toggles">
          {["light", "dark", "system"].map((t) => (
            <button
              key={t}
              className={p.theme === t ? "active" : ""}
              onClick={() => prefs({ theme: t })}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="row spread">
        Accent
        <div className="row">
          {["#315de1", "#7951cf", "#0c807c", "#be496e", "#b55b15"].map(
            (a, i) => (
              <button
                key={a}
                title={["Cobalt", "Iris", "Teal", "Berry", "Amber"][i]}
                className="swatch"
                style={{ background: a }}
                onClick={() => prefs({ accent: a })}
              >
                {p.accent === a && <Check />}
              </button>
            ),
          )}
        </div>
      </div>
      <div className="row spread">
        Reading font
        <select
          value={p.serif ? "Serif" : "Sans"}
          onChange={(e) => prefs({ serif: e.target.value === "Serif" })}
        >
          <option value="Serif">Computer Modern</option>
          <option value="Sans">Inter</option>
        </select>
      </div>
      <div className="row spread">
        Text size
        <div className="row">
          <input
            type="range"
            aria-label="Reading size"
            value={p.size}
            min="16"
            max="25"
            onChange={(e) => prefs({ size: +e.target.value })}
          />
          {p.size}
        </div>
      </div>
      <hr />
      <h3>Library</h3>
      <p>
        {desktop
          ? "Your documents are saved in Folio / Library in your home folder. You can open the folder as an Obsidian vault."
          : "Saved in this browser on this device. Back up before clearing browser data or moving to the desktop edition."}
      </p>
      <div className="listing">
        {desktop && (
          <button onClick={() => api("show").catch(notify)}>
            <FolderOpen />
            Show Markdown folder
          </button>
        )}
        <button onClick={() => backup(db).catch(notify)}>
          <FileDown />
          Export full backup
        </button>
        <button onClick={() => upload("backup")}>
          <Import />
          Restore backup
        </button>
        <button onClick={() => modal("archive")}>
          <Archive />
          Archived pages <small>{db.archive.length}</small>
        </button>
        <button onClick={() => modal("models")}>
          <SlidersHorizontal />
          Agent settings
        </button>
        {desktop && <button onClick={app.quit}>Quit Folio</button>}
      </div>
    </div>
  );
}
const labels = {
  find: "Search library",
  plan: "Study plan",
  review: "Flashcards",
  progress: "Progress",
  practice: "Practice",
  settings: "Settings",
  create: "New page",
  rename: "Rename or move",
  folder: "New subject",
  history: "Version history",
  sessions: "Conversations",
  split: "Open alongside",
  models: "Agent settings",
  source: "Attach a source",
  archive: "Archive",
  import: "Import materials",
  confirm: "Archive page?",
  local: "On-device AI",
  restore: "Restore backup?",
  tools: "Page options",
};
export function Dialog({ app }) {
  const { db, d, view, modal, open, update, change, notice, notify } = app;
  const ref = useRef();
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  function run(fn) {
    modal("");
    fn();
  }
  async function exportOne() {
    if (d.kind === "pdf")
      download(d.title + ".pdf", await asset(d.assetId || d.id, "pdf"));
    else download(d.title + ".md", d.body);
  }
  return (
    <dialog
      ref={ref}
      onCancel={() => modal("")}
      onClick={(e) => {
        if (e.target === ref.current) modal("");
      }}
    >
      <div className="dialogBody">
        <header className="row spread">
          <h2>{labels[view]}</h2>
          <Icon i={X} title="Close" onClick={() => modal("")} />
        </header>
        {view === "find" && <Find app={app} />}
        {view === "plan" && <Planner app={app} />}
        {view === "review" && <Review app={app} />}
        {view === "progress" && <Progress app={app} />}
        {view === "practice" && <Practice app={app} />}
        {view === "settings" && <Settings app={app} />}
        {["folder", "create", "rename"].includes(view) && (
          <Create kind={view} app={app} />
        )}
        {view === "import" && (
          <div className="form">
            <p>
              Add files to {d.subject}. PDF text and outlines are indexed on
              this device. Image-only pages are viewable without searchable
              text. Word and PowerPoint import as text.
            </p>
            <button className="primary" onClick={() => app.upload("doc")}>
              <FileUp />
              Choose PDF, DOCX, PPTX, TXT or Markdown
            </button>
            <button onClick={() => app.upload("folder")}>
              <FolderOpen />
              Import a folder
            </button>
          </div>
        )}
        {view === "tools" && (
          <div className="listing">
            <button onClick={() => modal("rename")}>
              <SquarePen />
              Rename or move
            </button>
            <button onClick={() => modal("split")}>
              <BookOpen />
              Split view
            </button>
            <button onClick={() => modal("practice")}>
              <Brain />
              Practice this page
            </button>
            <button onClick={() => modal("history")}>
              <History />
              Version history
            </button>
            <button onClick={() => exportOne().catch(notify)}>
              <FileDown />
              Download {d.kind === "pdf" ? "PDF" : "Markdown"}
            </button>
            <button onClick={() => modal("confirm")}>
              <Archive />
              Archive
            </button>
          </div>
        )}
        {view === "confirm" && (
          <div className="form">
            <p>{d.title} will move to the archive in Settings.</p>
            <button
              className="primary"
              disabled={db.docs.length < 2}
              onClick={app.archive}
            >
              Archive page
            </button>
            {db.docs.length < 2 && (
              <small>Keep at least one page in your library.</small>
            )}
          </div>
        )}
        {view === "archive" && (
          <div className="listing">
            {!db.archive.length && <p>No archived pages.</p>}
            {db.archive.map((x) => (
              <button
                key={x.id}
                onClick={() => {
                  change((b) => ({
                    ...b,
                    docs: [...b.docs, x],
                    archive: b.archive.filter((y) => y.id !== x.id),
                  }));
                  open(x.id);
                }}
              >
                <RotateCcw />
                {x.title}
                <small>Restore</small>
              </button>
            ))}
          </div>
        )}
        {view === "history" && (
          <div className="listing">
            {!d.history?.length && (
              <p>Earlier versions will appear after edits.</p>
            )}
            {d.history?.map((x, i) => (
              <details key={i}>
                <summary>
                  {new Date(x.at).toLocaleString()} · {x.body.length} characters
                </summary>
                <pre>{x.body || "Empty page"}</pre>
                <button
                  onClick={() =>
                    run(() =>
                      update(d.id, (y) => ({
                        ...revise(y, x.body),
                        conflict: false,
                      })),
                    )
                  }
                >
                  <RotateCcw />
                  Restore this version
                </button>
              </details>
            ))}
          </div>
        )}
        {view === "sessions" && (
          <div className="listing">
            {db.sessions.map((x) => (
              <button
                key={x.id}
                onClick={() => run(() => app.patch({ session: x.id }))}
              >
                <Clock3 />
                {x.title}
                <small>{x.items.length} messages</small>
              </button>
            ))}
          </div>
        )}
        {["split", "source"].includes(view) && (
          <div className="listing">
            {view === "source" && (
              <button onClick={() => run(() => app.attach(""))}>
                Use current page
              </button>
            )}
            {db.docs
              .filter((x) => x.id !== d.id)
              .map((x) => (
                <button
                  key={x.id}
                  onClick={() =>
                    run(() =>
                      view === "split" ? app.setSplit(x.id) : app.attach(x.id),
                    )
                  }
                >
                  <DocIcon d={x} />
                  {x.title}
                  <small>{x.subject}</small>
                </button>
              ))}
            {view === "source" && (
              <button onClick={() => app.upload("doc")}>
                <Plus />
                Import material
              </button>
            )}
          </div>
        )}
        {view === "restore" && (
          <div className="form">
            <p>
              Replace this library with the backup? Folio will first export a
              copy of the current library.
            </p>
            <button className="primary" onClick={app.doRestore}>
              Back up and restore
            </button>
          </div>
        )}
        {view === "models" && (
          <>
            <p>
              {desktop
                ? "OpenCode runs locally. A provider receives your prompt, active document excerpts, attached passages, recent attempts and recent chat when you send. Only models reporting zero token costs are shown. Connected plan limits still apply."
                : "This browser edition runs local study tools and optional on-device AI. The desktop edition includes the OpenCode engine and Markdown sync."}
            </p>
            <div className="listing">
              {app.models.map((m) => (
                <button
                  key={m.id}
                  onClick={() =>
                    m.id === "ondevice" && !db.prefs.localOK
                      ? modal("local")
                      : run(() => app.prefs({ model: m.id }))
                  }
                >
                  {m.label}
                  {app.model.id === m.id && <Check />}
                </button>
              ))}
            </div>
            {desktop && (
              <button onClick={app.connect}>
                <RotateCcw />
                {app.loading ? "Connecting…" : "Refresh OpenCode models"}
              </button>
            )}
            {app.connection && <p className="alert">{app.connection}</p>}
            <p>
              Study tools use your own text for recall prompts, summaries and
              search. They do not use a language model.
            </p>
          </>
        )}
        {view === "local" && (
          <div className="form">
            <p>
              Qwen 2.5 1.5B runs on your device. The first message downloads
              about 1.1 GB of model weights from Hugging Face. It can be slow,
              uses memory and may make mistakes. Your study content stays on
              this device.
            </p>
            <button
              className="primary"
              onClick={() =>
                run(() => app.prefs({ model: "ondevice", localOK: true }))
              }
            >
              Use on-device AI
            </button>
          </div>
        )}
        {app.toast && (
          <div role="status" className="dialogToast">
            {app.toast}
          </div>
        )}
      </div>
    </dialog>
  );
}
