// The component's two pure decisions, run in `node` with nothing ever rendered.

import { describe, expect, it } from 'vitest'
import { nextMinifyValues, sourceForMinifyLanguage } from '../src/components/MinifyPlayground'
import { minifySampleOf } from '../src/lib/minify/languages'
import { DEFAULT_MINIFY_VALUES, MINIFY_OPTIONS } from '../src/lib/minify/options'
import type { MinifyOption, MinifyOptionKey } from '../src/lib/minify/options'

function optionByKey(key: MinifyOptionKey): MinifyOption {
    const option = MINIFY_OPTIONS.find((candidate) => candidate.key === key)
    if (!option) throw new Error(`no such option: ${key}`)
    return option
}

describe('sourceForMinifyLanguage', () => {
    it('swaps one catalogue sample for the other', () => {
        expect(sourceForMinifyLanguage(minifySampleOf('css'), 'javascript')).toBe(
            minifySampleOf('javascript'),
        )
    })

    it('seeds an empty pane', () => {
        expect(sourceForMinifyLanguage('   \n', 'css')).toBe(minifySampleOf('css'))
    })

    it('leaves code the visitor typed alone', () => {
        const pasted = '.gringotts-vault { color: gold }'
        expect(sourceForMinifyLanguage(pasted, 'javascript')).toBe(pasted)
    })
})

describe('nextMinifyValues', () => {
    it('reads a checkbox', () => {
        const next = nextMinifyValues(
            DEFAULT_MINIFY_VALUES,
            optionByKey('minifyWhitespace'),
            'false',
        )
        expect(next.minifyWhitespace).toBe(false)
    })

    it('reads a choice', () => {
        const next = nextMinifyValues(DEFAULT_MINIFY_VALUES, optionByKey('target'), 'es2015')
        expect(next.target).toBe('es2015')
    })

    it('keeps the previous value for a choice outside its own list', () => {
        const next = nextMinifyValues(DEFAULT_MINIFY_VALUES, optionByKey('target'), 'es2099')
        expect(next).toEqual(DEFAULT_MINIFY_VALUES)
    })

    it('keeps the previous value for a boolean that is neither word', () => {
        const next = nextMinifyValues(DEFAULT_MINIFY_VALUES, optionByKey('minifySyntax'), 'perhaps')
        expect(next).toEqual(DEFAULT_MINIFY_VALUES)
    })
})
