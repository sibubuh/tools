import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { typoFindings } from '../src/lib/compare/typos'
import { bodyOfFragment } from '../src/server/sources/html'

const URL_ = 'https://gringotts.test/tentang-kami/'
const PATH = '/tentang-kami/'

// The page as a reader sees its text, read the same way a live page is read.
const textOf = (file: string) =>
    bodyOfFragment(
        readFileSync(fileURLToPath(new URL(`./fixtures/${file}`, import.meta.url)), 'utf8'),
        URL_,
    ).text

const check = (text: string) => typoFindings(text, URL_, PATH, 'b')

describe('typoFindings, Indonesian copy that is correct', () => {
    // Each case is a word a naive rule once flagged wrongly: reduplication, decimal separators, and the like.
    it('reports no finding on the reduplicated words (anak-anak, hati-hati)', () => {
        expect(check('Anak-anak boleh berkunjung dengan hati-hati.')).toEqual([])
    })

    it('reports no finding on decimal separators (Rp1.500.000, 3,5 juta)', () => {
        expect(
            check('Biaya sewa Rp1.500.000 per tahun, atau 3,5 juta untuk brankas besar.'),
        ).toEqual([])
    })

    it('reports no finding on an acronym run (PT BPJS KETENAGAKERJAAN)', () => {
        expect(check('Badan hukum kami PT BPJS KETENAGAKERJAAN sejak 1473.')).toEqual([])
    })

    it('reports no finding on the spaced idiom "sama sama"', () => {
        expect(check('Terima kasih, sama sama.')).toEqual([])
    })

    it('reports no finding on a domain or an e-mail address', () => {
        expect(
            check('Kirim surat ke tentang@gringotts.test atau kunjungi gringotts.test.'),
        ).toEqual([])
    })

    it('reports no finding on the full Indonesian fixture page', () => {
        expect(check(textOf('gringotts-tentang-kami.html'))).toEqual([])
    })
})

describe('typoFindings, block boundaries', () => {
    it('reports no repeated word when a heading ends where the next paragraph begins', () => {
        const body = bodyOfFragment('<h2>Tentang Kami</h2><p>Kami adalah bank.</p>', URL_)
        expect(check(body.text)).toEqual([])
    })
})

describe('typoFindings, text that is wrong', () => {
    it('reports a repeated word separated by a space', () => {
        const [finding] = check('Kantor ini ini buka setiap hari.')
        expect(finding).toMatchObject({
            category: 'typo',
            site: 'b',
            pageUrl: URL_,
            id: 'typo.repeated-word.b.tentang-kami_',
        })
        expect(finding?.detail).toContain('"ini ini"')
        expect(finding?.suggestion).toContain('Keep one "ini"')
    })

    it('reports a missing space after a comma', () => {
        const [finding] = check('Harga,murah sekali di sini.')
        expect(finding).toMatchObject({ id: 'typo.missing-space.b.tentang-kami_' })
        expect(finding?.suggestion).toContain('Put a space after the punctuation in "Harga,murah"')
    })

    it('reports placeholder copy left on the page', () => {
        const [finding] = check('Lorem ipsum dolor sit amet, consectetur.')
        expect(finding).toMatchObject({ title: 'Placeholder text is left on the page' })
        expect(finding?.suggestion).toContain('Replace "Lorem ipsum"')
    })

    it('reports one finding per rule per page, quoting up to three hits', () => {
        const found = check('Ini ini. Itu itu. Dia dia. Anda anda.')
        expect(found).toHaveLength(1)
        expect(found[0]?.detail).toContain('and 1 more')
    })
})
