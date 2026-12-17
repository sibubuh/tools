import type { Readable, Writable } from 'node:stream'
import { z } from 'zod'

/**
 * One callable tool: `name` and `description` as `tools/list` reports them, `input` the schema both
 * that listing's JSON Schema and `tools/call`'s validation come from, and `run`, reached only after
 * `input` has parsed the caller's own arguments.
 *
 * @since 0.2.0
 */
export type ToolEntry = {
    name: string
    description: string
    input: z.ZodType
    run(args: never): Promise<string>
}

const PARSE_ERROR = -32700
const INVALID_REQUEST = -32600
const METHOD_NOT_FOUND = -32601
const INVALID_PARAMS = -32602
const INTERNAL_ERROR = -32603

type JsonRpcId = string | number | null

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error)
}

/**
 * Serves `tools` over newline-delimited JSON-RPC on `input` and `output`. Generic over the protocol:
 * it knows `initialize`, `notifications/initialized`, `ping`, `tools/list`, and `tools/call`, and
 * nothing about what any one tool does.
 *
 * `output` carries JSON-RPC lines and nothing else. A client parses every line it reads, so a stray
 * `console.log` anywhere below this would corrupt the stream; diagnostics go to stderr.
 *
 * @since 0.2.0
 */
export function serve(
    tools: ToolEntry[],
    serverInfo: { name: string; version: string },
    input: Readable,
    output: Writable,
): void {
    function write(message: Record<string, unknown>): void {
        output.write(`${JSON.stringify(message)}\n`)
    }

    // A request carries an id and is answered; a notification carries none and never is, so an
    // absent id is the one case that writes nothing at all.
    function respond(id: JsonRpcId | undefined, result: unknown): void {
        if (id === undefined) return
        write({ jsonrpc: '2.0', id, result })
    }

    function fail(id: JsonRpcId | undefined, code: number, message: string): void {
        if (id === undefined) return
        write({ jsonrpc: '2.0', id, error: { code, message } })
    }

    // A tool that refuses or throws is a successful call reporting a failed tool, so it answers with
    // `isError` inside the result. A JSON-RPC `error` means the protocol itself failed — an unknown
    // method, unparseable JSON, a malformed envelope — and a client treats the two differently.
    function toolFailure(id: JsonRpcId | undefined, text: string): void {
        respond(id, { content: [{ type: 'text', text }], isError: true })
    }

    async function callTool(id: JsonRpcId | undefined, params: unknown): Promise<void> {
        if (!isRecord(params) || typeof params.name !== 'string') {
            fail(id, INVALID_PARAMS, 'tools/call needs a string "name".')
            return
        }
        const args = params.arguments ?? {}
        if (!isRecord(args)) {
            fail(id, INVALID_PARAMS, '"arguments" must be an object.')
            return
        }
        const tool = tools.find((candidate) => candidate.name === params.name)
        if (!tool) {
            toolFailure(id, `Unknown tool "${params.name}".`)
            return
        }
        const parsed = tool.input.safeParse(args)
        if (!parsed.success) {
            // `error.message` is the raw issue array as JSON. A refusal is the one message a caller
            // most needs to read, so it goes out as prose with the offending field named.
            toolFailure(id, z.prettifyError(parsed.error))
            return
        }
        try {
            respond(id, { content: [{ type: 'text', text: await tool.run(parsed.data as never) }] })
        } catch (error) {
            toolFailure(id, messageOf(error))
        }
    }

    async function handle(id: JsonRpcId | undefined, method: string, params: unknown) {
        switch (method) {
            case 'initialize': {
                // shortcut: the client's protocolVersion is echoed back unchecked; a tools-only
                // server has no revision-specific surface. Pin a supported list when this server
                // grows resources or prompts.
                const protocolVersion =
                    isRecord(params) && typeof params.protocolVersion === 'string'
                        ? params.protocolVersion
                        : null
                respond(id, { protocolVersion, capabilities: { tools: {} }, serverInfo })
                return
            }
            case 'notifications/initialized':
                // The table is fixed at startup, so there is nothing to do on the client's ack.
                return
            case 'ping':
                respond(id, {})
                return
            case 'tools/list':
                respond(id, {
                    tools: tools.map((tool) => ({
                        name: tool.name,
                        description: tool.description,
                        inputSchema: z.toJSONSchema(tool.input, { io: 'input' }),
                    })),
                })
                return
            case 'tools/call':
                await callTool(id, params)
                return
            default:
                fail(id, METHOD_NOT_FOUND, `Unknown method "${method}".`)
        }
    }

    function onMessage(line: string): void {
        let request: unknown
        try {
            request = JSON.parse(line)
        } catch {
            write({
                jsonrpc: '2.0',
                id: null,
                error: { code: PARSE_ERROR, message: 'Parse error' },
            })
            return
        }
        if (!isRecord(request) || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
            const id = isRecord(request) && 'id' in request ? (request.id as JsonRpcId) : null
            write({
                jsonrpc: '2.0',
                id,
                error: { code: INVALID_REQUEST, message: 'Invalid Request' },
            })
            return
        }
        const id = 'id' in request ? (request.id as JsonRpcId) : undefined
        handle(id, request.method, request.params).catch((error: unknown) => {
            fail(id, INTERNAL_ERROR, messageOf(error))
        })
    }

    // stdin arrives in arbitrary chunks, so a frame split across two of them must still parse as one
    // message. The buffer holds only the partial tail left between chunks.
    let buffer = ''
    input.on('data', (chunk: Buffer | string) => {
        buffer += chunk.toString()
        let newline = buffer.indexOf('\n')
        while (newline !== -1) {
            const line = buffer.slice(0, newline)
            buffer = buffer.slice(newline + 1)
            if (line.trim().length > 0) onMessage(line)
            newline = buffer.indexOf('\n')
        }
    })
}
