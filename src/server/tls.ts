// Opens one TLS connection to read a certificate, for the SSL tab. The only module that calls
// node:tls; tests/repo.test.ts pins it here alone.

import { connect, type CipherNameAndProtocol, type PeerCertificate } from 'node:tls'
import { isForbiddenAddress } from './http'

const TLS_TIMEOUT_MS = 10_000

/**
 * What one handshake read, or why the connection did not happen.
 * @since 0.2.0
 */
export type CertificateInspection =
    | {
          ok: true
          certificate: PeerCertificate
          protocol: string | null
          cipher: CipherNameAndProtocol
          authorized: boolean
          authorizationError: string | null
      }
    | { ok: false; gap: string }

/**
 * The plain facts the SSL category's rules judge, read off one handshake's own certificate. A
 * server-side type like `DnsRecords`: the SSL rules take this shape, never `CertificateInspection`
 * itself, so they stay free of any `node:tls` type.
 * @since 0.2.0
 */
export type CertificateFacts = {
    hostname: string
    notBefore: Date
    notAfter: Date
    subjectAltNames: string[]
    protocol: string | null
    selfSigned: boolean
}

/**
 * Turns one handshake's result into the facts its rules judge. Null when the handshake did not
 * happen at all (`inspection.ok` is false) — a gap is never turned into facts a rule could score.
 * @since 0.2.0
 */
export function certificateFactsOf(
    hostname: string,
    inspection: CertificateInspection,
): CertificateFacts | null {
    if (!inspection.ok) return null
    const subjectAltNames = (inspection.certificate.subjectaltname ?? '')
        .split(', ')
        .filter((entry) => entry.startsWith('DNS:'))
        .map((entry) => entry.slice('DNS:'.length).toLowerCase())
    return {
        hostname,
        notBefore: new Date(inspection.certificate.valid_from),
        notAfter: new Date(inspection.certificate.valid_to),
        subjectAltNames,
        protocol: inspection.protocol,
        selfSigned:
            !inspection.authorized && /SELF_SIGNED/i.test(inspection.authorizationError ?? ''),
    }
}

/**
 * Opens one TLS connection to `address` (SNI set to `hostname`), reads the peer certificate, the
 * negotiated protocol and cipher, and the authorization outcome, then destroys the socket. Not one
 * byte is sent after the handshake, and no further probe is made over the connection.
 * `rejectUnauthorized` is `false` so an expired or self-signed certificate is still read and
 * reported, rather than refused by Node before this module ever sees it. Refuses to connect to an
 * address `isForbiddenAddress` rejects, the same guard `http.ts` applies to every request. Never
 * throws: a refused address, a timeout, or a connection error each become a gap string.
 * shortcut: the TLS handshake is one connection, from one location, so a cipher or certificate that
 * differs by edge or by region is not seen; upgrade when the tool runs from more than one location.
 * @since 0.2.0
 */
export function inspectCertificate(
    hostname: string,
    address: string,
    options: { port?: number; timeoutMs?: number } = {},
): Promise<CertificateInspection> {
    if (isForbiddenAddress(address)) {
        return Promise.resolve({ ok: false, gap: `${address} is a private or loopback address` })
    }
    const port = options.port ?? 443
    const timeoutMs = options.timeoutMs ?? TLS_TIMEOUT_MS

    return new Promise((resolve) => {
        // A plain `secureConnect` listener, not the convenience second argument to `connect()`:
        // the listener is attached to `socket` after it is assigned, so there is no window where
        // the handshake could fire before this function has a reference to its own socket.
        let socket: ReturnType<typeof connect>
        try {
            socket = connect({
                host: address,
                port,
                servername: hostname,
                rejectUnauthorized: false,
                timeout: timeoutMs,
            })
        } catch (error) {
            // `connect()` itself can throw synchronously (an unsupported option on a runtime's
            // own `node:tls` shim, for one) instead of emitting `error` on a socket. That must
            // still become a gap, not a rejected promise: this is the one call in the executor
            // not already inside a listener.
            resolve({ ok: false, gap: error instanceof Error ? error.message : String(error) })
            return
        }
        socket.once('secureConnect', () => {
            const authorized = socket.authorized
            const result: CertificateInspection = {
                ok: true,
                certificate: socket.getPeerCertificate(),
                protocol: socket.getProtocol(),
                cipher: socket.getCipher(),
                authorized,
                authorizationError: authorized ? null : String(socket.authorizationError),
            }
            socket.destroy()
            resolve(result)
        })
        socket.once('timeout', () => {
            socket.destroy()
            resolve({ ok: false, gap: `no answer in ${timeoutMs} ms` })
        })
        socket.once('error', (error) => {
            socket.destroy()
            resolve({ ok: false, gap: error instanceof Error ? error.message : String(error) })
        })
    })
}
