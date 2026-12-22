# React Compiler Lab ⚛️

**Is the React Compiler the end of `useMemo`?** This lab builds the same dashboard three ways and measures how much work React does in each.

| Version | What it is |
|---|---|
| **No memo** | Plain React. No `useMemo`, `useCallback` or `memo()`. |
| **Manual memo** | The same dashboard, optimised by hand the way most teams do it today. |
| **React Compiler** | A line-for-line copy of *No memo*, compiled with `babel-plugin-react-compiler` 1.0. |

![Screenshot](docs/screenshot.png)

## Results

The dashboard shows 400 product rows, summary stats, a search box, a sort menu and an unrelated "quick note" input. The built-in benchmark replays the same keystrokes on each version and reads the work done from React's `<Profiler>`.

Median of 3 runs, production build, headless Chrome:

| Scenario | Version | Row renders | Render time |
|---|---|---:|---:|
| Type 30 chars in an unrelated input | No memo | 12,000 | 605 ms |
| | Manual memo | 0 | 15.9 ms |
| | **React Compiler** | **0** | **3.2 ms** |
| Type a search query (5 chars) | No memo | 1,234 | 52 ms |
| | Manual memo | 419 | 8.3 ms |
| | **React Compiler** | **419** | **25.8 ms** |

Your numbers will differ by machine. Click **Run benchmark** to get your own.

## What I learned

1. **The compiler beat my hand-written memo on unrelated updates.** Both versions skip the rows. The compiler also caches the whole `visible.map(...)` JSX, so React doesn't even rebuild 400 row elements and shallow-compare their props. Manual `memo()` still pays for that comparison work.
2. **It didn't beat it on search.** It rendered the same 419 rows, but each row was about 3× slower. The cause is `formatPrice()`, a plain helper that creates a new `Intl.NumberFormat` on every call. The compiler only memoises components and hooks, not ordinary functions. When I moved the formatter to module scope, the compiled search time dropped to about 11 ms, the same as manual memo.
3. **So the compiler doesn't fix slow code.** Slow helpers, huge lists (use virtualisation) and code that breaks the [Rules of React](https://react.dev/reference/rules) are still your job. What it removes is the busywork of deciding what to memoise.

## How it works

- `vite.config.ts` runs the React Compiler **only** on `src/variants/compiled/**`, so all three versions live in one build.
- `react-dom/client` is aliased to `react-dom/profiling`, so `<Profiler>` timings also work in production builds.
- Render counts are recorded in Profiler `onRender` callbacks, never during render. This keeps the measured components pure and doesn't make the compiler skip them.
- The benchmark fires real `input` events, the same ones a user's keystrokes would fire, and waits a frame between each one.

```
src/
  data.ts                      2,000 generated products (seeded, identical every run)
  metrics.ts                   Profiler callbacks + counters
  App.tsx                      tabs, live metrics, benchmark runner
  variants/naive/Dashboard.tsx     no memoisation
  variants/manual/Dashboard.tsx    useMemo / useCallback / memo
  variants/compiled/Dashboard.tsx  exact copy of naive, compiled
```

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview   # production numbers
```

## Stack

React 19.3 · React Compiler 1.0 · Vite 7 · TypeScript

---

Built by [Megh Buch](https://meghbuch.in), a frontend engineer focused on React performance. [LinkedIn](https://www.linkedin.com/in/megh-buch)

## Checking the compiler really ran

If a component breaks the Rules of React, the React Compiler skips it without a warning, and the "compiled" numbers would measure plain React. `npm run lint` runs the `eslint-plugin-react-hooks` rules (React Compiler 1.0) and the build fails if any component breaks them.
