import type { MinifyLanguageId } from './languages'

/** @since 0.2.0 */
export type MinifyOptionGroup = 'minify' | 'output'

/** @since 0.2.0 */
export type MinifyOptionScope = 'all' | MinifyLanguageId[]

/** @since 0.2.0 */
export type MinifyOptionKey =
    | 'minifyWhitespace'
    | 'minifyIdentifiers'
    | 'minifySyntax'
    | 'target'
    | 'legalComments'

/** @since 0.2.0 */
export type MinifyOption =
    | {
          key: MinifyOptionKey
          kind: 'bool'
          label: string
          group: MinifyOptionGroup
          appliesTo: MinifyOptionScope
          fallback: boolean
      }
    | {
          key: MinifyOptionKey
          kind: 'choice'
          label: string
          group: MinifyOptionGroup
          appliesTo: MinifyOptionScope
          fallback: string
          choices: { value: string; label: string }[]
      }

/** @since 0.2.0 */
export type MinifyOptionValues = Record<MinifyOptionKey, string | boolean>

const JAVASCRIPT_ONLY: MinifyLanguageId[] = ['javascript']

/**
 * The controls the minifier exposes, each `fallback` the value esbuild's own `minify: true` sets.
 * Excluded: `legalComments: 'external'` and `'linked'` need the build API's separate output file,
 * `sourcemap` needs a second pane this page has none of, and `loader` comes from the language
 * catalogue rather than a user-facing control.
 *
 * @since 0.2.0
 */
export const MINIFY_OPTIONS: MinifyOption[] = [
    {
        key: 'minifyWhitespace',
        kind: 'bool',
        label: 'Whitespace',
        group: 'minify',
        appliesTo: 'all',
        fallback: true,
    },
    {
        // esbuild accepts this on a CSS transform and then does nothing with it: CSS has no
        // identifiers it may safely rename. A control that cannot move the output is not shown.
        key: 'minifyIdentifiers',
        kind: 'bool',
        label: 'Identifiers',
        group: 'minify',
        appliesTo: JAVASCRIPT_ONLY,
        fallback: true,
    },
    {
        key: 'minifySyntax',
        kind: 'bool',
        label: 'Syntax',
        group: 'minify',
        appliesTo: 'all',
        fallback: true,
    },
    {
        key: 'target',
        kind: 'choice',
        label: 'Target',
        group: 'output',
        appliesTo: JAVASCRIPT_ONLY,
        fallback: 'esnext',
        choices: [
            { value: 'esnext', label: 'esnext' },
            { value: 'es2020', label: 'es2020' },
            { value: 'es2017', label: 'es2017' },
            { value: 'es2015', label: 'es2015' },
        ],
    },
    {
        key: 'legalComments',
        kind: 'choice',
        label: 'Legal comments',
        group: 'output',
        appliesTo: 'all',
        fallback: 'none',
        choices: [
            { value: 'none', label: 'Drop' },
            { value: 'inline', label: 'Keep in place' },
            { value: 'eof', label: 'Move to the end' },
        ],
    },
]

/**
 * Every option at the value esbuild's own `minify: true` would set, the state the page opens in
 * and the one Reset returns to.
 *
 * @since 0.2.0
 */
export const DEFAULT_MINIFY_VALUES: MinifyOptionValues = Object.freeze(
    Object.fromEntries(
        MINIFY_OPTIONS.map((option) => [option.key, option.fallback]),
    ) as MinifyOptionValues,
)

/**
 * The options a language's panel renders. `appliesTo: 'all'` always matches; otherwise the
 * language id must be in the list, so a loader that ignores an option never shows its control.
 *
 * @since 0.2.0
 */
export function minifyOptionsFor(languageId: MinifyLanguageId): MinifyOption[] {
    return MINIFY_OPTIONS.filter(
        (option) => option.appliesTo === 'all' || option.appliesTo.includes(languageId),
    )
}

/**
 * An option's default written the way the panel shows it: a boolean as on/off, and a choice as
 * its own label rather than its stored value.
 *
 * @since 0.2.0
 */
export function minifyDefaultLabel(option: MinifyOption): string {
    switch (option.kind) {
        case 'bool':
            return option.fallback ? 'on' : 'off'
        case 'choice':
            return (
                option.choices.find((choice) => choice.value === option.fallback)?.label ??
                option.fallback
            )
    }
}
