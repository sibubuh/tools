// The built server exports a fetch handler and nothing else; this opens the socket for it.
// Loopback only: nginx is the only thing that should be able to reach this process, and the
// scanner's own address guard is the last line rather than the first.
import { serve } from 'srvx/node'
import handler from '../dist/server/server.js'

serve({
    fetch: handler.fetch,
    port: Number(process.env.PORT ?? 3100),
    hostname: process.env.HOST ?? '127.0.0.1',
})
