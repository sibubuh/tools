import type { MinifyLanguageId } from './languages'
import { DEFAULT_MINIFY_LANGUAGE, minifyLanguageById } from './languages'
import type { MinifyOption, MinifyOptionValues } from './options'
import { DEFAULT_MINIFY_VALUES, MINIFY_OPTIONS } from './options'

/** @since 0.2.0 */
export type MinifyState = {
    language: MinifyLanguageId
    values: MinifyOptionValues
    source: string
}

/**
 * Encodes a minifier state as a query string for `location.hash`. Only the options that differ
 * from `DEFAULT_MINIFY_VALUES` are written, so a link for the default settings stays short.
 *
 * @since 0.2.0
 */
export function encodeMinifyShare(state: MinifyState): string {
    const params = new URLSearchParams()
    params.set('lang', state.language)
    params.set('code', state.source)
    for (const option of MINIFY_OPTIONS) {
        const value = state.values[option.key]
        if (value !== DEFAULT_MINIFY_VALUES[option.key]) {
            params.set(option.key, String(value))
        }
    }
    return params.toString()
}

// A value outside its own option's kind is dropped for the default rather than coerced: a
// tampered or stale link should fall back cleanly, not minify with a setting nobody chose.
function parseOptionValue(option: MinifyOption, raw: string): string | boolean | null {
    switch (option.kind) {
        case 'bool':
            return raw === 'true' ? true : raw === 'false' ? false : null
        case 'choice':
            return option.choices.some((choice) => choice.value === raw) ? raw : null
    }
}

/**
 * Decodes a `location.hash` body (the leading `#` already stripped by the caller) back into a
 * minifier state. Every field is validated against the catalogues rather than trusted. Returns
 * `null` only when there is no `code` field at all, which is how the caller tells "no share link"
 * from "a link with an empty snippet".
 *
 * @since 0.2.0
 */
export function decodeMinifyShare(encoded: string): MinifyState | null {
    const params = new URLSearchParams(encoded)
    const code = params.get('code')
    if (code === null) return null

    const language = minifyLanguageById(params.get('lang') ?? '')?.id ?? DEFAULT_MINIFY_LANGUAGE

    const values: MinifyOptionValues = { ...DEFAULT_MINIFY_VALUES }
    for (const option of MINIFY_OPTIONS) {
        const raw = params.get(option.key)
        if (raw === null) continue
        const parsed = parseOptionValue(option, raw)
        if (parsed !== null) values[option.key] = parsed
    }

    return { language, values, source: code }
}
