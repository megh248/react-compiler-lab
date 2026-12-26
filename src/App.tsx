import { Profiler, useEffect, useState } from 'react';
import NaiveDashboard from './variants/naive/Dashboard';
import ManualDashboard from './variants/manual/Dashboard';
import CompiledDashboard from './variants/compiled/Dashboard';
import { metrics, onDashboardRender, resetMetrics, supportsEventTiming } from './metrics';

export const variants = [
  { id: 'naive', label: 'No memo', blurb: 'Plain React. Every state change re-renders everything.', Component: NaiveDashboard },
  { id: 'manual', label: 'Manual memo', blurb: 'Hand-written useMemo, useCallback and memo().', Component: ManualDashboard },
  { id: 'compiled', label: 'React Compiler', blurb: 'The same code as "No memo", compiled with babel-plugin-react-compiler.', Component: CompiledDashboard },
] as const;
export type VariantId = (typeof variants)[number]['id'];

type Scenario = { id: string; label: string; target: string; chars: string };
const scenarios: Scenario[] = [
  { id: 'note', label: 'Type 30 chars in an unrelated input', target: 'note', chars: 'react compiler lab benchmark!!' },
  { id: 'search', label: 'Type a search query', target: 'search', chars: 'pro 1' },
];

type Result = { variant: VariantId; scenario: string; commits: number; rowRenders: number; renderMs: number; worstLatencyMs: number; avgLatencyMs: number };

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
// Resolves just after the browser has painted the frame that follows the event:
// rAF runs before paint, and a message posted from it is handled after paint.
const afterNextPaint = () =>
  new Promise<void>((r) =>
    requestAnimationFrame(() => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => r();
      ch.port2.postMessage(0);
    }),
  );
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

// Simulates real keystrokes: sets the input value and fires the same 'input' event a user would.
// Also times each keystroke from the event to the next paint (input latency), the
// part of INP that render time leaves out: event handling, commit, layout and paint.
async function typeInto(target: string, chars: string) {
  const el = document.querySelector<HTMLInputElement>(`[data-bench="${target}"]`);
  if (!el) throw new Error(`Missing input ${target}`);
  const latencies: number[] = [];
  for (const ch of chars) {
    const start = performance.now();
    valueSetter.call(el, el.value + ch);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await afterNextPaint();
    latencies.push(performance.now() - start);
    await nextFrame();
  }
  return latencies;
}

// Live counters, polled outside React's render of the dashboard so they don't add renders themselves.
function LiveMetrics({ variant }: { variant: VariantId }) {
  const [snap, setSnap] = useState({ ...metrics });
  useEffect(() => {
    const t = setInterval(() => setSnap({ ...metrics }), 300);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    resetMetrics();
  }, [variant]);
  return (
    <div className="live">
      <div><span>Commits</span><strong>{snap.commits}</strong></div>
      <div><span>Row renders</span><strong>{snap.rowRenders.toLocaleString()}</strong></div>
      <div><span>Render time</span><strong>{snap.renderMs.toFixed(1)} ms</strong></div>
      <div title="The browser's Event Timing API: your slowest real interaction, from input to the next paint. This is what INP reports for a page with few interactions.">
        <span>Slowest interaction (INP)</span>
        <strong>{supportsEventTiming ? (snap.interactions ? `${Math.round(snap.worstInteractionMs)} ms` : '—') : 'n/a'}</strong>
      </div>
      <button onClick={() => { resetMetrics(); setSnap({ ...metrics }); }}>Reset</button>
    </div>
  );
}

