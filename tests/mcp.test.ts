// Drives the real dispatcher over a fake stdio pair: a Readable fed frames, and a Writable
// collecting the lines written back. No child process, no network.

import { Readable, Writable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { serve } from '../src/mcp/stdio'
import { TOOLS } from '../src/mcp/tools'

function harness() {
    const input = new Readable({ read() {} })
    const written: string[] = []
    const output = new Writable({
        write(chunk, _encoding, callback) {
            written.push(String(chunk))
            callback()
        },
    })
    serve(TOOLS, { name: 'sibubuh-tools', version: '0.1.0' }, input, output)
    return {
        send: (frame: unknown) => input.push(`${JSON.stringify(frame)}\n`),
        sendRaw: (text: string) => input.push(text),
        messages: () =>
            written
                .join('')
                .split('\n')
                .filter((line) => line.length > 0)
                .map((line) => JSON.parse(line)),
    }
}

describe('the MCP stdio dispatcher', () => {
    it('answers initialize with the echoed protocol version, the tool capability, and the server name', async () => {
        const { send, messages } = harness()
        send({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: {
                protocolVersion: '2025-06-18',
                capabilities: {},
                clientInfo: { name: 'probe', version: '0' },
            },
        })
        await vi.waitFor(() => expect(messages()).toHaveLength(1))
        const [{ result }] = messages()
        expect(result.protocolVersion).toBe('2025-06-18')
        expect(result.capabilities).toEqual({ tools: {} })
        expect(result.serverInfo.name).toBe('sibubuh-tools')
    })

    it('answers nothing for a notification, and still answers the request behind it', async () => {
        const { send, messages } = harness()
        send({ jsonrpc: '2.0', method: 'notifications/initialized' })
        send({ jsonrpc: '2.0', id: 2, method: 'ping' })
        await vi.waitFor(() => expect(messages()).toHaveLength(1))
        expect(messages()[0].result).toEqual({})
    })

    it('lists the table with a JSON Schema derived from each tool’s own input schema', async () => {
        const { send, messages } = harness()
        send({ jsonrpc: '2.0', id: 3, method: 'tools/list' })
        await vi.waitFor(() => expect(messages()).toHaveLength(1))
        const { tools } = messages()[0].result
        expect(tools.map((tool: { name: string }) => tool.name)).toEqual([
            'format_code',
            'minify_code',
        ])
        expect(tools[0].inputSchema.type).toBe('object')
        expect([...tools[0].inputSchema.required].sort()).toEqual(['language', 'source'])
    })

    it('parses a frame split across two stdin chunks as one message', async () => {
        const { sendRaw, messages } = harness()
        const frame = JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'ping' })
        sendRaw(frame.slice(0, 10))
        sendRaw(`${frame.slice(10)}\n`)
        await vi.waitFor(() => expect(messages()).toHaveLength(1))
        expect(messages()[0].result).toEqual({})
    })

    it('formats code through format_code, honouring the options the caller sends', async () => {
        const { send, messages } = harness()
        send({
            jsonrpc: '2.0',
            id: 5,
            method: 'tools/call',
            params: {
                name: 'format_code',
                arguments: {
                    source: `const spell={name:"Lumos",kind:'charm'}`,
                    language: 'javascript',
                    options: { singleQuote: true, semi: false },
                },
            },
        })
        await vi.waitFor(() => expect(messages()).toHaveLength(1))
        const { result } = messages()[0]
        expect(result.isError).toBeUndefined()
        expect(result.content[0].text.trim()).toBe(`const spell = { name: 'Lumos', kind: 'charm' }`)
    })

    it('minifies code through minify_code and reports what it saved', async () => {
        const { send, messages } = harness()
        send({
            jsonrpc: '2.0',
            id: 9,
            method: 'tools/call',
            params: {
                name: 'minify_code',
                arguments: {
                    source: '.cryptex {\n    color: #ff0000;\n    margin: 0px 0px 0px 0px;\n}\n',
                    language: 'css',
                },
            },
        })
        await vi.waitFor(() => expect(messages()).toHaveLength(1), { timeout: 10_000 })
        const { result } = messages()[0]
        expect(result.isError).toBeUndefined()
        expect(result.content[0].text).toMatch(
            /^\.cryptex\{color:red;margin:0\}\n\n\d+ B → \d+ B \(\d+% smaller\), \d+ B gzipped$/,
        )
    })

    it('reports an unknown tool as a failed tool and an unknown method as a protocol error', async () => {
        const { send, messages } = harness()
        send({
            jsonrpc: '2.0',
            id: 6,
            method: 'tools/call',
            params: { name: 'summon_patronus', arguments: {} },
        })
        send({ jsonrpc: '2.0', id: 7, method: 'nonexistent/method' })
        await vi.waitFor(() => expect(messages()).toHaveLength(2))
        const [unknownTool, unknownMethod] = messages()
        expect(unknownTool.result.isError).toBe(true)
        expect(unknownTool.error).toBeUndefined()
        expect(unknownMethod.result).toBeUndefined()
        expect(unknownMethod.error.code).toBe(-32601)
    })

    it('reports arguments the schema rejects as a failed tool, not a protocol error', async () => {
        const { send, messages } = harness()
        send({
            jsonrpc: '2.0',
            id: 8,
            method: 'tools/call',
            params: { name: 'format_code', arguments: { source: '', language: 'javascript' } },
        })
        await vi.waitFor(() => expect(messages()).toHaveLength(1))
        const [message] = messages()
        expect(message.result.isError).toBe(true)
        expect(message.error).toBeUndefined()
    })
})
