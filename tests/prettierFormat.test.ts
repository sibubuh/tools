import { describe, expect, it } from 'vitest'
import { formatSource } from '../src/lib/prettier/format'
import { DEFAULT_OPTION_VALUES } from '../src/lib/prettier/options'
import { LANGUAGES } from '../src/lib/prettier/languages'
import type { LanguageId } from '../src/lib/prettier/languages'

const houses =
    "const houses = {Gryffindor:'Harry Potter',  Slytherin:   \"Draco Malfoy\",Hufflepuff:'Cedric Diggory',Ravenclaw:'Luna Lovegood'};\n"

describe('formatSource', () => {
    it('formats a messy JavaScript object to Prettier output', async () => {
        const result = await formatSource(houses, 'javascript', DEFAULT_OPTION_VALUES)
        expect(result).toEqual({
            ok: true,
            code: 'const houses = {\n  Gryffindor: "Harry Potter",\n  Slytherin: "Draco Malfoy",\n  Hufflepuff: "Cedric Diggory",\n  Ravenclaw: "Luna Lovegood",\n};\n',
        })
    })

    it('honours singleQuote', async () => {
        const result = await formatSource(houses, 'javascript', {
            ...DEFAULT_OPTION_VALUES,
            singleQuote: true,
        })
        expect(result).toEqual({
            ok: true,
            code: "const houses = {\n  Gryffindor: 'Harry Potter',\n  Slytherin: 'Draco Malfoy',\n  Hufflepuff: 'Cedric Diggory',\n  Ravenclaw: 'Luna Lovegood',\n};\n",
        })
    })

    it('honours printWidth, wrapping at 40 but not at 200', async () => {
        const source =
            'sortStudent("Hermione Granger", "Gryffindor", "vine and dragon heartstring");\n'

        const wrapped = await formatSource(source, 'javascript', {
            ...DEFAULT_OPTION_VALUES,
            printWidth: 40,
        })
        expect(wrapped).toEqual({
            ok: true,
            code: 'sortStudent(\n  "Hermione Granger",\n  "Gryffindor",\n  "vine and dragon heartstring",\n);\n',
        })

        const unwrapped = await formatSource(source, 'javascript', {
            ...DEFAULT_OPTION_VALUES,
            printWidth: 200,
        })
        expect(unwrapped).toEqual({ ok: true, code: source })
    })

    it('formats SCSS through the postcss plugin', async () => {
        const result = await formatSource(
            '.gringotts{   color:gold;  border:1px   solid   bronze; }\n',
            'scss',
            DEFAULT_OPTION_VALUES,
        )
        expect(result).toEqual({
            ok: true,
            code: '.gringotts {\n  color: gold;\n  border: 1px solid bronze;\n}\n',
        })
    })

    it('formats Markdown through the markdown plugin', async () => {
        const result = await formatSource(
            '#   Gringotts\n\nThe    goblins   guard the vaults.\n',
            'markdown',
            DEFAULT_OPTION_VALUES,
        )
        expect(result).toEqual({
            ok: true,
            code: '# Gringotts\n\nThe goblins guard the vaults.\n',
        })
    })

    it('names the line and column of an unparseable TypeScript snippet', async () => {
        const result = await formatSource(
            "const wand: = 'phoenix feather';\n",
            'typescript',
            DEFAULT_OPTION_VALUES,
        )
        expect(result).toEqual({
            ok: false,
            message: 'Line 1, column 13: Type expected.',
        })
    })

    it('reports an unknown language id instead of throwing', async () => {
        const result = await formatSource('', 'hufflepuff' as LanguageId, DEFAULT_OPTION_VALUES)
        expect(result).toEqual({ ok: false, message: 'Unknown language "hufflepuff".' })
    })

    it('formats every catalogue sample under its own parser', async () => {
        for (const language of LANGUAGES) {
            const result = await formatSource(language.sample, language.id, DEFAULT_OPTION_VALUES)
            expect(result.ok, `${language.id}: ${result.ok ? '' : result.message}`).toBe(true)
        }
    })
})
