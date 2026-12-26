import type { ProfilerOnRenderCallback } from 'react';

// Mutated only from Profiler callbacks (after commit), never during render,
// so the measured components stay pure and compiler-friendly.
export const metrics = { commits: 0, renderMs: 0, rowRenders: 0, worstInteractionMs: 0, interactions: 0 };

export function resetMetrics() {
  metrics.commits = 0;
  metrics.renderMs = 0;
  metrics.rowRenders = 0;
  metrics.worstInteractionMs = 0;
  metrics.interactions = 0;
}

// Real interactions (your own typing and clicks), measured by the browser's Event Timing API:
// the time from the input event until the next frame is painted. The slowest one is what
// INP reports for a page with few interactions. Chromium-based browsers only; elsewhere it stays 0.
export const supportsEventTiming =
  typeof PerformanceObserver !== 'undefined' &&
  (PerformanceObserver.supportedEntryTypes ?? []).includes('event');

if (supportsEventTiming) {
  const seen = new Set<number>();
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as (PerformanceEventTiming & { interactionId?: number })[]) {
      if (!e.interactionId) continue;               // not part of a user interaction
      if (!seen.has(e.interactionId)) { seen.add(e.interactionId); metrics.interactions += 1; }
      metrics.worstInteractionMs = Math.max(metrics.worstInteractionMs, e.duration);
    }
  }).observe({ type: 'event', durationThreshold: 16, buffered: false } as PerformanceObserverInit);
}

export const onDashboardRender: ProfilerOnRenderCallback = (_id, _phase, actualDuration) => {
  metrics.commits += 1;
  metrics.renderMs += actualDuration;
};

export const onRowRender: ProfilerOnRenderCallback = () => {
  metrics.rowRenders += 1;
};
