import type { ProfilerOnRenderCallback } from 'react';

// Mutated only from Profiler callbacks (after commit), never during render,
// so the measured components stay pure and compiler-friendly.
export const metrics = { commits: 0, renderMs: 0, rowRenders: 0 };

export function resetMetrics() {
  metrics.commits = 0;
  metrics.renderMs = 0;
  metrics.rowRenders = 0;
}

export const onDashboardRender: ProfilerOnRenderCallback = (_id, _phase, actualDuration) => {
  metrics.commits += 1;
  metrics.renderMs += actualDuration;
};

export const onRowRender: ProfilerOnRenderCallback = () => {
  metrics.rowRenders += 1;
};
