import type { LanguageId } from './languages'
import { DEFAULT_LANGUAGE, languageById } from './languages'
import type { OptionValues, PlaygroundOption } from './options'
import { DEFAULT_OPTION_VALUES, OPTIONS } from './options'

/** @since 0.2.0 */
export type PlaygroundState = {
    language: LanguageId
    values: OptionValues
    source: string
}

/**
 * Roughly the length past which a URL risks truncation in some browsers, chat clients, or
 * shorteners; crossing it never blocks the link, it only lets the UI warn before copying one.
 *
 * @since 0.2.0
 */
export const SHARE_LENGTH_WARNING = 8000

/**
 * Whether an encoded share string is long enough that some clients may truncate it.
 *
 * shortcut: a share link over roughly 8000 characters is still produced but may be truncated by
 * some clients, upgrade to a compressed payload if that is reported
 *
 * @since 0.2.0
 */
export function isShareLinkLong(encoded: string): boolean {
    return encoded.length > SHARE_LENGTH_WARNING
}

/**
 * Encodes a playground state as a query string for `location.hash`. Only the options that differ
 * from `DEFAULT_OPTION_VALUES` are written, so a link for the default settings stays short.
 *
 * @since 0.2.0
 */
export function encodeShare(state: PlaygroundState): string {
    const params = new URLSearchParams()
    params.set('lang', state.language)
    params.set('code', state.source)
    for (const option of OPTIONS) {
        const value = state.values[option.key]
        if (value !== DEFAULT_OPTION_VALUES[option.key]) {
            params.set(option.key, String(value))
        }
    }
    return params.toString()
}

// A value out of range for its own option's kind is dropped for the default rather than clamped:
// a tampered or stale link should fall back cleanly, not land on a boundary nobody chose.
function parseOptionValue(option: PlaygroundOption, raw: string): string | number | boolean | null {
    switch (option.kind) {
        case 'int': {
            if (!/^-?\d+$/.test(raw)) return null
            const value = Number(raw)
            return value >= option.min && value <= option.max ? value : null
        }
        case 'bool':
            return raw === 'true' ? true : raw === 'false' ? false : null
        case 'choice':
            return option.choices.some((choice) => choice.value === raw) ? raw : null
    }
}

/**
 * Decodes a `location.hash` body (the leading `#` already stripped by the caller) back into a
 * playground state. Every field is validated against the catalogues rather than trusted: an
 * unknown language or option key, or a value outside its kind's range or choices, falls back to
 * the default instead of corrupting the state. Returns `null` only when there is no `code` field
 * at all, which is how the caller tells "no share link" from "a link with an empty snippet".
 *
 * @since 0.2.0
 */
export function decodeShare(encoded: string): PlaygroundState | null {
    const params = new URLSearchParams(encoded)
    const code = params.get('code')
    if (code === null) return null

    const language = languageById(params.get('lang') ?? '')?.id ?? DEFAULT_LANGUAGE

    const values: OptionValues = { ...DEFAULT_OPTION_VALUES }
    for (const option of OPTIONS) {
        const raw = params.get(option.key)
        if (raw === null) continue
        const parsed = parseOptionValue(option, raw)
        if (parsed !== null) values[option.key] = parsed
    }

    return { language, values, source: code }
}
