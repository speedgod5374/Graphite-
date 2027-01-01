import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  lazy,
  Suspense,
} from "react";
import Markdown from "react-markdown";
import math from "remark-math";
import gfm from "remark-gfm";
import katex from "rehype-katex";
import { Diffusion, Circle, Wave, Graph, Sandbox } from "./visuals";
import {
  Layers,
  Check,
  BookOpen,
  RotateCcw,
  Highlighter,
  Quote,
  ChevronRight,
  Plus,
  SquarePen,
  Save,
  ArrowLeftRight,
  BookText,
} from "lucide-react";
import { block, quiz, blocks, stamp, revise, cleanText } from "./core.mjs";
const PDF = lazy(() => import("./pdf"));
export function Plain({ children }) {
  return (
    <Markdown
      remarkPlugins={[math, gfm]}
      rehypePlugins={[katex, numberExercises]}
      components={{
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        ),
        img: ({ alt }) => <i>{alt}</i>,
      }}
    >
      {String(children || "")}
    </Markdown>
  );
}
export function Checkpoint({ item, d, app, fresh = false, next, number }) {
  const { db, change } = app;
  const last = fresh
    ? null
    : db.attempts.findLast(
        (a) => a.id === d.id && a.q === item.q && a.a === item.a.join("|"),
      );
  const [answer, set] = useState(last?.k ?? null);
  useEffect(() => {
    if (!fresh && last) set(last.k);
  }, [last?.at]);
  const [why, setWhy] = useState("");
  function choose(k) {
    if (answer !== null) return;
    set(k);
    change((b) => ({
      ...b,
      attempts: [
        ...b.attempts,
        {
          id: d.id,
          q: item.q,
          k,
          a: item.a.join("|"),
          answer: item.a[k],
          correct: k === item.k,
          why,
          at: Date.now(),
        },
      ],
    }));
  }
  return (
    <section className="checkpanel">
      {number && <h3 className="exercise-number">Exercise {number}</h3>}
      <Plain>{item.q}</Plain>
      {item.a.map((s, i) => (
        <button
          disabled={answer !== null}
          className={
            "option " +
            (answer === null
              ? ""
              : item.k === i
                ? "correct"
                : answer === i
                  ? "miss"
                  : "")
          }
          key={i}
          onClick={() => choose(i)}
        >
          <span className="letter">{String.fromCharCode(65 + i)}.</span>
          <div>
            <Plain>{s}</Plain>
            {answer !== null && answer === i && (
              <small>{i === item.k ? "Correct" : "Your answer"}</small>
            )}
            {answer !== null && i === item.k && answer !== i && (
              <small>Correct answer</small>
            )}
          </div>
        </button>
      ))}
      {answer === null ? (
        <details className="scratch">
          <summary>Scratch space</summary>
          <textarea
            aria-label="Scratch space"
            rows={3}
            className="reason"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
          />
        </details>
      ) : (
        <div className="feedback">
          {why && (
            <details className="scratch">
              <summary>Your reasoning</summary>
              <p>{why}</p>
            </details>
          )}
          <Plain>{item.why}</Plain>
          <div className="row">
            <button
              className="subtle"
              onClick={() => {
                set(null);
                setWhy("");
              }}
            >
              <RotateCcw />
              Retry
            </button>
            {answer !== item.k && (
              <button
                className="subtle"
                onClick={() => {
                  app.modal("");
                  app.select(
                    item.q + " My answer was " + item.a[answer] + ". " + why,
                  );
                }}
              >
                Discuss
              </button>
            )}
            {next && (
              <button className="primary" onClick={next}>
                Next
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
export function Flash({ item, onRate }) {
  const [flip, set] = useState(false);
  if (!onRate)
    return (
      <details className="recall-line">
        <summary>
          <div>
            <Plain>{item.front}</Plain>
          </div>
        </summary>
        <div className="recall-answer">
          <Plain>{item.back}</Plain>
        </div>
      </details>
    );
  return (
    <div className="flash">
      <button onClick={() => set(!flip)}>
        <div>
          <Plain>{flip ? item.back : item.front}</Plain>
        </div>
        <small>{flip ? "Show question" : "Reveal answer"}</small>
      </button>
      {flip && onRate && (
        <div className="row grades">
          {["Again", "Hard", "Good", "Easy"].map((name, i) => (
            <button
              key={i}
              onClick={() => {
                onRate(i);
                set(false);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function markLinks(body) {
  return body
    .split(/(^```[\s\S]*?^```.*$)/gm)
    .map((s, i) =>
      i % 2
        ? s
        : s
            .replace(
              /\[\[([^\]\n]+)\]\]/g,
              (_, word) =>
                "[" + word + "](#wiki-" + encodeURIComponent(word) + ")",
            )
            .replace(/\[PDF p\. (\d+)\](?!\()/g, "[PDF p. $1](#pdf-$1)"),
    )
    .join("");
}
// Number exercises by document order, independently of React render order.
function numberExercises() {
  return (tree) => {
    let n = 0;
    function visit(el) {
      // Resolve only the six lesson inks. Leave links, code and other KaTeX styles intact.
      const props = el.properties;
      const ink =
        el.tagName === "a" &&
        props.href?.match(/^#ink-(blue|teal|lavender|gold|sage|coral)$/)?.[1];
      if (ink) {
        el.tagName = "span";
        el.properties = { className: ["ink-" + ink] };
      }
      if (el.tagName === "span" && typeof props.style === "string") {
        props.style = props.style.replace(
          /\bcolor:\s*(blue|teal|lavender|gold|sage|coral)(?=;|$)/g,
          "color:var(--lesson-$1)",
        );
      }
      const code = el.children?.[0];
      if (
        el.tagName === "pre" &&
        code?.properties?.className?.includes("language-check")
      ) {
        const source = code.children[0]?.value?.trim();
        if (source && blocks(block("check", source), "check").length)
          el.properties.exercise = ++n;
      }
      el.children?.forEach(visit);
    }
    visit(tree);
  };
}
export function Content({ d, app, partial }) {
  const body = d.body.replace(/^# ([^\n]+)\n+/, (match, title) =>
    title.trim() === d.title ? "" : match,
  );
  const ref = useRef();
  ref.current = { app, d, partial };
  const components = React.useMemo(
    () => ({
      img: ({ alt }) => <i>{alt}</i>,
      a: ({ href, children }) =>
        href?.startsWith("#wiki-") ? (
          <button
            className="wikilink"
            onClick={() => {
              try {
                ref.current.app.wiki(decodeURIComponent(href.slice(6)));
              } catch {
                ref.current.app.notice("Invalid link");
              }
            }}
          >
            {children}
          </button>
        ) : href?.startsWith("#pdf-") ? (
          <button
            className="wikilink"
            onClick={() =>
              ref.current.app.source(ref.current.d, +href.slice(5))
            }
          >
            {children}
          </button>
        ) : (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        ),
      pre: ({ children, exercise }) => {
        const { app, d, partial } = ref.current;
        const lang = children?.props?.className?.replace("language-", "");
        const source = String(children?.props?.children || "").trim();
        if (!partial) {
          if (lang === "diffusion") return <Diffusion />;
          if (lang === "wave") return <Wave />;
          if (lang === "circle") return <Circle />;
          if (lang === "graph") return <Graph key={source} expr={source} />;
          if (lang === "html") return <Sandbox key={source} code={source} />;
          if (["card", "check"].includes(lang)) {
            const data = blocks(block(lang, source), lang)[0];
            if (data)
              return lang === "card" ? (
                <Flash key={source} item={data} />
              ) : (
                <Checkpoint
                  number={exercise}
                  key={source}
                  item={data}
                  d={d}
                  app={app}
                />
              );
          }
        }
        return <pre>{children}</pre>;
      },
    }),
    [],
  );
  return React.useMemo(
    () => (
      <Markdown
        remarkPlugins={[math, gfm]}
        rehypePlugins={[katex, numberExercises]}
        components={components}
      >
        {markLinks(body)}
      </Markdown>
    ),
    [body, components, partial, app.db.attempts],
  );
}

export function Reader({ d, app, side = false }) {
  const {
    db,
    change,
    patch,
    edit,
    setEdit,
    update,
    modal,
    savePos,
    draft,
    select,
    mark,
    open,
  } = app;
  const [quote, setQuote] = useState(null);
  const sc = useRef(),
    input = useRef(),
    session = useRef(false);
  const editable = !side && edit === d.id;
  const temp = !side && draft?.origin === d.id ? draft : null;
  const shown = temp || d;
  useLayoutEffect(() => {
    if (editable) {
      input.current?.focus();
      session.current = false;
    }
    if (!editable && sc.current && !temp)
      sc.current.scrollTop = app.scrollPosition(d.id);
  }, [d.id, editable, !!temp]);
  if (d.kind === "pdf" && !temp)
    return (
      <Suspense fallback={<div className="placeholder">Opening PDF…</div>}>
        <PDF
          key={d.id}
          d={d}
          page={db.pos[d.id] || 1}
          setPage={(v) => savePos(d.id, v)}
        />
      </Suspense>
    );
  function type(body) {
    update(d.id, (x) => revise(x, body, !session.current));
    session.current = true;
  }
  function insert(text) {
    let c = input.current,
      a = c.selectionStart;
    type(c.value.slice(0, a) + text + c.value.slice(c.selectionEnd));
    requestAnimationFrame(() => {
      c.focus();
      c.selectionStart = c.selectionEnd = a + text.length;
    });
  }
  if (editable)
    return (
      <div className="editor">
        <div className="row tools">
          {Object.entries({
            Heading: "\n## Heading\n",
            Formula: "$x^2$",
            Link: "[[Page name]]",
            Graph: block("graph", "sin(x)"),
            Card: block("card", { front: "Question", back: "Answer" }),
            Quiz: quiz("Question", ["A", "B"], 0, "Explanation"),
            Lab: block(
              "html",
              '<button onclick="this.textContent=Number(this.textContent)+1">0</button>',
            ),
          }).map(([key, v]) => (
            <button key={key} onClick={() => insert(v)}>
              {key}
            </button>
          ))}
        </div>
        <textarea
          ref={input}
          aria-label="Markdown editor"
          placeholder="Write in Markdown. Use $…$ for math and [[…]] for links."
          value={d.body}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "s") {
              e.preventDefault();
              setEdit("");
            }
          }}
        />
      </div>
    );
  function capture() {
    const sel = window.getSelection();
    if (
      !sel?.rangeCount ||
      sel.isCollapsed ||
      !sc.current.contains(sel.anchorNode)
    )
      return setQuote(null);
    const range = sel.getRangeAt(0).getBoundingClientRect();
    setQuote({
      text: sel.toString().slice(0, 2000),
      x: Math.max(
        110,
        Math.min(innerWidth - 115, range.left + range.width / 2),
      ),
      y: Math.max(48, range.top - 6),
    });
  }
  const back = db.docs.filter(
    (x) => x.id !== d.id && x.body.includes("[[" + d.title + "]]"),
  );
  return (
    <div
      ref={sc}
      className="reading scroll"
      onScroll={(e) => {
        if (!temp) savePos(d.id, e.currentTarget.scrollTop);
        setQuote(null);
      }}
      onMouseUp={capture}
      onTouchEnd={() => setTimeout(capture, 220)}
    >
      <article className={"prose " + (db.prefs.serif ? "serif" : "")}>
        {temp && <small role="status">Writing…</small>}
        <h1>{shown.title}</h1>
        {shown.body ? (
          <Content d={shown} app={app} partial={!!temp} />
        ) : (
          <button className="subtle" onClick={() => setEdit(d.id)}>
            <SquarePen />
            Start writing
          </button>
        )}
        {back.length > 0 && (
          <footer>
            <span className="kicker">Linked from</span>
            {back.map((x) => (
              <button key={x.id} className="subtle" onClick={() => open(x.id)}>
                {x.title}
              </button>
            ))}
          </footer>
        )}
        {d.conflict && (
          <p className="alert">
            An external edit was saved in version history. Review it before
            continuing.
          </p>
        )}
      </article>
      {quote && (
        <div
          className="selection row"
          style={{ left: quote.x, top: quote.y }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            onClick={() => {
              select(quote.text);
              setQuote(null);
            }}
          >
            <Quote />
            Ask
          </button>
          <button
            onClick={() => {
              mark(quote.text, d);
              setQuote(null);
            }}
          >
            <Highlighter />
            Save note
          </button>
        </div>
      )}
    </div>
  );
}
