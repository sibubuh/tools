/**
 * The plugin modules Prettier's standalone build loads to format a language. Each id names a file
 * under `prettier/plugins/`, never a bare parser name — `json`, `json5`, and `jsonc` are parsers
 * the `babel` plugin itself exposes, and `vue` and `angular` are parsers the `html` plugin
 * exposes, so neither has a plugin file of its own.
 *
 * @since 0.2.0
 */
export type PluginId =
    | 'babel'
    | 'estree'
    | 'typescript'
    | 'flow'
    | 'postcss'
    | 'html'
    | 'markdown'
    | 'yaml'
    | 'graphql'

/** @since 0.2.0 */
export type LanguageId =
    | 'javascript'
    | 'flow'
    | 'typescript'
    | 'json'
    | 'json5'
    | 'jsonc'
    | 'css'
    | 'scss'
    | 'less'
    | 'html'
    | 'vue'
    | 'angular'
    | 'markdown'
    | 'mdx'
    | 'yaml'
    | 'graphql'

/** @since 0.2.0 */
export type PlaygroundLanguage = {
    id: LanguageId
    label: string
    parser: string
    plugins: PluginId[]
}

/**
 * The playground's language catalogue, in the order its picker lists them.
 *
 * @since 0.2.0
 */
export const LANGUAGES: PlaygroundLanguage[] = [
    { id: 'javascript', label: 'JavaScript / JSX', parser: 'babel', plugins: ['babel', 'estree'] },
    { id: 'flow', label: 'Flow', parser: 'flow', plugins: ['flow', 'estree'] },
    {
        id: 'typescript',
        label: 'TypeScript / TSX',
        parser: 'typescript',
        plugins: ['typescript', 'estree'],
    },
    { id: 'json', label: 'JSON', parser: 'json', plugins: ['babel', 'estree'] },
    { id: 'json5', label: 'JSON5', parser: 'json5', plugins: ['babel', 'estree'] },
    { id: 'jsonc', label: 'JSONC', parser: 'jsonc', plugins: ['babel', 'estree'] },
    { id: 'css', label: 'CSS', parser: 'css', plugins: ['postcss'] },
    { id: 'scss', label: 'SCSS', parser: 'scss', plugins: ['postcss'] },
    { id: 'less', label: 'Less', parser: 'less', plugins: ['postcss'] },
    { id: 'html', label: 'HTML', parser: 'html', plugins: ['html'] },
    { id: 'vue', label: 'Vue', parser: 'vue', plugins: ['html'] },
    { id: 'angular', label: 'Angular', parser: 'angular', plugins: ['html'] },
    { id: 'markdown', label: 'Markdown', parser: 'markdown', plugins: ['markdown'] },
    { id: 'mdx', label: 'MDX', parser: 'mdx', plugins: ['markdown'] },
    { id: 'yaml', label: 'YAML', parser: 'yaml', plugins: ['yaml'] },
    { id: 'graphql', label: 'GraphQL', parser: 'graphql', plugins: ['graphql'] },
]

/** @since 0.2.0 */
export const DEFAULT_LANGUAGE: LanguageId = 'javascript'

/**
 * Looks up a language by id, returning `null` for anything outside `LANGUAGES` — a tampered share
 * link or a stale bookmark falls back to the default instead of throwing.
 *
 * @since 0.2.0
 */
export function languageById(id: string): PlaygroundLanguage | null {
    return LANGUAGES.find((language) => language.id === id) ?? null
}
