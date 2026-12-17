import { z } from 'zod'
import { formatSource } from '../lib/prettier/format'
import type { LanguageId } from '../lib/prettier/languages'
import { LANGUAGES } from '../lib/prettier/languages'
import type { OptionValues } from '../lib/prettier/options'
import { DEFAULT_OPTION_VALUES, optionsFor } from '../lib/prettier/options'
import type { ToolEntry } from './stdio'

const LANGUAGE_IDS = LANGUAGES.map((language) => language.id) as [LanguageId, ...LanguageId[]]

const formatCodeInput = z.object({
    source: z.string().min(1),
    language: z.enum(LANGUAGE_IDS),
    options: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
})

// The caller's options are filtered through the ones the language actually honours, the same bag
// the playground builds: an option Prettier would ignore for this language is dropped rather than
// passed on, and an unknown key never reaches the formatter at all.
function valuesFor(language: LanguageId, given: Record<string, unknown> | undefined): OptionValues {
    const values: OptionValues = { ...DEFAULT_OPTION_VALUES }
    if (!given) return values
    for (const option of optionsFor(language)) {
        const value = given[option.key]
        if (value !== undefined) values[option.key] = value as OptionValues[typeof option.key]
    }
    return values
}

async function formatCode(args: z.infer<typeof formatCodeInput>): Promise<string> {
    const outcome = await formatSource(
        args.source,
        args.language,
        valuesFor(args.language, args.options),
    )
    if (!outcome.ok) throw new Error(outcome.message)
    return outcome.code
}

/**
 * The tools this server reports to `tools/list` and dispatches from `tools/call`.
 *
 * @since 0.2.0
 */
export const TOOLS: ToolEntry[] = [
    {
        name: 'format_code',
        description:
            'Formats source code with Prettier, in any language the /prettier playground supports, applying only the options that language honours.',
        input: formatCodeInput,
        run: formatCode,
    },
]
