import { defineConfig } from 'vite'

// A second config rather than a flag on vite.config.ts: that file's `tanstackStart()` owns the
// environments and the builder, and it inlines every dependency into its SSR bundle. This build
// needs the opposite — `node_modules` stays external so a package that reads its own files at
// runtime still finds them relative to its own directory, which an inlined copy would lose.
export default defineConfig({
    build: {
        ssr: 'src/mcp/server.ts',
        outDir: 'dist/mcp',
        target: 'node22',
        emptyOutDir: true,
    },
})
