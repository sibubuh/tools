import { afterEach, describe, expect, it, vi } from 'vitest'

// node:tls is stubbed: no test opens a socket.
const connect = vi.hoisted(() => vi.fn())
vi.mock('node:tls', () => ({ connect }))

import { EventEmitter } from 'node:events'
import { inspectCertificate } from '../src/server/tls'

function fakeSocket() {
    const socket = new EventEmitter() as EventEmitter & {
        authorized: boolean
        authorizationError: string | null
        getPeerCertificate: () => unknown
        getProtocol: () => string | null
        getCipher: () => unknown
        destroy: () => void
    }
    socket.authorized = true
    socket.authorizationError = null
    socket.getPeerCertificate = () => ({ subject: { CN: 'hogwarts.test' }, valid_to: '2027-01-01' })
    socket.getProtocol = () => 'TLSv1.3'
    socket.getCipher = () => ({ name: 'TLS_AES_256_GCM_SHA384', version: 'TLSv1.3' })
    socket.destroy = vi.fn()
    return socket
}

afterEach(() => {
    connect.mockReset()
})

describe('inspectCertificate', () => {
    it('connects with rejectUnauthorized false and SNI set to the hostname', async () => {
        const socket = fakeSocket()
        connect.mockImplementation(() => socket)

        const pending = inspectCertificate('hogwarts.test', '203.0.113.10')
        socket.emit('secureConnect')
        await pending

        expect(connect).toHaveBeenCalledTimes(1)
        expect(connect.mock.calls[0]?.[0]).toMatchObject({
            host: '203.0.113.10',
            servername: 'hogwarts.test',
            rejectUnauthorized: false,
        })
    })

    it('reads the certificate and destroys the socket, never sending another byte', async () => {
        const socket = fakeSocket()
        connect.mockImplementation(() => socket)

        const pending = inspectCertificate('hogwarts.test', '203.0.113.10')
        socket.emit('secureConnect')
        const result = await pending

        expect(result).toMatchObject({ ok: true, protocol: 'TLSv1.3', authorized: true })
        expect(socket.destroy).toHaveBeenCalledTimes(1)
    })

    it('refuses to connect to a private address', async () => {
        const result = await inspectCertificate('gringotts.test', '10.0.0.5')

        expect(result).toMatchObject({ ok: false })
        expect(connect).not.toHaveBeenCalled()
    })

    it('turns a connection timeout into a gap', async () => {
        const socket = fakeSocket()
        connect.mockImplementation(() => socket)

        const pending = inspectCertificate('gringotts.test', '203.0.113.11', { timeoutMs: 50 })
        socket.emit('timeout')
        const result = await pending

        expect(result).toMatchObject({ ok: false, gap: expect.stringContaining('50 ms') })
        expect(socket.destroy).toHaveBeenCalledTimes(1)
    })

    it('turns a connection error into a gap', async () => {
        const socket = fakeSocket()
        connect.mockImplementation(() => socket)

        const pending = inspectCertificate('gringotts.test', '203.0.113.12')
        socket.emit('error', new Error('connection refused'))
        const result = await pending

        expect(result).toMatchObject({ ok: false, gap: 'connection refused' })
    })
})
