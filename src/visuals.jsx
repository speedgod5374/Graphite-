import React, { useRef, useEffect, useId, useState } from "react";
import {
  RotateCcw,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RefreshCw,
} from "lucide-react";

function random(seed) {
  return () =>
    ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
}
function start(n) {
  const r = random(74),
    out = [];
  for (let i = 0; i < 48; i++) {
    let x,
      y,
      tries = 0;
    do {
      x = (i < n ? 18 : 326) + r() * 256;
      y = 15 + r() * 142;
    } while (
      out.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 460) &&
      tries++ < 150
    );
    const a = r() * Math.PI * 2;
    out.push({
      x,
      y,
      vx: Math.cos(a) * 55,
      vy: Math.sin(a) * 55,
      r: 4.9 + r() * 2.2,
    });
  }
  return out;
}
export function Diffusion() {
  const uid = useId().replace(/:/g, ""),
    [left, setLeft] = useState(38),
    [ratio, setRatio] = useState(38),
    [playing, setPlaying] = useState(false),
    [permeable, setPerm] = useState(true);
  const ptr = useRef(null),
    canvas = useRef(null),
    [visible, show] = useState(false);
  if (!ptr.current) ptr.current = start(38);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      show(entry.isIntersecting),
    );
    observer.observe(canvas.current);
    return () => observer.disconnect();
  }, []);
  function reset(n = 38) {
    setPlaying(false);
    setLeft(n);
    setRatio(n);
    ptr.current = start(n);
    paint();
  }
  function paint() {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 600, 172);
    ctx.beginPath();
    for (const p of ptr.current) {
      ctx.moveTo(p.x + p.r, p.y);
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  useEffect(() => {
    const c = canvas.current;
    const tint = () => {
      c.getContext("2d").fillStyle = getComputedStyle(c).color;
      paint();
    };
    tint();
    const obs = new MutationObserver(tint);
    obs.observe(c.closest(".desk"), {
      attributes: true,
      attributeFilter: ["style", "class"],
    });
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    paint();
    if (!playing || !visible) return;
    let id,
      t = performance.now(),
      steps = 0;
    const run = (time) => {
      let dt = Math.max(0, Math.min(0.035, (time - t) / 1000));
      t = time;
      for (const p of ptr.current) {
        if (Math.random() < 1.6 * dt) {
          let a = Math.random() * 6.283;
          p.vx = 65 * Math.cos(a);
          p.vy = 65 * Math.sin(a);
        }
        let x = p.x + p.vx * dt,
          y = p.y + p.vy * dt;
        if (x < 9 || x > 591 || (!permeable && (p.x - 300) * (x - 300) <= 0)) {
          p.vx *= -1;
          x = p.x;
        }
        if (y < 9 || y > 163) {
          p.vy *= -1;
          y = p.y;
        }
        p.x = x;
        p.y = y;
      }
      paint();
      if (++steps % 6 === 0)
        setLeft(ptr.current.filter((p) => p.x < 300).length);
      id = requestAnimationFrame(run);
    };
    id = requestAnimationFrame(run);
    return () => cancelAnimationFrame(id);
  }, [playing, permeable, visible]);
  return (
    <figure className="experiment">
      <div className="row spread expbar">
        <div className="row">Diffusion across a membrane</div>
        <div className="row mini">
          <button title="Reset model" onClick={() => reset(ratio)}>
            <RotateCcw size={15} />
          </button>
          <button className="play" onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />}
            {playing ? "Pause" : "Run"}
          </button>
        </div>
      </div>
      <div className="chambers">
        <div className="row spread moleculeLabels">
          <span>
            {left === 24 ? "Equal" : left > 24 ? "Higher" : "Lower"}{" "}
            concentration
          </span>
          <span>
            {left === 24 ? "Equal" : left > 24 ? "Lower" : "Higher"}{" "}
            concentration
          </span>
        </div>
        <div className="particle-stage">
          <svg
            viewBox="0 0 600 172"
            width="100%"
            role="img"
            aria-label={
              left + " molecules on the left, " + (48 - left) + " on the right"
            }
          >
            <defs>
              <linearGradient id={uid + "lipid"} x2="0.18" y2="1">
                <stop stopColor="#fff" />
                <stop offset=".35" stopColor="var(--pale)" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".6" />
              </linearGradient>
            </defs>
            <g opacity={permeable ? 0.8 : 1}>
              <rect
                x="284"
                width="32"
                height="172"
                rx="9"
                fill="currentColor"
                opacity={permeable ? 0.045 : 0.28}
              />
              {Array.from({ length: 15 }, (_, i) =>
                [1, -1].map((m) => (
                  <g
                    key={i + ":" + m}
                    transform={`translate(${300 + m * 15} ${5 + i * 11.55}) scale(${-m} 1)`}
                  >
                    <path
                      d="M4 -2 q3 -1 5 0t5 0 M4 2 q3 -1 5 0t5 0"
                      stroke="currentColor"
                      opacity=".36"
                      fill="none"
                      strokeWidth="1.5"
                    />
                    <circle
                      r="5"
                      stroke="currentColor"
                      strokeWidth=".45"
                      fill={`url(#${uid}lipid)`}
                    />
                  </g>
                )),
              )}
            </g>
          </svg>
          <canvas ref={canvas} width="1200" height="344" aria-hidden="true" />
        </div>
        <div className="row spread census">
          <span>{left} particles</span>
          <button
            title="Toggle permeability"
            onClick={() => setPerm(!permeable)}
          >
            {permeable ? "Permeable membrane" : "Closed membrane"}
          </button>
          <span>{48 - left} particles</span>
        </div>
      </div>
      <div className="row control">
        <label htmlFor={uid}>Initial share on left</label>
        <input
          type="range"
          id={uid}
          value={ratio}
          min="0"
          max="48"
          onChange={(e) => reset(+e.target.value)}
        />
        <strong>{Math.round((100 * ratio) / 48)}%</strong>
      </div>
    </figure>
  );
}
export function Circle() {
  const [v, set] = useState(55);
  const r = (v * Math.PI) / 180,
    x = 120 + 90 * Math.cos(r),
    y = 112 - 90 * Math.sin(r),
    t = 260 + (v / 360) * 320;
  const path = Array.from({ length: 361 }, (_, a) =>
    [260 + (a / 360) * 320, 112 - 90 * Math.sin((a * Math.PI) / 180)].join(","),
  ).join(" ");
  return (
    <figure className="experiment">
      <div className="row spread expbar">
        Unit circle{" "}
        <strong style={{ color: "var(--lesson-lavender)" }}>θ = {v}°</strong>
      </div>
      <svg
        viewBox="0 0 600 250"
        width="100%"
        style={{ color: "var(--lesson-teal)", touchAction: "none" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons) move(e);
        }}
      >
        <g fill="none" stroke="var(--muted)" opacity=".65">
          <path d="M10 112H226M120 8V217M246 112H592M260 8V217" />
          <circle cx="120" cy="112" r="90" />
        </g>
        <path
          d={`M120 112L${x} ${y}`}
          fill="none"
          stroke="var(--lesson-lavender)"
          strokeWidth="2"
        />
        <path d={`M120 112H${x}`} stroke="var(--lesson-blue)" strokeWidth="3" />
        <path d={`M${x} 112V${y}`} stroke="currentColor" strokeWidth="3" />
        <path
          d={`M${x} ${y}H${t}V112`}
          stroke="currentColor"
          strokeDasharray="4 5"
          fill="none"
        />
        <polyline
          points={path}
          strokeWidth="2.4"
          stroke="currentColor"
          fill="none"
        />
        <circle cx={x} cy={y} r="6" fill="currentColor" />
        <circle cx={t} cy={y} r="6" fill="currentColor" />
        <g fontSize="14" fill="var(--ink)" textAnchor="middle">
          <text x="120" y="240">
            (
            <tspan fill="var(--lesson-blue)">
              cos θ = {+Math.cos(r).toFixed(2)}
            </tspan>
            ,{" "}
            <tspan fill="var(--lesson-teal)">
              sin θ = {+Math.sin(r).toFixed(2)}
            </tspan>
            )
          </text>
          <text x="420" y="240" fill="var(--lesson-teal)">
            y = sin θ
          </text>
        </g>
      </svg>
      <div className="row control">
        0°
        <input
          aria-label="Angle"
          type="range"
          value={v}
          min="0"
          max="360"
          onChange={(e) => set(+e.target.value)}
        />
        360°
      </div>
    </figure>
  );
  function move(e) {
    const el = e.currentTarget,
      pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        el.getScreenCTM().inverse(),
      );
    set(
      Math.round(
        pt.x < 240
          ? ((Math.atan2(112 - pt.y, pt.x - 120) * 180) / Math.PI + 360) % 360
          : Math.max(0, Math.min(360, ((pt.x - 260) / 320) * 360)),
      ),
    );
  }
}
const params = [
  ["A", "Amplitude", "blue", 0.5, 3, 0.5],
  ["B", "Frequency factor", "lavender", 1, 4, 1],
  ["C", "Horizontal shift", "teal", -4, 4, 1],
  ["D", "Vertical shift", "gold", -2, 2, 0.5],
];
const initialWave = [2, 1, 0, 0];
function piLabel(n) {
  if (!n) return "0";
  const k = Math.abs(n);
  return (
    (n < 0 ? "−" : "") +
    (k % 4 === 0
      ? (k === 4 ? "" : k / 4) + "π"
      : k % 2 === 0
        ? (k === 2 ? "" : k / 2) + "π/2"
        : (k === 1 ? "" : k) + "π/4")
  );
}
function wavePoints(a, b, c, d) {
  return Array.from(
    { length: 561 },
    (_, i) =>
      20 +
      i +
      "," +
      (
        146 -
        22 *
          (a * Math.sin(b * (((i - 280) * Math.PI) / 140 - (c * Math.PI) / 4)) +
            d)
      ).toFixed(2),
  ).join(" ");
}
const referenceWave = wavePoints(1, 1, 0, 0);
export function Wave() {
  const [values, set] = useState(initialWave);
  const [a, b, c, d] = values;
  const x = 300 + 35 * c,
    y = 146 - 22 * d,
    period = 280 / b,
    peak = x + period / 4;
  const start = x + period <= 580 ? x : x - period;
  const periodLabel = ["", "2π", "π", "2π/3", "π/2"][b];
  return (
    <figure className="experiment wave">
      <div className="row spread expbar">
        <span className="ink-lavender">Period = {periodLabel}</span>
        <button onClick={() => set(initialWave)}>Reset</button>
      </div>
      <svg
        viewBox="0 0 600 294"
        width="100%"
        role="img"
        aria-label={`Sine wave with amplitude ${a}, period ${periodLabel}, horizontal shift ${piLabel(c)}, midline y = ${d}`}
      >
        {[-2, -1, 0, 1, 2].map((i) => (
          <g key={i}>
            <path
              d={`M${300 + 140 * i} 26V260`}
              stroke={i ? "var(--line)" : "var(--muted)"}
            />
            <text
              x={300 + 140 * i}
              y="282"
              textAnchor="middle"
              fontSize="16"
              fill="var(--sub)"
            >
              {piLabel(i * 4)}
            </text>
          </g>
        ))}
        <path d="M20 146H580" stroke="var(--muted)" />
        <polyline
          points={referenceWave}
          fill="none"
          stroke="var(--muted)"
          strokeDasharray="5 5"
          strokeWidth="1.6"
        />
        <path
          d={`M20 ${y}H580`}
          stroke="var(--lesson-gold)"
          strokeDasharray="9 4"
          strokeWidth="2"
        />
        <path
          d={`M${start} 22v-9h${period}v9`}
          fill="none"
          stroke="var(--lesson-lavender)"
          strokeWidth="2"
        />
        <polyline
          points={wavePoints(a, b, c, d)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2.3"
        />
        <path
          d={`M${peak} ${y}v${-22 * a}m-5 0h10m0 ${22 * a}h-10`}
          stroke="var(--lesson-blue)"
          strokeWidth="3"
        />
        <path
          d={`M${x} ${y}V260`}
          stroke="var(--lesson-teal)"
          strokeDasharray="3 4"
          strokeWidth="2"
        />
        <circle cx={x} cy={y} r="5" fill="var(--lesson-teal)" />
      </svg>
      <div className="wave-controls">
        {params.map(([symbol, label, ink, min, max, step], i) => (
          <label key={symbol} style={{ "--a": `var(--lesson-${ink})` }}>
            <b>{symbol}</b>
            <span>{label}</span>
            <input
              type="range"
              aria-label={label}
              min={min}
              max={max}
              step={step}
              value={values[i]}
              aria-valuetext={i === 2 ? piLabel(c) : String(values[i])}
              onChange={(e) => {
                const next = values.slice();
                next[i] = +e.target.value;
                set(next);
              }}
            />
            <output>{i === 2 ? piLabel(c) : values[i]}</output>
          </label>
        ))}
      </div>
    </figure>
  );
}

export function Graph({ expr }) {
  const [value, set] = useState(expr),
    [path, draw] = useState(""),
    [error, bad] = useState(false),
    [scale, scaleTo] = useState(8);
  useEffect(() => {
    let cancel = false;
    const timer = setTimeout(async () => {
      try {
        const { parse } = await import("mathjs/number");
        if (value.length > 140 || !/^[-\w.+*/^() ]+$/.test(value))
          throw Error();
        const tree = parse(value);
        tree.traverse((n) => {
          if (
            ![
              "OperatorNode",
              "ParenthesisNode",
              "ConstantNode",
              "SymbolNode",
              "FunctionNode",
            ].includes(n.type) ||
            (n.type === "SymbolNode" &&
              ![
                "x",
                "sin",
                "cos",
                "tan",
                "abs",
                "exp",
                "sqrt",
                "log",
                "pi",
                "e",
                "asin",
                "acos",
                "atan",
              ].includes(n.name)) ||
            (n.type === "FunctionNode" &&
              ![
                "sin",
                "cos",
                "tan",
                "abs",
                "exp",
                "sqrt",
                "log",
                "asin",
                "acos",
                "atan",
              ].includes(n.fn.name))
          )
            throw Error();
        });
        const fn = tree.compile();
        let d = "",
          last = Infinity;
        for (let i = 0; i <= 600; i++) {
          let y =
            145 - (fn.evaluate({ x: ((i - 300) * scale) / 300 }) * 300) / scale;
          if (!Number.isFinite(y) || Math.abs(y) > 2000) {
            last = Infinity;
            continue;
          }
          d += (Math.abs(y - last) > 180 ? "M" : "L") + i + " " + y.toFixed(2);
          last = y;
        }
        if (!cancel) {
          bad(!d);
          draw(d);
        }
      } catch {
        if (!cancel) {
          bad(true);
          draw("");
        }
      }
    }, 150);
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [value, scale]);
  return (
    <figure className="experiment">
      <div className="row expbar">
        y ={" "}
        <input
          aria-label="Function"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {error && <small>Try a function like 2*sin(x) or x^2 - 1.</small>}
      <svg width="100%" viewBox="0 0 600 290" style={{ color: "var(--a)" }}>
        {Array.from({ length: 19 }, (_, i) => (
          <path
            key={i}
            d={`M${i * 30} 0V290 M0 ${145 + (i - 9) * 30}H600`}
            stroke="var(--line)"
          />
        ))}
        <path d="M300 0V290M0 145H600" stroke="var(--muted)" />
        <path d={path} stroke="currentColor" fill="none" strokeWidth="2.5" />
        <g fontSize="14" fill="var(--muted)">
          <text x="5" y="163">
            −{scale}
          </text>
          <text x="574" y="163">
            {scale}
          </text>
          <text x="308" y="163">
            0
          </text>
          <text x="308" y="23">
            {scale * 0.4}
          </text>
        </g>
      </svg>
      <div className="row control">
        Range
        <input
          aria-label="Range"
          type="range"
          min="2"
          max="30"
          step="1"
          value={scale}
          onChange={(e) => scaleTo(+e.target.value)}
        />{" "}
        ±{scale}
      </div>
    </figure>
  );
}
export function Sandbox({ code }) {
  const [run, set] = useState(0),
    [full, zoom] = useState(false);
  useEffect(() => {
    function close(e) {
      if (e.key === "Escape") zoom(false);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <div className={"sandbox " + (full ? "max" : "")}>
      <div className="row spread expbar">
        Interactive lab
        <div className="row">
          <button title="Restart" onClick={() => set((x) => x + 1)}>
            <RefreshCw />
          </button>
          <button title="Expand or collapse" onClick={() => zoom(!full)}>
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      </div>
      {run ? (
        <iframe
          title="Interactive lab"
          key={run}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={
            "<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob: data:; base-uri 'none'; form-action 'none'\"><style>:root{color-scheme:light dark;--lesson-blue:#2459aa;--lesson-lavender:#7544ab;--lesson-teal:#006e70;--lesson-gold:#855e06;--lesson-sage:#287047;--lesson-coral:#ae3941}@media(prefers-color-scheme:dark){:root{--lesson-blue:#8abaff;--lesson-lavender:#c6a6fa;--lesson-teal:#66d8cd;--lesson-gold:#eac773;--lesson-sage:#90d3a2;--lesson-coral:#ff948d}}body{font:16px system-ui;background:Canvas;color:CanvasText}</style>" +
            code
          }
        />
      ) : (
        <button className="primary" onClick={() => set(1)}>
          <Play />
          Run embedded activity
        </button>
      )}
    </div>
  );
}
