import type { LanguageId } from './languages'

/** @since 0.2.0 */
export type OptionGroup = 'global' | 'javascript' | 'markup' | 'experimental'

/** @since 0.2.0 */
export type OptionScope = 'all' | LanguageId[]

/** @since 0.2.0 */
export type OptionKey =
    | 'printWidth'
    | 'tabWidth'
    | 'useTabs'
    | 'endOfLine'
    | 'embeddedLanguageFormatting'
    | 'semi'
    | 'singleQuote'
    | 'quoteProps'
    | 'jsxSingleQuote'
    | 'trailingComma'
    | 'bracketSpacing'
    | 'objectWrap'
    | 'bracketSameLine'
    | 'arrowParens'
    | 'htmlWhitespaceSensitivity'
    | 'vueIndentScriptAndStyle'
    | 'singleAttributePerLine'
    | 'proseWrap'
    | 'experimentalTernaries'
    | 'experimentalOperatorPosition'

/** @since 0.2.0 */
export type PlaygroundOption =
    | {
          key: OptionKey
          kind: 'int'
          label: string
          group: OptionGroup
          appliesTo: OptionScope
          fallback: number
          min: number
          max: number
      }
    | {
          key: OptionKey
          kind: 'bool'
          label: string
          group: OptionGroup
          appliesTo: OptionScope
          fallback: boolean
      }
    | {
          key: OptionKey
          kind: 'choice'
          label: string
          group: OptionGroup
          appliesTo: OptionScope
          fallback: string
          choices: { value: string; label: string }[]
      }

/** @since 0.2.0 */
export type OptionValues = Record<OptionKey, string | number | boolean>

const JS_FAMILY: LanguageId[] = ['javascript', 'flow', 'typescript']

/* JSON's own grammar forbids trailing commas and unquoted keys, so two of these controls are inert
   on the `json` parser while they do move `json5` and `jsonc`. The three stay one scope: a control
   that does nothing on one dialect is cheaper to explain than a third scope to maintain. */
const JS_AND_JSON: LanguageId[] = ['javascript', 'flow', 'typescript', 'json', 'json5', 'jsonc']

const MARKUP_LANGUAGES: LanguageId[] = ['html', 'vue', 'angular']

/**
 * Every documented Prettier option the playground exposes, each `fallback` Prettier's own default.
 * Excluded: `rangeStart`/`rangeEnd` need a text-selection UI this playground has none of, the three
 * pragma options need a file on disk to carry the marker comment, and `parser`/`filepath` come
 * from the language catalogue instead of a user-facing control.
 *
 * @since 0.2.0
 */
