import { describe, expect, it } from 'vitest'
import { nextValues } from '../src/components/PrettierPlayground'
import { DEFAULT_OPTION_VALUES, OPTIONS, type OptionKey } from '../src/lib/prettier/options'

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
