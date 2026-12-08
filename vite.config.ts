import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
    // The server bundle inlines every dependency so a release is a directory of files, never an
    // install. The deployment box has under a gigabyte of free memory and four gigabytes of disk
    // shared with other sites; an install there is the one thing that would cost both.
    //
    // Build only. The dev server runs SSR through Vite's module runner, which evaluates an
    // inlined module as ESM; react ships CommonJS, so inlining it there makes the first render
    // die on `module is not defined`. Externalising in dev is also what keeps a reload fast.
    environments: command === 'build' ? { ssr: { resolve: { noExternal: true } } } : {},
    // viteReact runs after tanstackStart: Start's dev client entry refuses to load unless the
    // React Refresh runtime resolves, and without that entry the page never hydrates.
    plugins: [tailwindcss(), tanstackStart(), viteReact()],
}))
