import { cloudflare } from '@cloudflare/vite-plugin'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
    // cloudflare() must come before tanstackStart(): Start's own preview-server plugin is ordered
    // last on purpose, so a platform plugin can register its handlers first. viteEnvironment points
    // it at the 'ssr' environment Start's server build already runs in, rather than a new one.
    // viteReact runs after tanstackStart: Start's dev client entry refuses to load unless the
    // React Refresh runtime resolves, and without that entry the page never hydrates.
    plugins: [
        cloudflare({ viteEnvironment: { name: 'ssr' } }),
        tailwindcss(),
        tanstackStart(),
        viteReact(),
    ],
})
