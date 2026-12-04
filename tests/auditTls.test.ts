import { afterEach, describe, expect, it, vi } from 'vitest'

// node:tls is stubbed: no test opens a socket.
const connect = vi.hoisted(() => vi.fn())
vi.mock('node:tls', () => ({ connect }))

import { EventEmitter } from 'node:events'
import type { PeerCertificate } from 'node:tls'
import { tlsFindingsOf } from '../src/lib/audit/tls'
import { certificateFactsOf, inspectCertificate } from '../src/server/tls'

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

    it('turns a synchronous throw from connect() into a gap, never a rejected promise', async () => {
        connect.mockImplementation(() => {
            throw new Error('The options.rejectUnauthorized option is not implemented')
        })

        await expect(inspectCertificate('gringotts.test', '203.0.113.13')).resolves.toMatchObject({
            ok: false,
            gap: 'The options.rejectUnauthorized option is not implemented',
        })
    })
})

function fakeCertificate(overrides: Partial<PeerCertificate> = {}): PeerCertificate {
    return {
        ca: false,
        raw: Buffer.alloc(0),
        subject: { CN: 'gringotts.test' },
        issuer: { CN: 'gringotts.test' },
        valid_from: 'Dec 1 00:00:00 2026 GMT',
        valid_to: 'Jan 1 00:00:00 2027 GMT',
        serialNumber: '00',
        fingerprint: '00:00',
        fingerprint256: '00:00',
        fingerprint512: '00:00',
        ...overrides,
    }
}

describe('certificateFactsOf', () => {
    it('parses the DNS entries out of the subject alternative names', () => {
        const facts = certificateFactsOf('gringotts.test', {
            ok: true,
            certificate: fakeCertificate({
                subjectaltname: 'DNS:gringotts.test, DNS:*.gringotts.test, IP Address:203.0.113.20',
            }),
            protocol: 'TLSv1.3',
            cipher: {
                name: 'TLS_AES_256_GCM_SHA384',
                version: 'TLSv1.3',
                standardName: 'AES_256_GCM',
            },
            authorized: true,
            authorizationError: null,
        })

        expect(facts).toMatchObject({
            hostname: 'gringotts.test',
            subjectAltNames: ['gringotts.test', '*.gringotts.test'],
            protocol: 'TLSv1.3',
            selfSigned: false,
        })
    })

    it('flags a self-signed chain from the authorization error', () => {
        const facts = certificateFactsOf('gringotts.test', {
            ok: true,
            certificate: fakeCertificate({ subjectaltname: 'DNS:gringotts.test' }),
            protocol: 'TLSv1.3',
            cipher: {
                name: 'TLS_AES_256_GCM_SHA384',
                version: 'TLSv1.3',
                standardName: 'AES_256_GCM',
            },
            authorized: false,
            authorizationError: 'DEPTH_ZERO_SELF_SIGNED_CERT',
        })

        expect(facts?.selfSigned).toBe(true)
    })

    it('returns null for a gap, never turning a handshake that never happened into facts', () => {
        expect(
            certificateFactsOf('gringotts.test', { ok: false, gap: 'no answer in 10000 ms' }),
        ).toBeNull()
    })
})

function factsOf(overrides: Partial<ReturnType<typeof baseFacts>> = {}) {
    return { ...baseFacts(), ...overrides }
}

function baseFacts() {
    return {
        hostname: 'gringotts.test',
        notBefore: new Date('2026-11-01T00:00:00Z'),
        notAfter: new Date('2027-06-01T00:00:00Z'),
        subjectAltNames: ['gringotts.test', '*.gringotts.test'],
        protocol: 'TLSv1.3',
        selfSigned: false,
    }
}

describe('tlsFindingsOf', () => {
    const NOW = new Date('2026-12-03T00:00:00Z')

    it('reports a clean certificate with no findings', () => {
        expect(tlsFindingsOf(factsOf(), NOW)).toEqual([])
    })

    it('scores an expired certificate as critical', () => {
        const findings = tlsFindingsOf(factsOf({ notAfter: new Date('2026-12-02T00:00:00Z') }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.certificate-expired', severity: 'critical' }),
        )
    })

    it('scores a not-yet-valid certificate as critical', () => {
        const findings = tlsFindingsOf(
            factsOf({ notBefore: new Date('2026-12-04T00:00:00Z') }),
            NOW,
        )
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.certificate-not-yet-valid', severity: 'critical' }),
        )
    })

    it('scores 13 days to expiry as warning, the day under the threshold', () => {
        const findings = tlsFindingsOf(factsOf({ notAfter: new Date('2026-12-16T00:00:00Z') }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.certificate-expiring-soon', severity: 'warning' }),
        )
    })

    it('scores exactly 14 days to expiry as info, not warning', () => {
        const findings = tlsFindingsOf(factsOf({ notAfter: new Date('2026-12-17T00:00:00Z') }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.certificate-expiring-soon', severity: 'info' }),
        )
    })

    it('scores 29 days to expiry as info, the day under the next threshold', () => {
        const findings = tlsFindingsOf(factsOf({ notAfter: new Date('2027-01-01T00:00:00Z') }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.certificate-expiring-soon', severity: 'info' }),
        )
    })

    it('scores exactly 30 days to expiry with no finding at all', () => {
        const findings = tlsFindingsOf(factsOf({ notAfter: new Date('2027-01-02T00:00:00Z') }), NOW)
        expect(findings.some((finding) => finding.id === 'tls.certificate-expiring-soon')).toBe(
            false,
        )
    })

    it('scores a hostname the SAN list does not cover as critical', () => {
        const findings = tlsFindingsOf(
            factsOf({ hostname: 'knockturn-alley.test', subjectAltNames: ['gringotts.test'] }),
            NOW,
        )
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.hostname-mismatch', severity: 'critical' }),
        )
    })

    it('matches a wildcard subject alternative name', () => {
        const findings = tlsFindingsOf(
            factsOf({ hostname: 'vault.gringotts.test', subjectAltNames: ['*.gringotts.test'] }),
            NOW,
        )
        expect(findings.some((finding) => finding.id === 'tls.hostname-mismatch')).toBe(false)
    })

    it('scores TLS 1.0 as warning', () => {
        const findings = tlsFindingsOf(factsOf({ protocol: 'TLSv1' }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.protocol-outdated', severity: 'warning' }),
        )
    })

    it('scores TLS 1.1 as warning', () => {
        const findings = tlsFindingsOf(factsOf({ protocol: 'TLSv1.1' }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.protocol-outdated', severity: 'warning' }),
        )
    })

    it('scores a self-signed chain as warning, not critical', () => {
        const findings = tlsFindingsOf(factsOf({ selfSigned: true }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'tls.self-signed', severity: 'warning' }),
        )
        expect(findings.some((finding) => finding.severity === 'critical')).toBe(false)
    })
})
