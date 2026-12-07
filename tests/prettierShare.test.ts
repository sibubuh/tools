import { describe, expect, it } from 'vitest'
import { DEFAULT_LANGUAGE } from '../src/lib/prettier/languages'
import { DEFAULT_OPTION_VALUES } from '../src/lib/prettier/options'
import { decodeShare, encodeShare, type PlaygroundState } from '../src/lib/prettier/share'

function stateFor(source: string): PlaygroundState {
    return { language: 'markdown', values: DEFAULT_OPTION_VALUES, source }
}

describe('encodeShare / decodeShare', () => {
    it('round-trips several languages', () => {
        const states: PlaygroundState[] = [
            { language: 'javascript', values: DEFAULT_OPTION_VALUES, source: 'const wand = 1;\n' },
            {
                language: 'scss',
                values: DEFAULT_OPTION_VALUES,
                source: '.gringotts { color: gold; }\n',
            },
            { language: 'markdown', values: DEFAULT_OPTION_VALUES, source: '# Hogwarts\n' },
        ]
        for (const state of states) {
            expect(decodeShare(encodeShare(state))).toEqual(state)
        }
    })

    it('omits a default-valued option and includes a changed one', () => {
        const encoded = encodeShare({
            language: 'javascript',
            values: { ...DEFAULT_OPTION_VALUES, printWidth: 40 },
            source: 'const wand = 1;\n',
        })
        const params = new URLSearchParams(encoded)
        expect(params.has('semi')).toBe(false)
        expect(params.get('printWidth')).toBe('40')
    })

    it('falls back to the default language for an unknown one', () => {
        const decoded = decodeShare('lang=hufflepuff&code=const+wand+%3D+1%3B')
        expect(decoded?.language).toBe(DEFAULT_LANGUAGE)
    })

    it('falls back on a junk printWidth', () => {
        for (const junk of ['wingardium', '-5', '99999']) {
            const decoded = decodeShare(`code=const+wand+%3D+1%3B&printWidth=${junk}`)
            expect(decoded?.values.printWidth).toBe(DEFAULT_OPTION_VALUES.printWidth)
        }
    })

    it('falls back on a choice value outside its list', () => {
        const decoded = decodeShare('code=const+wand+%3D+1%3B&trailingComma=sectumsempra')
        expect(decoded?.values.trailingComma).toBe(DEFAULT_OPTION_VALUES.trailingComma)
    })

    it('returns null for an empty string or a string with no code', () => {
        expect(decodeShare('')).toBeNull()
        expect(decodeShare('lang=javascript')).toBeNull()
    })

    it('round-trips source with &, #, = and newlines', () => {
        const state = stateFor(
            'const title = "Fred & George\'s #1 Weasleys\' Wizard Wheezes";\nconst sum = 1 + 1;\n',
        )
        expect(decodeShare(encodeShare(state))).toEqual(state)
    })
})
