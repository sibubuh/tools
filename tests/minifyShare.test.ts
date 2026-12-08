import { describe, expect, it } from 'vitest'
import { DEFAULT_MINIFY_VALUES } from '../src/lib/minify/options'
import { decodeMinifyShare, encodeMinifyShare } from '../src/lib/minify/share'

const CSS = '.vault-door{border:1px solid gold}'

describe('encodeMinifyShare', () => {
    it('writes the language and the source', () => {
        const encoded = encodeMinifyShare({
            language: 'css',
            values: DEFAULT_MINIFY_VALUES,
            source: CSS,
        })
        const params = new URLSearchParams(encoded)
        expect(params.get('lang')).toBe('css')
        expect(params.get('code')).toBe(CSS)
    })

    it('omits an option still at its default', () => {
        const encoded = encodeMinifyShare({
            language: 'javascript',
            values: { ...DEFAULT_MINIFY_VALUES, target: 'es2015' },
            source: 'const house = 1',
        })
        const params = new URLSearchParams(encoded)
        expect(params.get('target')).toBe('es2015')
        expect(params.get('minifyWhitespace')).toBeNull()
        expect(params.get('legalComments')).toBeNull()
    })
})

describe('decodeMinifyShare', () => {
    it('returns null without a code field', () => {
        expect(decodeMinifyShare('')).toBeNull()
        expect(decodeMinifyShare('lang=css')).toBeNull()
    })

    it('round-trips both languages with changed options', () => {
        for (const language of ['css', 'javascript'] as const) {
            const state = {
                language,
                values: {
                    ...DEFAULT_MINIFY_VALUES,
                    minifyWhitespace: false,
                    legalComments: 'eof',
                },
                source: 'const founder = "Salazar Slytherin"',
            }
            expect(decodeMinifyShare(encodeMinifyShare(state))).toEqual(state)
        }
    })

    it('reads an empty snippet as an empty snippet, not as no link', () => {
        const decoded = decodeMinifyShare('lang=css&code=')
        expect(decoded?.source).toBe('')
    })

    it('falls back to the default language for one outside the catalogue', () => {
        expect(decodeMinifyShare('lang=scss&code=a')?.language).toBe('css')
    })

    it('ignores a boolean that is neither true nor false', () => {
        const decoded = decodeMinifyShare('lang=css&code=a&minifyWhitespace=maybe')
        expect(decoded?.values.minifyWhitespace).toBe(true)
    })

    it('ignores a choice outside its own list', () => {
        const decoded = decodeMinifyShare(
            'lang=javascript&code=a&target=es2099&legalComments=linked',
        )
        expect(decoded?.values.target).toBe('esnext')
        expect(decoded?.values.legalComments).toBe('none')
    })
})
