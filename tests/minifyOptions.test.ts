import { describe, expect, it } from 'vitest'
import { MINIFY_LANGUAGES, minifyLanguageById } from '../src/lib/minify/languages'
import type { MinifyLanguage } from '../src/lib/minify/languages'
import {
    DEFAULT_MINIFY_VALUES,
    MINIFY_OPTIONS,
    minifyDefaultLabel,
    minifyOptionsFor,
} from '../src/lib/minify/options'
import type { MinifyOption, MinifyOptionKey } from '../src/lib/minify/options'
import { toTransformOptions } from '../src/lib/minify/transform'

/** Looks a language up without a non-null assertion; throws if the catalogue ever drops it. */
function languageOf(id: 'css' | 'javascript'): MinifyLanguage {
    const language = minifyLanguageById(id)
    if (!language) throw new Error(`no such language: ${id}`)
    return language
}

/** Looks an option up by key without a non-null assertion; throws if the catalogue drops it. */
function optionByKey(key: MinifyOptionKey): MinifyOption {
    const option = MINIFY_OPTIONS.find((candidate) => candidate.key === key)
    if (!option) throw new Error(`no such option: ${key}`)
    return option
}

const keysOf = (options: MinifyOption[]) => options.map((option) => option.key)

describe('languages', () => {
    it('has a unique id per language', () => {
        const ids = MINIFY_LANGUAGES.map((language) => language.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    it('opens every language with a sample long enough to visibly shrink', () => {
        for (const language of MINIFY_LANGUAGES) {
            expect(language.sample.length).toBeGreaterThan(100)
        }
    })

    it('returns null for an id outside the catalogue', () => {
        expect(minifyLanguageById('scss')).toBeNull()
    })
})

describe('options', () => {
    it('has a unique key per option', () => {
        const keys = MINIFY_OPTIONS.map((option) => option.key)
        expect(new Set(keys).size).toBe(keys.length)
    })

    it('lists every choice option default among its own choices', () => {
        for (const option of MINIFY_OPTIONS) {
            if (option.kind !== 'choice') continue
            const values = option.choices.map((choice) => choice.value)
            expect(values).toContain(option.fallback)
        }
    })

    it('defaults every option to the value esbuild minify would set', () => {
        expect(DEFAULT_MINIFY_VALUES).toEqual({
            minifyWhitespace: true,
            minifyIdentifiers: true,
            minifySyntax: true,
            target: 'esnext',
            legalComments: 'none',
        })
    })

    it('hides the controls a CSS transform would ignore', () => {
        expect(keysOf(minifyOptionsFor('css'))).toEqual([
            'minifyWhitespace',
            'minifySyntax',
            'legalComments',
        ])
    })

    it('shows every control for JavaScript', () => {
        expect(keysOf(minifyOptionsFor('javascript'))).toEqual([
            'minifyWhitespace',
            'minifyIdentifiers',
            'minifySyntax',
            'target',
            'legalComments',
        ])
    })

    it('writes a default the way the panel shows it', () => {
        expect(minifyDefaultLabel(optionByKey('minifyWhitespace'))).toBe('on')
        expect(minifyDefaultLabel(optionByKey('target'))).toBe('esnext')
        expect(minifyDefaultLabel(optionByKey('legalComments'))).toBe('Drop')
    })
})

describe('toTransformOptions', () => {
    it('sends the language loader and the defaults', () => {
        expect(toTransformOptions(languageOf('css'), DEFAULT_MINIFY_VALUES)).toEqual({
            loader: 'css',
            minifyWhitespace: true,
            minifyIdentifiers: true,
            minifySyntax: true,
            legalComments: 'none',
        })
    })

    it('sends target for JavaScript and omits it for CSS', () => {
        const javascript = toTransformOptions(languageOf('javascript'), {
            ...DEFAULT_MINIFY_VALUES,
            target: 'es2015',
        })
        expect(javascript.loader).toBe('js')
        expect(javascript.target).toBe('es2015')
        expect(toTransformOptions(languageOf('css'), DEFAULT_MINIFY_VALUES)).not.toHaveProperty(
            'target',
        )
    })

    it('carries each minify toggle through', () => {
        const options = toTransformOptions(languageOf('javascript'), {
            ...DEFAULT_MINIFY_VALUES,
            minifyWhitespace: false,
            minifyIdentifiers: false,
            minifySyntax: false,
        })
        expect(options.minifyWhitespace).toBe(false)
        expect(options.minifyIdentifiers).toBe(false)
        expect(options.minifySyntax).toBe(false)
    })

    // The legal-comments union lives as a tuple in transform.ts because nothing structural ties
    // it to the catalogue. This is the check that keeps the two from drifting apart: a value
    // added to the panel but not the tuple would fall back to 'none' in front of a visitor.
    it('accepts every legal-comments choice the panel offers', () => {
        const option = optionByKey('legalComments')
        if (option.kind !== 'choice') throw new Error('legalComments is no longer a choice')
        for (const choice of option.choices) {
            const options = toTransformOptions(languageOf('css'), {
                ...DEFAULT_MINIFY_VALUES,
                legalComments: choice.value,
            })
            expect(options.legalComments).toBe(choice.value)
        }
    })

    it('falls back to dropping legal comments on a value outside the list', () => {
        const options = toTransformOptions(languageOf('css'), {
            ...DEFAULT_MINIFY_VALUES,
            legalComments: 'linked',
        })
        expect(options.legalComments).toBe('none')
    })
})
