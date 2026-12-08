import { describe, expect, it } from 'vitest'
import { LANGUAGES, languageById } from '../src/lib/prettier/languages'
import {
    DEFAULT_OPTION_VALUES,
    OPTIONS,
    defaultLabel,
    optionsFor,
} from '../src/lib/prettier/options'
import type { OptionKey, PlaygroundOption } from '../src/lib/prettier/options'

/** Looks an option up by key without a non-null assertion; throws if the catalogue ever drops it. */
function optionByKey(key: OptionKey): PlaygroundOption {
    const option = OPTIONS.find((candidate) => candidate.key === key)
    if (!option) throw new Error(`no such option: ${key}`)
    return option
}

/**
 * Prettier's own view of its options and parsers, which the catalogue is checked against. This
 * reads the full package rather than the browser build the app uses: only the full build's types
 * admit the plugin list, and without it `getSupportInfo` reports the core options alone.
 */
async function supportInfo() {
    const [full, ...modules] = await Promise.all([
        import('prettier'),
        import('prettier/plugins/babel'),
        import('prettier/plugins/estree'),
        import('prettier/plugins/typescript'),
        import('prettier/plugins/flow'),
        import('prettier/plugins/postcss'),
        import('prettier/plugins/html'),
        import('prettier/plugins/markdown'),
        import('prettier/plugins/yaml'),
        import('prettier/plugins/graphql'),
    ])
    const plugins = modules.map((loaded) => loaded.default ?? loaded)
    return full.getSupportInfo({ plugins })
}

describe('languages', () => {
    it('has unique ids', () => {
        const ids = LANGUAGES.map((language) => language.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    it('resolves a known language and nulls an unknown one', () => {
        expect(languageById('hufflepuff')).toBeNull()
        expect(languageById('typescript')?.parser).toBe('typescript')
    })

    it('names only parsers Prettier actually ships', async () => {
        const info = await supportInfo()
        const known = new Set(info.languages.flatMap((language) => language.parsers ?? []))
        for (const language of LANGUAGES) {
            expect(known.has(language.parser)).toBe(true)
        }
    })

    it('gives every language a non-empty sample', () => {
        for (const language of LANGUAGES) {
            expect(language.sample.trim()).not.toBe('')
        }
    })

    it('never repeats a sample string across two languages', () => {
        const samples = LANGUAGES.map((language) => language.sample)
        expect(new Set(samples).size).toBe(samples.length)
    })
})

describe('options', () => {
    it('has unique keys, each present in DEFAULT_OPTION_VALUES', () => {
        const keys = OPTIONS.map((option) => option.key)
        expect(new Set(keys).size).toBe(keys.length)
        for (const key of keys) {
            expect(Object.hasOwn(DEFAULT_OPTION_VALUES, key)).toBe(true)
        }
    })

    it("carries Prettier's own default for every option", async () => {
        const info = await supportInfo()
        const defaults = new Map(info.options.map((option) => [option.name, option.default]))
        for (const option of OPTIONS) {
            expect(defaults.has(option.key)).toBe(true)
            expect(option.fallback).toBe(defaults.get(option.key))
        }
    })

    it('hides what a CSS parser ignores', () => {
        const keys = optionsFor('css').map((option) => option.key)
        expect(keys).not.toContain('semi')
        expect(keys).toContain('printWidth')
    })

    it('hides what a Markdown parser ignores', () => {
        const keys = optionsFor('markdown').map((option) => option.key)
        expect(keys).toContain('proseWrap')
        expect(keys).not.toContain('arrowParens')
    })

    it('includes the Vue-only indent option for vue alone', () => {
        expect(optionsFor('vue').map((option) => option.key)).toContain('vueIndentScriptAndStyle')
        expect(optionsFor('html').map((option) => option.key)).not.toContain(
            'vueIndentScriptAndStyle',
        )
    })

    it("writes an option's default the way the panel shows it", () => {
        expect(defaultLabel(optionByKey('printWidth'))).toBe('80')
        expect(defaultLabel(optionByKey('useTabs'))).toBe('off')
        expect(defaultLabel(optionByKey('semi'))).toBe('on')
        // Proves a choice renders its label, not its raw stored value (`lf`).
        expect(defaultLabel(optionByKey('endOfLine'))).toBe('LF')
    })

    it("has every choice option's fallback among its own choices", () => {
        for (const option of OPTIONS) {
            if (option.kind !== 'choice') continue
            expect(option.choices.map((choice) => choice.value)).toContain(option.fallback)
        }
    })
})
