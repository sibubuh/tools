import { describe, expect, it } from 'vitest'
import { qrFileNameOf, qrLinesOf } from '../src/lib/qr/lines'

describe('qrLinesOf', () => {
    it('drops a blank line', () => {
        expect(qrLinesOf('Hogwarts\n\nGringotts')).toEqual(['Hogwarts', 'Gringotts'])
    })

    it('trims each line', () => {
        expect(qrLinesOf('  Hogwarts  \n  Gringotts  ')).toEqual(['Hogwarts', 'Gringotts'])
    })

    it('handles CRLF line endings', () => {
        expect(qrLinesOf('Hogwarts\r\nGringotts\r\nDiagon Alley')).toEqual([
            'Hogwarts',
            'Gringotts',
            'Diagon Alley',
        ])
    })

    it('keeps a single line with no newline at all', () => {
        expect(qrLinesOf('https://hogwarts.test')).toEqual(['https://hogwarts.test'])
    })

    it('returns an empty array for an all-whitespace input', () => {
        expect(qrLinesOf('   \n\t\n   ')).toEqual([])
    })

    it('keeps every line of a large input, with no cap', () => {
        const lines = Array.from({ length: 5000 }, (_, i) => `Gringotts vault ${i}`)
        expect(qrLinesOf(lines.join('\n'))).toEqual(lines)
    })
})

describe('qrFileNameOf', () => {
    it('slugs a URL', () => {
        expect(qrFileNameOf('https://hogwarts.test/about', 0, 'svg')).toBe(
            'qr-1-https-hogwarts-test-about.svg',
        )
    })

    it('gives two identical lines different names via the index', () => {
        expect(qrFileNameOf('Gringotts', 0, 'svg')).toBe('qr-1-gringotts.svg')
        expect(qrFileNameOf('Gringotts', 1, 'svg')).toBe('qr-2-gringotts.svg')
    })

    it('falls back to the index alone when the line has no alphanumeric character', () => {
        expect(qrFileNameOf('!!!', 2, 'png')).toBe('qr-3.png')
    })

    it('caps the slug at 40 characters', () => {
        const line = 'Robert Langdon and Sophie Neveu race across the Louvre at midnight'
        const name = qrFileNameOf(line, 0, 'svg')
        const slug = name.slice('qr-1-'.length, name.length - '.svg'.length)
        expect(slug.length).toBe(40)
    })

    it('applies the given extension', () => {
        expect(qrFileNameOf('Gringotts', 0, 'png')).toBe('qr-1-gringotts.png')
    })
})
