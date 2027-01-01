export const uid = () => crypto.randomUUID();
export const stamp = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const shift = (days, base = stamp()) => {
  let d = new Date(base + "T12:00:00");
  d.setDate(d.getDate() + days);
  return stamp(d);
};
export function doc(title, subject, body = "", kind = "lesson", id = uid()) {
  return { id, title, subject, body, kind, updated: Date.now(), history: [] };
}
export const block = (type, data) =>
  "\n```" +
  type +
  "\n" +
  (typeof data === "string" ? data : JSON.stringify(data)) +
  "\n```\n";
export const quiz = (q, a, k, why) => block("check", { q, a, k, why });
export const card = (front, back) => block("card", { front, back });
export function initial(legacy = false) {
  const docs = [
    doc(
      "Diffusion",
      "Biology",
      String.raw`A drop of ink spreads through a glass of still water. No one stirs it, and no molecule knows where to go. So why does the ink spread out?

` +
        block("diffusion", "") +
        String.raw`
## What drives diffusion?

Each molecule moves **randomly**, but the crowd behaves predictably. When there are more molecules on the left, more have a chance to cross to the right in any given second.

That difference in concentration is called a **concentration gradient**. The steeper it is, the greater the initial net movement, all else being equal.

` +
        quiz(
          "Start with equal numbers on both sides. What would you expect to see after ten seconds?",
          [
            "Every molecule stays on its side.",
            "Molecules cross both ways at roughly equal rates.",
            "All molecules end up on one side.",
          ],
          1,
          "Individual molecules keep moving. At dynamic equilibrium the average rates balance, so net movement is zero even though individual crossings continue.",
        ) +
        String.raw`
## Dynamic equilibrium

Try starting the model at 50%. Small fluctuations are normal. Over time, neither side consistently gains molecules. This is **dynamic equilibrium**.

For a flat membrane, a simple form of Fick’s law relates net flux $J$ to the concentration difference:

$$J = P(C_{\mathrm{left}}-C_{\mathrm{right}})$$

Here $P$ is permeability. Holding the concentrations fixed, doubling $P$ doubles the net flux. If the concentrations match, changing permeability alone cannot create a net flux.

` +
        quiz(
          "The left chamber holds twice as much liquid as the right. At equal concentrations, which side contains more solute molecules?",
          ["Left", "Right", "Neither"],
          0,
          "Concentration is amount per volume. Twice the volume at the same concentration means twice the amount.",
        ) +
        String.raw`
## Make the connection

How does diffusion change if a membrane lets water through but blocks a solute? Continue with [[Osmosis]] or write a prediction in [[Cell transport notes]].
` +
        card(
          "At equilibrium, what stops and what continues?",
          "Net movement averages to zero. Random molecular motion and crossings continue.",
        ) +
        card(
          "What two factors set net flux in this simple model?",
          "The membrane’s permeability and the concentration difference across it.",
        ),
      "lesson",
      "diffusion",
    ),
    doc(
      "Osmosis",
      "Biology",
      String.raw`A plant cell placed in fresh water swells. A cell placed in a concentrated salt solution can shrink. The membrane is the same. What changed?

## Follow the water

**Osmosis** is the net movement of water across a selectively permeable membrane. At equal pressure, water tends to move toward the side with the higher effective concentration of nonpenetrating solutes.

` +
        quiz(
          "A membrane lets water through but blocks sugar. At equal pressure the left side contains 2% sugar, the right 8%. Where does water move on net at first?",
          ["Left to right", "Right to left", "No net movement"],
          0,
          "Water moves toward the more concentrated sugar solution under these conditions.",
        ) +
        String.raw`
## Why a plant cell holds its shape

Water entering the plant cell increases pressure against the cell wall. This pressure can balance the tendency of water to enter, even while solute concentrations differ.

Compare this with [[Diffusion]]. Which molecules can cross in each case?
` +
        card(
          "How can osmosis stop before solute concentrations match?",
          "A pressure difference can oppose water movement and balance the osmotic effect.",
        ),
      "lesson",
      "osmosis",
    ),
    doc(
      "Cell transport notes",
      "Biology",
      "## Passive transport\n\n- [[Diffusion]] — net movement down a concentration gradient.\n- [[Osmosis]] — water moves across a selectively permeable membrane.\n\n## Questions to revisit\n\nWhat changes when the membrane lets only certain molecules cross?",
      "note",
      "transport",
    ),
    doc(
      "The unit circle",
      "Precalculus",
      String.raw`A point moves around a circle of radius one. Its horizontal position gives $\cos\theta$, and its vertical position gives $\sin\theta$.

` +
        block("circle", "") +
        String.raw`
## From a circle to a wave

Follow the height of the point through one complete rotation. At $\theta=\frac{\pi}{2}$ its height is $1$. At $\theta=\pi$ it is back to $0$.

The distance from the center is always one. The Pythagorean theorem gives
$$\cos^2\theta+\sin^2\theta=1.$$
` +
        quiz(
          "A point on the unit circle has x-coordinate −3/5 and lies in quadrant III. What is its sine?",
          ["4/5", "−4/5", "−3/5"],
          1,
          "The missing coordinate has magnitude 4/5. In quadrant III both coordinates are negative.",
        ) +
        card(
          "What are the coordinates of a point at angle θ on the unit circle?",
          "(cos θ, sin θ).",
        ) +
        "\nExplore [[Graph transformations]].",
      "lesson",
      "circle",
    ),
    doc(
      "Graph transformations",
      "Precalculus",
      String.raw`Change the expression to compare wave shapes. Start by predicting what happens when you double the coefficient of $x$.

` +
        block("graph", "2*sin(x)") +
        String.raw`
## Frequency and period

For $f(x)=a\sin(bx)+d$, the amplitude is $|a|$ and the period is $\frac{2\pi}{|b|}$ when $a$ and $b$ are nonzero. The midline is $y=d$.
` +
        quiz(
          "What is the period of y = 3 sin(4x) − 2?",
          ["π/2", "3π/2", "8π"],
          0,
          "The argument goes through a full 2π cycle when x increases by 2π/4.",
        ) +
        card(
          "Why does multiplying x by 2 halve the period?",
          "The inside angle completes a full rotation in half as much horizontal distance.",
        ),
      "lesson",
      "graph",
    ),
    doc(
      "Trade networks",
      "Global History",
      String.raw`How did merchants overcome different environmental challenges across Afroeurasia between 600 and 1400 CE?

## Indian Ocean

Knowledge of seasonal monsoon winds helped sailors plan outward and return journeys. Magnetic compasses helped navigators maintain a heading when the coastline was out of sight.

## Trans-Saharan trade

Camels and specialized saddles enabled merchants to transport heavy goods across long stretches of desert. Transporting more goods per journey could make trading in distant markets worthwhile.

## Compare the mechanisms

Make an argument that explains why a change in carrying capacity mattered in one region and predictable winds mattered in another. Consider what safer credit arrangements added once a route was viable.
` +
        card(
          "What common constraint did monsoon knowledge and camel saddles help address?",
          "Both made long-distance movement of goods more feasible, through route timing and carrying capacity respectively.",
        ),
      "lesson",
      "trade",
    ),
  ];
  if (!legacy) for (const d of docs) d.body = editStarter(d.body);
  return {
    v: 1,
    docs,
    subjects: [...new Set(docs.map((d) => d.subject))],
    tabs: ["diffusion"],
    active: "diffusion",
    sessions: [{ id: "start", title: "New conversation", items: [] }],
    session: "start",
    cards: {},
    attempts: [],
    tasks: [],
    pos: {},
    prefs: { size: 19, theme: "light", accent: "#315de1", serif: true },
    archive: [],
  };
}
export function revise(d, body, snapshot = true) {
  if (d.body === body) return d;
  return {
    ...d,
    body,
    updated: Date.now(),
    history: snapshot
      ? [{ body: d.body, at: d.updated }, ...(d.history || [])].slice(0, 12)
      : d.history,
  };
}
export function blocks(body, t) {
  let out = [];
  for (let m of body.matchAll(/^```(\w+)\s*\n([\s\S]*?)^```[ \t]*$/gm)) {
    if (m[1] !== t) continue;
    try {
      let data = JSON.parse(m[2]);
      if (
        t === "card"
          ? typeof data.front === "string" && typeof data.back === "string"
          : typeof data.q === "string" &&
            Array.isArray(data.a) &&
            data.a.every((x) => typeof x === "string") &&
            Number.isInteger(data.k) &&
            data.k >= 0 &&
            data.k < data.a.length
      )
        out.push(data);
    } catch {}
  }
  return out;
}
export function deck(db) {
  return db.docs.flatMap((d) =>
    blocks(d.body, "card").map((c) => ({
      ...c,
      doc: d,
      key: d.id + ":" + c.front,
      stat: db.cards[d.id + ":" + c.front] || { due: stamp(), interval: 0 },
    })),
  );
}
export function rate(stat, grade) {
  const interval =
    grade === 0
      ? 0
      : grade === 1
        ? Math.max(1, Math.round(stat.interval * 1.3))
        : Math.max(
            2,
            Math.round(stat.interval * (grade === 2 ? 2.4 : 3.5)) +
              (grade === 3 ? 3 : 0),
          );
  return { interval, due: shift(interval), last: stamp(), grade };
}
export function plan(title, date, id) {
  const diff = Math.max(
    0,
    Math.round(
      (new Date(date + "T12:00:00") - new Date(stamp() + "T12:00:00")) /
        86400000,
    ),
  );
  const phases = [
    "Recall the key ideas without notes",
    "Practice and explain the hardest step",
    "Retest missed questions",
  ];
  return phases.map((p, i) => ({
    id: uid(),
    doc: id,
    title: p + " · " + title,
    date: shift(Math.round((i * Math.max(0, diff - 1)) / 2)),
    done: false,
  }));
}
export function cleanText(s) {
  return s
    .replace(
      /\[([^\]\n]+)\]\(#ink-(?:blue|teal|gold|lavender|coral|sage)\)/g,
      "$1",
    )
    .replace(/^```[\s\S]*?^```/gm, "")
    .replace(/^#{1,6} .*$/gm, "")
    .replace(/\[PDF p\. \d+\]/g, "")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
export function autoCards(s) {
  const source = blocks(s, "card");
  const sentences = cleanText(
    s.replace(/^\[PDF p\. \d+\]\n(?:[^\n]{1,45}\n)?/gm, ""),
  )
    .split(/(?<=[.?!])\s+/)
    .filter(
      (x) =>
        x.length > 35 &&
        x.length < 350 &&
        !x.endsWith("?") &&
        (x.match(/\$/g) || []).length % 2 === 0,
    );
  const ignore =
    /^(would|could|start|where|still|there|first|about|change|predict|happens|above|below|through|including|depends|something|between|should|which|imagine|every|other|these|their|using|before|after|because|equal|holding|called|another|comparing|complete|instead|explain|compare|though|toward|problem|given|point|often|under|therefore|shows|double|become|continue|eventually|approximately|always|predicting|individual|select|explore|almost)$/i;
  const candidates = sentences
    .map((x) => {
      const plain = x.replace(/\$[^$]*\$/g, (m) => " ".repeat(m.length));
      const candidate = plain.match(
        /^(?:The |A |An )?([\p{L}]{4,})\s+(?:is|are|refers|measures|means|describes|allows)\b/iu,
      );
      const term = candidate
        ? Object.assign([candidate[1]], { index: plain.indexOf(candidate[1]) })
        : [...plain.matchAll(/[\p{L}]{5,}/gu)]
            .filter((m) => !ignore.test(m[0]))
            .sort((a, b) => b[0].length - a[0].length)[0];
      if (!term) return null;
      const i = term.index;
      return {
        front: x.slice(0, i) + "[ … ]" + x.slice(i + term[0].length),
        back: term[0],
      };
    })
    .filter(Boolean);
  return [
    ...source,
    ...candidates.filter(
      (c) =>
        c.back.length <= 28 &&
        !c.front.toLowerCase().includes(c.back.toLowerCase()) &&
        !/^(?:Start by|Try |Change the|Imagine |Explore |Follow )/i.test(
          c.front,
        ),
    ),
  ].slice(0, 10);
}
export function sourceFor(db, d, request, attached) {
  const direct = db.docs.find((x) => x.id === attached);
  if (direct) return direct;
  const books = db.docs.filter((x) => x.kind === "pdf");
  const explicit = books.find(
    (x) =>
      request.toLowerCase().includes(x.title.toLowerCase()) &&
      x.title.length > 2,
  );
  if (explicit) return explicit;
  if (d.kind === "pdf") return d;
  const linked = books.find((x) => x.id === d.source);
  if (linked) return linked;
  if (!/\b(?:chapter|unit|page|textbook|pdf|ch\.)\s*(?:\d+)?/i.test(request))
    return null;
  const matching = books.filter((x) => x.subject === d.subject);
  return matching.length === 1
    ? matching[0]
    : books.length === 1
      ? books[0]
      : null;
}
export function rankedPages(pages, query, n = 3) {
  const words = [
    ...new Set(query.toLowerCase().match(/[\p{L}\d]{3,}/gu) || []),
  ].filter(
    (x) =>
      ![
        "the",
        "this",
        "for",
        "and",
        "from",
        "that",
        "with",
        "teach",
        "what",
        "how",
        "can",
        "make",
        "you",
        "chapter",
      ].includes(x),
  );
  return pages
    .map((text, i) => {
      let low = text.toLowerCase();
      return {
        text,
        page: i + 1,
        score: words.reduce(
          (a, w) => a + Math.min(5, low.split(w).length - 1),
          0,
        ),
      };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}
export function chapterRange(book, number) {
  const pattern = new RegExp(
    "^(?:chapter\\s*|ch\\.\\s*|unit\\s*)?0*" + number + "(?:\\s|[.:–—-]|$)",
    "i",
  );
  const outline = book.outline || [];
  const hit = outline.findIndex(
    (x) => pattern.test(x.title.trim()) && !/^\d+\.\d/.test(x.title),
  );
  if (hit >= 0) {
    const next = outline
      .slice(hit + 1)
      .find((x) => x.depth <= outline[hit].depth && x.page > outline[hit].page);
    return [outline[hit].page, next ? next.page - 1 : book.pages.length];
  }
  function find(num, from = 0) {
    const rx = new RegExp(
      "(?:^|\\n)\\s*(?:chapter|unit)\\s*0*" + num + "\\b",
      "i",
    );
    return book.pages.findIndex(
      (s, i) =>
        i >= from &&
        rx.test(s.slice(0, 700)) &&
        !/contents|\.{4,}/i.test(s.slice(0, 700)) &&
        (s.slice(0, 700).match(/(?:chapter|unit)\s*\d+/gi) || []).length < 3,
    );
  }
  const a = find(number);
  if (a < 0) return null;
  const b = find(+number + 1, a + 1);
  return [a + 1, b < 0 ? book.pages.length : b];
}
export function extract(book, query, page = 1, limit = 12000) {
  const num = query.match(/\b(?:chapter|ch\.?|unit)\s*(\d+)\b/i)?.[1];
  const p = query.match(/\b(?:page|p\.)\s*(\d+)/i)?.[1];
  if (p && !book.pages[+p - 1]?.trim())
    return {
      error:
        "I couldn’t read that page. Check the PDF page number and its text layer.",
    };
  let range = num ? chapterRange(book, num) : null;
  if (num && !range)
    return {
      error:
        "I couldn’t verify that chapter in the outline or the text. Open its first page and ask for the current page.",
    };
  const [a, b] = range || [1, book.pages.length];
  if (p && (+p < a || +p > b))
    return { error: "That PDF page is outside the selected chapter." };
  let selected = rankedPages(book.pages.slice(a - 1, b), query, 5).map(
    (x) => x.page + a - 1,
  );
  if (p || (!num && /this page|current page/i.test(query)))
    selected = [Number(p) || page];
  else if (num) {
    let len = b - a + 1;
    selected = [
      ...new Set([
        a,
        ...selected,
        ...Array.from({ length: 6 }, (_, i) => a + Math.floor((i * len) / 6)),
      ]),
    ]
      .slice(0, 8)
      .sort((x, y) => x - y);
  } else if (!selected.length) selected = [page];
  let text = selected
    .map((i) => ({ page: i, text: book.pages[i - 1]?.trim() }))
    .filter((x) => x.text)
    .map(
      (x) =>
        "[PDF p. " +
        x.page +
        "]\n" +
        x.text.slice(0, Math.floor(limit / selected.length)),
    )
    .join("\n\n");
  return text
    ? { text, range, selected }
    : {
        error:
          "This selection has no readable text. Use a searchable PDF or import text.",
      };
}

function previousStarter(body) {
  return body
    .replace(
      "No one stirs it, and no molecule knows where to go. So why does the ink spread out?",
      "Each molecule moves in a random direction. Why does the ink spread out so predictably?",
    )
    .replace("What drives diffusion?", "Concentration gradients")
    .replace(
      "Each molecule moves **randomly**, but the crowd behaves predictably. When there are more molecules on the left, more have a chance to cross to the right in any given second.",
      "Suppose each molecule has a 10% chance of crossing in the next second. With 40 molecules on the left and 10 on the right, about four will cross to the right and one to the left. The expected net movement is three molecules to the right.",
    )
    .replace(
      "That difference in concentration is called a **concentration gradient**.",
      "With equal volumes, the side with more molecules has a higher concentration. A change in concentration across space is a *concentration gradient*.",
    )
    .replace("Make the connection", "Selective permeability")
    .replace("Follow the water", "Water movement across a membrane")
    .replace("Why a plant cell holds its shape", "Pressure in plant cells")
    .replace("Compare the mechanisms", "Carrying capacity and route timing")
    .replace("From a circle to a wave", "The sine of a rotating angle");
}
function editStarter(body) {
  return previousStarter(body)
    .replace("drop of ink", "drop of [ink](#ink-blue)")
    .replace(
      "*concentration gradient*",
      "[concentration gradient](#ink-lavender)",
    )
    .replace("**Osmosis**", "[Osmosis](#ink-lavender)")
    .replace("net movement of water", "net movement of [water](#ink-teal)")
    .replace("seasonal monsoon winds", "[seasonal monsoon winds](#ink-teal)")
    .replace("specialized saddles", "[specialized saddles](#ink-lavender)")
    .replace(
      "why a change in carrying capacity mattered in one region and predictable winds",
      "why a change in [carrying capacity](#ink-lavender) mattered in one region and [predictable winds](#ink-teal)",
    )
    .replaceAll(
      String.raw`\cos\theta`,
      String.raw`\textcolor{blue}{\cos\theta}`,
    )
    .replaceAll(
      String.raw`\sin\theta`,
      String.raw`\textcolor{teal}{\sin\theta}`,
    )
    .replace(
      String.raw`\cos^2\theta+\sin^2\theta`,
      String.raw`\textcolor{blue}{\cos^2\theta}+\textcolor{teal}{\sin^2\theta}`,
    )
    .replace(
      "Change the expression to compare wave shapes. Start by predicting what happens when you double the coefficient of $x$.",
      () => String.raw`What happens to the distance between peaks when you double $\textcolor{lavender}{B}$? Compare the solid curve with the dashed graph of $y=\sin x$.

$$
y=\textcolor{blue}{A}\sin\big(\textcolor{lavender}{B}(x-\textcolor{teal}{C})\big)+\textcolor{gold}{D}
$$`,
    )
    .replace(block("graph", "2*sin(x)"), block("wave", ""))
    .replace(
      String.raw`For $f(x)=a\sin(bx)+d$, the amplitude is $|a|$ and the period is $\frac{2\pi}{|b|}$ when $a$ and $b$ are nonzero. The midline is $y=d$.`,
      String.raw`One cycle takes $2\pi$ radians inside the sine function. When $\textcolor{lavender}{B}=2$, moving just $\pi$ units along the horizontal axis completes a cycle. The period is $\frac{2\pi}{|\textcolor{lavender}{B}|}$ for nonzero $A$ and $B$.

The peaks sit $|\textcolor{blue}{A}|$ units above the midline $y=\textcolor{gold}{D}$. A positive $\textcolor{teal}{C}$ shifts the graph to the right.

### Try another function

Edit the expression below to test the same changes with cosine.
` + block("graph", "2*sin(x)"),
    );
}
export function updateStarters(db) {
  const original = initial(true).docs;
  let changed = false;
  const docs = db.docs.map((d) => {
    const starter = original.find(
      (x) =>
        x.id === d.id &&
        x.title === d.title &&
        x.subject === d.subject &&
        x.kind === d.kind,
    );
    if (!starter) return d;
    const untouched = !d.history?.length;
    const migratedOnce =
      d.history?.length === 1 && d.history[0].body === starter.body;
    if (
      !(untouched && starter.body === d.body) &&
      !((untouched || migratedOnce) && previousStarter(starter.body) === d.body)
    )
      return d;
    const body = editStarter(starter.body);
    if (body === d.body) return d;
    changed = true;
    return revise(d, body);
  });
  return changed ? { ...db, docs } : db;
}