function Benchmark({ setVariant, current }: { setVariant: (v: VariantId) => void; current: VariantId }) {
  const [results, setResults] = useState<Result[]>([]);
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    const out: Result[] = [];
    for (const scenario of scenarios) {
      for (const v of variants) {
        setVariant(v.id);
        await wait(400); // let the fresh dashboard mount and settle
        resetMetrics();
        const lat = await typeInto(scenario.target, scenario.chars);
        await wait(100);
        out.push({
          variant: v.id, scenario: scenario.id, commits: metrics.commits, rowRenders: metrics.rowRenders, renderMs: metrics.renderMs,
          worstLatencyMs: Math.max(...lat), avgLatencyMs: lat.reduce((a, b) => a + b, 0) / lat.length,
        });
        setResults([...out]);
      }
    }
    setVariant(current);
    setRunning(false);
    (window as unknown as { __results: Result[] }).__results = out;
  }

  return (
    <section className="bench">
      <div className="bench-head">
        <div>
          <h2>Benchmark</h2>
          <p>Remounts each version and replays the same keystrokes, then compares the work React did.</p>
        </div>
        <button className="primary" onClick={run} disabled={running} data-bench="run">
          {running ? 'Running…' : 'Run benchmark'}
        </button>
      </div>
      {running && <p className="status" role="status">Running… replaying keystrokes on each version.</p>}
      {results.length > 0 && (
        <div className="table-wrap results-wrap">
        <table className="results">
          <thead>
            <tr><th>Scenario</th><th>Version</th><th className="num">Row renders</th><th className="num">Render time</th><th className="num">vs No memo</th><th className="num" title="Slowest keystroke, from the input event to the next paint">Worst input → paint</th><th className="num">Avg input → paint</th></tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const base = results.find((b) => b.scenario === r.scenario && b.variant === 'naive');
              const pct = base && base.renderMs > 0 ? Math.round((1 - r.renderMs / base.renderMs) * 100) : 0;
              const same = results.filter((b) => b.scenario === r.scenario);
              const max = Math.max(...same.map((b) => b.renderMs));
              const best = same.length === variants.length && r.renderMs === Math.min(...same.map((b) => b.renderMs));
              return (
                <tr key={r.scenario + r.variant} className={`${r.variant}${best ? ' best' : ''}`}>
                  <td>{scenarios.find((s) => s.id === r.scenario)!.label}</td>
                  <td>{variants.find((v) => v.id === r.variant)!.label}{best && <span className="badge">fastest</span>}</td>
                  <td className="num">{r.rowRenders.toLocaleString()}</td>
                  <td className="num">
                    <span className="bar" aria-hidden="true"><i style={{ width: `${max > 0 ? Math.max(2, (r.renderMs / max) * 100) : 0}%` }} /></span>
                    {r.renderMs.toFixed(1)} ms
                  </td>
                  <td className="num">{r.variant === 'naive' ? '—' : `${pct > 0 ? '−' : '+'}${Math.abs(pct)}%`}</td>
                  <td className="num">{r.worstLatencyMs.toFixed(1)} ms</td>
                  <td className="num">{r.avgLatencyMs.toFixed(1)} ms</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      )}
      {!running && results.length === variants.length * scenarios.length && (
        <p className="note">
          <strong>Render time</strong> is React's own work, summed over all keystrokes. <strong>Input → paint</strong> is what you feel: each keystroke timed from the
          event until the browser paints the next frame, so it adds event handling, commit, layout and paint, and includes waiting for that frame (up to about 16 ms
          at 60 Hz). Your numbers depend on your device; what matters is the gap between versions.
        </p>
      )}
    </section>
  );
}

export default function App() {
  const [variant, setVariant] = useState<VariantId>('naive');
  const active = variants.find((v) => v.id === variant)!;
  const Active = active.Component;

  return (
    <main>
      <header>
        <h1>React Compiler Lab</h1>
        <p>One dashboard, three ways. Is the React Compiler really the end of <code>useMemo</code>?</p>
        <p className="how">
          Click <strong>Run benchmark</strong>. It replays the same keystrokes on each version and compares how much work React did.
          Or switch tabs and type in the inputs yourself while watching the counters, including your real INP.
        </p>
        <nav className="head-links" aria-label="About this project">
          <a href="https://www.meghbuch.in/blog/react-compiler-lab/">Read the write-up</a>
          <a href="https://github.com/megh248/react-compiler-lab">Source on GitHub</a>
        </nav>
      </header>
      <nav className="tabs">
        {variants.map((v) => (
          <button key={v.id} className={v.id === variant ? 'active' : ''} aria-pressed={v.id === variant} onClick={() => setVariant(v.id)}>
            {v.label}
          </button>
        ))}
      </nav>
      <p className="blurb">{active.blurb}</p>
      <LiveMetrics variant={variant} />
      <Benchmark setVariant={setVariant} current={variant} />
      <Profiler id="dashboard" onRender={onDashboardRender}>
        <Active key={variant} />
      </Profiler>
      <footer>
        Built by <a href="https://www.meghbuch.in">Megh Buch</a> · React 19 · React Compiler 1.0 ·{' '}
        <a href="https://github.com/megh248/react-compiler-lab">GitHub</a> ·{' '}
        <a href="https://slow-vs-fast-2ppr.vercel.app/">Slow vs Fast</a>
      </footer>
    </main>
  );
}
