// The `.config.cjs` suffix is the whole filename, not a convention: pm2 only recognises a
// config whose name ends in .config.js, .config.cjs, .config.mjs, .json, or .yaml. Given any
// other name it reads nothing and dies on `Cannot read properties of undefined (reading
// 'deploy')`, a stack trace that never mentions the file. Renaming this breaks every deploy.
//
// pm2 loads this file with require(), and the release root's package.json declares
// "type": "module" (server/package.json) — a .js file there would be parsed as ESM and
// pm2's require() would fail to load it. .cjs forces CommonJS parsing regardless of that
// package.json, so module.exports below is read correctly.
module.exports = {
    apps: [
        {
            name: 'tools',
            script: '/var/www/tools/current/server/node-server.mjs',
            cwd: '/var/www/tools/current',
            instances: 1,
            // The result store (src/server/store.ts) lives in this one process's memory.
            // A second worker would hold scans the first cannot see, and a scan id would
            // resolve only on the worker that made it — cluster mode must never run here.
            exec_mode: 'fork',
            // The box has under a gigabyte of RAM free and also runs postgres and four
            // other sites; an unbounded heap here would take them down with it. 320 MB
            // keeps Node under the 400 MB restart threshold with headroom, and a restart
            // drops held results — the same behaviour the Cloudflare Worker already had,
            // since a request to a dead isolate also lost its in-memory state.
            node_args: '--max-old-space-size=320',
            max_memory_restart: '400M',
            env: { NODE_ENV: 'production', PORT: '3100', HOST: '127.0.0.1' },
        },
    ],
}
