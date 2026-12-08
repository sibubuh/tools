import { describe, expect, it } from 'vitest'
import { nextValues, sourceForLanguage } from '../src/components/PrettierPlayground'
import { DEFAULT_OPTION_VALUES, OPTIONS, type OptionKey } from '../src/lib/prettier/options'
import { sampleOf } from '../src/lib/prettier/languages'

function optionOf(key: OptionKey) {
    const option = OPTIONS.find((candidate) => candidate.key === key)
    if (!option) throw new Error(`missing option ${key}`)
    return option
}

describe('nextValues', () => {
    it('coerces a parseable int to a number', () => {
        const option = optionOf('printWidth')
        const next = nextValues(DEFAULT_OPTION_VALUES, option, '100')
        expect(next.printWidth).toBe(100)
    })

    it('keeps the previous value when an int does not parse', () => {
        const option = optionOf('printWidth')
        const next = nextValues(DEFAULT_OPTION_VALUES, option, 'wingardium')
        expect(next.printWidth).toBe(DEFAULT_OPTION_VALUES.printWidth)
    })

    it('keeps the previous value when an int is out of range, never clamping', () => {
        const option = optionOf('printWidth')
        const next = nextValues(DEFAULT_OPTION_VALUES, option, '99999')
        expect(next.printWidth).toBe(DEFAULT_OPTION_VALUES.printWidth)
    })

    it('toggles a bool from the "true"/"false" strings a checkbox sends', () => {
        const option = optionOf('semi')
        const toFalse = nextValues(DEFAULT_OPTION_VALUES, option, 'false')
        expect(toFalse.semi).toBe(false)
        const toTrue = nextValues(toFalse, option, 'true')
        expect(toTrue.semi).toBe(true)
    })

    it('rejects a choice value outside its own list', () => {
        const option = optionOf('endOfLine')
        const next = nextValues(DEFAULT_OPTION_VALUES, option, 'hippogriff')
        expect(next.endOfLine).toBe(DEFAULT_OPTION_VALUES.endOfLine)
    })
})

describe('sourceForLanguage', () => {
    it("swaps in the next language's sample when the pane still holds a catalogue sample", () => {
        const previous = sampleOf('javascript')
        expect(sourceForLanguage(previous, 'yaml')).toBe(sampleOf('yaml'))
    })

    it('swaps in the sample when the pane is blank', () => {
        expect(sourceForLanguage('   ', 'css')).toBe(sampleOf('css'))
    })

    it("leaves a visitor's own text untouched", () => {
        const typed = 'const message = "Mischief managed"'
        expect(sourceForLanguage(typed, 'yaml')).toBe(typed)
    })
})
