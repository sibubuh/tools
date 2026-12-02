import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
    // viteReact runs after tanstackStart: Start's dev client entry refuses to load unless the
    // React Refresh runtime resolves, and without that entry the page never hydrates.
    plugins: [tailwindcss(), tanstackStart(), viteReact()],
})
