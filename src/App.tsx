import { Profiler, useEffect, useState } from 'react';
import NaiveDashboard from './variants/naive/Dashboard';
import ManualDashboard from './variants/manual/Dashboard';
import CompiledDashboard from './variants/compiled/Dashboard';
import { metrics, onDashboardRender, resetMetrics } from './metrics';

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

type Result = { variant: VariantId; scenario: string; commits: number; rowRenders: number; renderMs: number };

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

// Simulates real keystrokes: sets the input value and fires the same 'input' event a user would.
async function typeInto(target: string, chars: string) {
  const el = document.querySelector<HTMLInputElement>(`[data-bench="${target}"]`);
  if (!el) throw new Error(`Missing input ${target}`);
  for (const ch of chars) {
    valueSetter.call(el, el.value + ch);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await nextFrame();
  }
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
        await typeInto(scenario.target, scenario.chars);
        await wait(100);
        out.push({ variant: v.id, scenario: scenario.id, commits: metrics.commits, rowRenders: metrics.rowRenders, renderMs: metrics.renderMs });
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
      {results.length > 0 && (
        <table className="results">
          <thead>
            <tr><th>Scenario</th><th>Version</th><th className="num">Row renders</th><th className="num">Render time</th><th className="num">vs No memo</th></tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const base = results.find((b) => b.scenario === r.scenario && b.variant === 'naive');
              const pct = base && base.renderMs > 0 ? Math.round((1 - r.renderMs / base.renderMs) * 100) : 0;
              return (
                <tr key={r.scenario + r.variant} className={r.variant}>
                  <td>{scenarios.find((s) => s.id === r.scenario)!.label}</td>
                  <td>{variants.find((v) => v.id === r.variant)!.label}</td>
                  <td className="num">{r.rowRenders.toLocaleString()}</td>
                  <td className="num">{r.renderMs.toFixed(1)} ms</td>
                  <td className="num">{r.variant === 'naive' ? '—' : `${pct > 0 ? '−' : '+'}${Math.abs(pct)}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
      </header>
      <nav className="tabs">
        {variants.map((v) => (
          <button key={v.id} className={v.id === variant ? 'active' : ''} onClick={() => setVariant(v.id)}>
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
        Built by <a href="https://meghbuch.in">Megh Buch</a> · React 19 · React Compiler 1.0
      </footer>
    </main>
  );
}
