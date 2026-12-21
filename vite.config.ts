import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The React Compiler runs ONLY on src/variants/compiled/**.
// The other variants are built without it, so all three can be compared in one app.
export default defineConfig({
  base: './',
  plugins: [
    react({
      babel: {
        plugins: [
          [
            'babel-plugin-react-compiler',
            { sources: (filename: string) => filename.includes('/variants/compiled/') },
          ],
        ],
      },
    }),
  ],
  resolve: {
    // Profiling build of react-dom, so <Profiler> timings also work in production.
    alias: { 'react-dom/client': 'react-dom/profiling' },
  },
});
