import { describe, expect, it } from 'vitest'
import {
    ASSET_BUDGET,
    HEAVY_INLINE_SCRIPT_BYTES,
    assetBudget,
    markupFacts,
} from '../src/lib/perf/assets'

const PAGE_URL = 'https://hogwarts.test/great-hall'

describe('markupFacts', () => {
    it('does not strip script or style, and reads a bare head script as blocking', () => {
        const html = `<html><head>
            <style>body { color: midnightblue; }</style>
            <script>const founder = 'Rowena Ravenclaw'</script>
            <script src="https://hogwarts.test/app.js"></script>
        </head><body></body></html>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references).toEqual([
            expect.objectContaining({ url: 'https://hogwarts.test/app.js', blocking: true }),
        ])
        expect(facts.blockingHeadScripts).toBe(1)
    })

    it('counts a large inline head script but not a small one, and never as a reference', () => {
        const heavy = `const houses = '${'Gryffindor Hufflepuff Ravenclaw Slytherin '.repeat(60)}'`
        const html = `<html><head>
            <script>const founder = 'Helga Hufflepuff'</script>
            <script>${heavy}</script>
        </head><body></body></html>`
        const facts = markupFacts(html, PAGE_URL)
        expect(heavy.length).toBeGreaterThanOrEqual(HEAVY_INLINE_SCRIPT_BYTES)
        expect(facts.heavyInlineHeadScripts).toBe(1)
        expect(facts.references).toEqual([])
        expect(facts.referencedCount).toBe(0)
    })

    it('does not count a large inline script outside the head', () => {
        const heavy = `const spells = '${'Expecto Patronum '.repeat(200)}'`
        const html = `<html><head></head><body><script>${heavy}</script></body></html>`
        expect(markupFacts(html, PAGE_URL).heavyInlineHeadScripts).toBe(0)
    })

    it('counts an applying head stylesheet but not a print one as blocking', () => {
        const html = `<html><head>
            <link rel="stylesheet" href="https://hogwarts.test/print.css" media="print">
            <link rel="stylesheet" href="https://hogwarts.test/screen.css" media="screen">
        </head><body></body></html>`
        const facts = markupFacts(html, PAGE_URL)
        const print = facts.references.find((r) => r.url.includes('print.css'))
        const screen = facts.references.find((r) => r.url.includes('screen.css'))
        expect(print?.blocking).toBe(false)
        expect(screen?.blocking).toBe(true)
        // Both apply to a request; only the applying one is render-blocking CSS.
        expect(facts.headStylesheets).toBe(1)
    })

    it('does not count async, defer, or a module script as blocking', () => {
        const html = `<html><head>
            <script src="https://hogwarts.test/async.js" async></script>
            <script src="https://hogwarts.test/defer.js" defer></script>
            <script src="https://hogwarts.test/module.js" type="module"></script>
        </head><body></body></html>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references.every((r) => r.blocking === false)).toBe(true)
        expect(facts.blockingHeadScripts).toBe(0)
    })

    it('skips a nomodule script entirely', () => {
        const html = `<html><head>
            <script src="https://hogwarts.test/legacy.js" nomodule></script>
        </head><body></body></html>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references).toEqual([])
        expect(facts.referencedCount).toBe(0)
    })

    it('takes only the first candidate of a srcset', () => {
        const html = `<body>
            <img srcset="https://hogwarts.test/small.jpg 480w, https://hogwarts.test/large.jpg 1200w">
        </body>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references.map((r) => r.url)).toEqual(['https://hogwarts.test/small.jpg'])
    })

    it('excludes a lazy image from referencedCount but counts a non-lazy one', () => {
        const html = `<body>
            <img src="https://hogwarts.test/lazy.jpg" loading="lazy">
            <img src="https://hogwarts.test/eager.jpg">
        </body>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.referencedCount).toBe(1)
        const lazy = facts.references.find((r) => r.url.includes('lazy.jpg'))
        const eager = facts.references.find((r) => r.url.includes('eager.jpg'))
        expect(lazy?.lazy).toBe(true)
        expect(eager?.lazy).toBe(false)
    })

    it('sets modernSibling for an img inside a picture offering webp, and not for a bare img', () => {
        const html = `<body>
            <picture>
                <source type="image/webp" srcset="https://hogwarts.test/sorting-hat.webp">
                <img src="https://hogwarts.test/sorting-hat.jpg" width="200" height="200">
            </picture>
            <img src="https://hogwarts.test/diagon-alley.jpg" width="200" height="200">
        </body>`
        const facts = markupFacts(html, PAGE_URL)
        const withPicture = facts.references.find((r) => r.url.includes('sorting-hat.jpg'))
        const bare = facts.references.find((r) => r.url.includes('diagon-alley.jpg'))
        expect(withPicture?.modernSibling).toBe(true)
        expect(bare?.modernSibling).toBe(false)
    })

    it('skips a malformed href without throwing', () => {
        const html = `<head><link rel="stylesheet" href="https://[not-a-host"></head><body>
            <img src="https://hogwarts.test/hogwarts-express.jpg">
        </body>`
        expect(() => markupFacts(html, PAGE_URL)).not.toThrow()
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references).toHaveLength(1)
    })

    it('never lets a data: URL or a duplicate URL reach references', () => {
        const html = `<body>
            <img src="data:image/gif;base64,R0lGODlh">
            <img src="https://hogwarts.test/hermione.jpg">
            <img src="https://hogwarts.test/hermione.jpg">
        </body>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references).toEqual([
            expect.objectContaining({ url: 'https://hogwarts.test/hermione.jpg' }),
        ])
    })

    it('counts iframe and preload references without ever requesting them', () => {
        const html = `<head>
            <link rel="preload" href="https://hogwarts.test/font.woff2">
        </head><body>
            <iframe src="https://gringotts.test/vault"></iframe>
        </body>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references).toEqual([])
        expect(facts.referencedCount).toBe(2)
    })
})

describe('assetBudget', () => {
    it('holds 6/6/12 against a page referencing 200 assets, blocking assets first', () => {
        const stylesheets = Array.from(
            { length: 40 },
            (_, i) =>
                `<link rel="stylesheet" href="https://hogwarts.test/css/${i}.css"${i % 2 === 0 ? ' media="print"' : ''}>`,
        ).join('')
        const scripts = Array.from(
            { length: 40 },
            (_, i) =>
                `<script src="https://hogwarts.test/js/${i}.js"${i % 2 === 0 ? ' async' : ''}></script>`,
        ).join('')
        const images = Array.from(
            { length: 120 },
            (_, i) => `<img src="https://hogwarts.test/img/${i}.jpg">`,
        ).join('')
        const html = `<head>${stylesheets}${scripts}</head><body>${images}</body>`
        const facts = markupFacts(html, PAGE_URL)
        expect(facts.references.length).toBe(200)

        const chosen = assetBudget(facts)
        const stylesheetsChosen = chosen.filter((r) => r.kind === 'stylesheet')
        const scriptsChosen = chosen.filter((r) => r.kind === 'script')
        const imagesChosen = chosen.filter((r) => r.kind === 'image')
        expect(stylesheetsChosen).toHaveLength(ASSET_BUDGET.stylesheets)
        expect(scriptsChosen).toHaveLength(ASSET_BUDGET.scripts)
        expect(imagesChosen).toHaveLength(ASSET_BUDGET.images)
        // The non-print (blocking) stylesheets and the non-async (blocking) scripts come first.
        expect(stylesheetsChosen.every((r) => r.blocking)).toBe(true)
        expect(scriptsChosen.every((r) => r.blocking)).toBe(true)
    })
})
