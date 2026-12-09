import { describe, expect, it } from 'vitest'
import { MAX_INPUT_BYTES, WEBP_INPUT_TYPES, rejectionFor, webpNameOf } from '../src/lib/webp/files'

function fileOf(
    name: string,
    type: string,
    size = 1024,
): { name: string; type: string; size: number } {
    return { name, type, size }
}

describe('rejectionFor', () => {
    it.each(WEBP_INPUT_TYPES)('accepts a catalogued type: %s', (type) => {
        expect(rejectionFor(fileOf('gringotts-vault.png', type))).toBeNull()
    })

    it('rejects a PDF, naming the file', () => {
        expect(rejectionFor(fileOf('horcrux.pdf', 'application/pdf'))).toBe(
            'horcrux.pdf is not a supported image type.',
        )
    })

    it('rejects an SVG, naming the file', () => {
        expect(rejectionFor(fileOf('sangreal-fresco.svg', 'image/svg+xml'))).toBe(
            'sangreal-fresco.svg is not a supported image type.',
        )
    })

    it('rejects a file over the cap, naming the file', () => {
        const oversize = fileOf('gringotts-vault.png', 'image/png', MAX_INPUT_BYTES + 1)
        expect(rejectionFor(oversize)).toBe('gringotts-vault.png is over the 25 MB limit.')
    })

    it('accepts a file at exactly the cap', () => {
        const atCap = fileOf('gringotts-vault.png', 'image/png', MAX_INPUT_BYTES)
        expect(rejectionFor(atCap)).toBeNull()
    })
})

describe('webpNameOf', () => {
    it('replaces the extension of a plain name', () => {
        expect(webpNameOf('sangreal-fresco.jpeg')).toBe('sangreal-fresco.webp')
    })

    it('appends an extension to a name with none', () => {
        expect(webpNameOf('horcrux')).toBe('horcrux.webp')
    })

    it('keeps a dotfile whole, not stripping its leading dot as an extension', () => {
        expect(webpNameOf('.gitignore')).toBe('.gitignore.webp')
    })

    it('replaces only the last of a double extension', () => {
        expect(webpNameOf('horcrux.tar.gz')).toBe('horcrux.tar.webp')
    })

    it('keeps a name already ending .webp unchanged', () => {
        expect(webpNameOf('gringotts-vault.webp')).toBe('gringotts-vault.webp')
    })
})
