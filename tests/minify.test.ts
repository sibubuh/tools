// What `tests/minifyOptions.test.ts` cannot prove: that esbuild honours the options the panel
// sends. It runs the real engine over the real transform options, through the package's Node
// entry — the browser entry the app loads needs an `initialize({ wasmURL })` call that only a
// bundler can satisfy, so `minifySource` itself is verified by a live run instead.

import * as esbuild from 'esbuild-wasm'
import { afterAll, describe, expect, it } from 'vitest'
import { MINIFY_LANGUAGES, minifySampleOf } from '../src/lib/minify/languages'
import { DEFAULT_MINIFY_VALUES } from '../src/lib/minify/options'
import { byteLength } from '../src/lib/minify/size'
import { toTransformOptions } from '../src/lib/minify/transform'
import { savingPercent } from '../src/lib/size'

/** The saving the page's own size bar would report for this output, in whole percent. */
function savingOn(languageId: 'css' | 'javascript', output: string): number {
    return savingPercent(byteLength(minifySampleOf(languageId)), byteLength(output))
}

afterAll(async () => {
    // esbuild keeps a worker alive between calls; without this the run does not exit.
    await esbuild.stop()
})

async function run(languageId: 'css' | 'javascript', values = DEFAULT_MINIFY_VALUES) {
    const language = MINIFY_LANGUAGES.find((candidate) => candidate.id === languageId)
    if (!language) throw new Error(`no such language: ${languageId}`)
    const result = await esbuild.transform(language.sample, toTransformOptions(language, values))
    return result.code
}

describe('minifying with the panel defaults', () => {
    it('shrinks the CSS sample', async () => {
        const output = await run('css')
        expect(savingOn('css', output)).toBeGreaterThan(25)
        expect(output).not.toContain('Gringotts vault door')
    })

    it('shrinks the JavaScript sample and renames its identifiers', async () => {
        const output = await run('javascript')
        expect(savingOn('javascript', output)).toBeGreaterThan(25)
        expect(output).not.toContain('preferredHouse')
    })

    it('drops a legal comment by default', async () => {
        expect(await run('javascript')).not.toContain('The Sorting Hat')
    })
})

describe('each control changes the output', () => {
    it('keeps the whitespace when the toggle is off', async () => {
        const kept = await run('css', { ...DEFAULT_MINIFY_VALUES, minifyWhitespace: false })
        expect(kept).toContain('\n')
        expect(kept.length).toBeGreaterThan((await run('css')).length)
    })

    it('keeps the identifiers when the toggle is off', async () => {
        const kept = await run('javascript', {
            ...DEFAULT_MINIFY_VALUES,
            minifyIdentifiers: false,
        })
        expect(kept).toContain('preferredHouse')
    })

    it('keeps a legal comment in place when asked to', async () => {
        const kept = await run('javascript', {
            ...DEFAULT_MINIFY_VALUES,
            legalComments: 'inline',
        })
        expect(kept).toContain('The Sorting Hat')
    })

    it('lowers the syntax an older target cannot read', async () => {
        const language = MINIFY_LANGUAGES[1]
        if (!language) throw new Error('the JavaScript entry left the catalogue')
        const source = 'export const nameOf = (wizard) => wizard?.name ?? "unknown"'
        const modern = await esbuild.transform(
            source,
            toTransformOptions(language, DEFAULT_MINIFY_VALUES),
        )
        const legacy = await esbuild.transform(
            source,
            toTransformOptions(language, { ...DEFAULT_MINIFY_VALUES, target: 'es2015' }),
        )
        expect(modern.code).toContain('?.')
        expect(legacy.code).not.toContain('?.')
    })
})