export const OPTIONS: PlaygroundOption[] = [
    {
        key: 'printWidth',
        kind: 'int',
        label: 'Print width',
        group: 'global',
        appliesTo: 'all',
        fallback: 80,
        min: 1,
        max: 500,
    },
    {
        key: 'tabWidth',
        kind: 'int',
        label: 'Tab width',
        group: 'global',
        appliesTo: 'all',
        fallback: 2,
        min: 1,
        max: 12,
    },
    {
        key: 'useTabs',
        kind: 'bool',
        label: 'Use tabs',
        group: 'global',
        appliesTo: 'all',
        fallback: false,
    },
    {
        key: 'endOfLine',
        kind: 'choice',
        label: 'End of line',
        group: 'global',
        appliesTo: 'all',
        fallback: 'lf',
        choices: [
            { value: 'lf', label: 'LF' },
            { value: 'crlf', label: 'CRLF' },
            { value: 'cr', label: 'CR' },
            { value: 'auto', label: 'Auto' },
        ],
    },
    {
        key: 'embeddedLanguageFormatting',
        kind: 'choice',
        label: 'Embedded language formatting',
        group: 'global',
        appliesTo: 'all',
        fallback: 'auto',
        choices: [
            { value: 'auto', label: 'Auto' },
            { value: 'off', label: 'Off' },
        ],
    },
    {
        key: 'semi',
        kind: 'bool',
        label: 'Semicolons',
        group: 'javascript',
        appliesTo: JS_FAMILY,
        fallback: true,
    },
    {
        key: 'singleQuote',
        kind: 'bool',
        label: 'Single quote',
        group: 'javascript',
        appliesTo: JS_AND_JSON,
        fallback: false,
    },
    {
        key: 'quoteProps',
        kind: 'choice',
        label: 'Quote props',
        group: 'javascript',
        appliesTo: JS_AND_JSON,
        fallback: 'as-needed',
        choices: [
            { value: 'as-needed', label: 'As needed' },
            { value: 'consistent', label: 'Consistent' },
            { value: 'preserve', label: 'Preserve' },
        ],
    },
    {
        key: 'jsxSingleQuote',
        kind: 'bool',
        label: 'JSX single quote',
        group: 'javascript',
        appliesTo: JS_FAMILY,
        fallback: false,
    },
    {
        key: 'trailingComma',
        kind: 'choice',
        label: 'Trailing comma',
        group: 'javascript',
        appliesTo: JS_AND_JSON,
        fallback: 'all',
        choices: [
            { value: 'all', label: 'All' },
            { value: 'es5', label: 'ES5' },
            { value: 'none', label: 'None' },
        ],
    },
    {
        key: 'bracketSpacing',
        kind: 'bool',
        label: 'Bracket spacing',
        group: 'javascript',
        appliesTo: JS_AND_JSON,
        fallback: true,
    },
    {
        key: 'objectWrap',
        kind: 'choice',
        label: 'Object wrap',
        group: 'javascript',
        appliesTo: JS_AND_JSON,
        fallback: 'preserve',
        choices: [
            { value: 'preserve', label: 'Preserve' },
            { value: 'collapse', label: 'Collapse' },
        ],
    },
    {
        key: 'bracketSameLine',
        kind: 'bool',
        label: 'Bracket same line',
        group: 'javascript',
        appliesTo: [...JS_FAMILY, ...MARKUP_LANGUAGES],
        fallback: false,
    },
    {
        key: 'arrowParens',
        kind: 'choice',
        label: 'Arrow parens',
        group: 'javascript',
        appliesTo: JS_FAMILY,
        fallback: 'always',
        choices: [
            { value: 'always', label: 'Always' },
            { value: 'avoid', label: 'Avoid' },
        ],
    },
    {
        key: 'htmlWhitespaceSensitivity',
        kind: 'choice',
        label: 'HTML whitespace sensitivity',
        group: 'markup',
        appliesTo: MARKUP_LANGUAGES,
        fallback: 'css',
        choices: [
            { value: 'css', label: 'CSS' },
            { value: 'strict', label: 'Strict' },
            { value: 'ignore', label: 'Ignore' },
        ],
    },
    {
        key: 'vueIndentScriptAndStyle',
        kind: 'bool',
        label: 'Indent script and style',
        group: 'markup',
        appliesTo: ['vue'],
        fallback: false,
    },
    {
        key: 'singleAttributePerLine',
        kind: 'bool',
        label: 'Single attribute per line',
        group: 'markup',
        appliesTo: [...JS_FAMILY, ...MARKUP_LANGUAGES],
        fallback: false,
    },
    {
        key: 'proseWrap',
        kind: 'choice',
        label: 'Prose wrap',
        group: 'markup',
        appliesTo: ['markdown', 'mdx', 'yaml'],
        fallback: 'preserve',
        choices: [
            { value: 'always', label: 'Always' },
            { value: 'never', label: 'Never' },
            { value: 'preserve', label: 'Preserve' },
        ],
    },
    {
        key: 'experimentalTernaries',
        kind: 'bool',
        label: 'Experimental ternaries',
        group: 'experimental',
        appliesTo: JS_FAMILY,
        fallback: false,
    },
    {
        key: 'experimentalOperatorPosition',
        kind: 'choice',
        label: 'Experimental operator position',
        group: 'experimental',
        appliesTo: JS_FAMILY,
        fallback: 'end',
        choices: [
            { value: 'start', label: 'Start' },
            { value: 'end', label: 'End' },
        ],
    },
]

/**
 * Every option at Prettier's own default. The cast asserts what `fromEntries` cannot express —
 * that `OPTIONS` carries each key exactly once; the uniqueness test is what holds that true.
 *
 * @since 0.2.0
 */
export const DEFAULT_OPTION_VALUES: OptionValues = Object.freeze(
    Object.fromEntries(OPTIONS.map((option) => [option.key, option.fallback])) as OptionValues,
)

/**
 * The options a language's panel renders. `appliesTo: 'all'` always matches; otherwise the language
 * id must be in the list, so a parser that ignores an option never shows its control.
 *
 * @since 0.2.0
 */
export function optionsFor(languageId: LanguageId): PlaygroundOption[] {
    return OPTIONS.filter(
        (option) => option.appliesTo === 'all' || option.appliesTo.includes(languageId),
    )
}

/**
 * An option's Prettier default written the way the panel shows it: a number as itself, a boolean as
 * on/off, and a choice as its own label rather than its stored value.
 *
 * @since 0.2.0
 */
export function defaultLabel(option: PlaygroundOption): string {
    switch (option.kind) {
        case 'int':
            return String(option.fallback)
        case 'bool':
            return option.fallback ? 'on' : 'off'
        case 'choice':
            return (
                option.choices.find((choice) => choice.value === option.fallback)?.label ??
                option.fallback
            )
    }
}
