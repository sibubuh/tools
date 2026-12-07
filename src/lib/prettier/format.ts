import type { LanguageId, PluginId } from './languages'
import { languageById } from './languages'
import type { OptionValues } from './options'
import { optionsFor } from './options'

// `typeof import(...)` is a type query, erased at compile time, so naming the module here costs
// nothing at runtime; it is how the options bag below is typed without importing from `prettier`.
type StandaloneModule = typeof import('prettier/standalone')
type FormatOptions = NonNullable<Parameters<StandaloneModule['format']>[1]>

/** @since 0.2.0 */
export type FormatOutcome = { ok: true; code: string } | { ok: false; message: string }

let standaloneModule: StandaloneModule | null = null

async function loadStandalone(): Promise<StandaloneModule> {
    if (!standaloneModule) {
        // The entry is `prettier/standalone`, never bare `prettier`: the bare package's main entry
        // pulls in Node built-ins (`fs`, `path`) that do not exist in the browser build.
        standaloneModule = await import('prettier/standalone')
    }
    return standaloneModule
}

// Vite code-splits a dynamic `import()` only when its specifier is a string literal, so each
// plugin gets its own literal call rather than a computed `import(`prettier/plugins/${id}`)`.
const pluginLoaders: Record<PluginId, () => Promise<unknown>> = {
    babel: () => import('prettier/plugins/babel'),
    estree: () => import('prettier/plugins/estree'),
    typescript: () => import('prettier/plugins/typescript'),
    flow: () => import('prettier/plugins/flow'),
    postcss: () => import('prettier/plugins/postcss'),
    html: () => import('prettier/plugins/html'),
    markdown: () => import('prettier/plugins/markdown'),
    yaml: () => import('prettier/plugins/yaml'),
    graphql: () => import('prettier/plugins/graphql'),
}

const pluginCache = new Map<PluginId, unknown>()

async function loadPlugin(id: PluginId): Promise<unknown> {
    const cached = pluginCache.get(id)
    if (cached) return cached
    const loaded = await pluginLoaders[id]()
    // Prettier's plugin modules export the plugin object as `default` under ESM; the module
    // namespace object itself is not a plugin, so an unwrapped import silently formats nothing.
    const plugin = (loaded as { default?: unknown }).default ?? loaded
    pluginCache.set(id, plugin)
    return plugin
}

type PrettierParseError = Error & { loc?: { start?: { line?: number; column?: number } } }

// Every built-in parser throws a plain `Error` carrying an extra `loc`, not a documented subclass,
// so reading it is a narrowing assertion on an undocumented but stable shape, not a silenced type.
function describeError(error: unknown): string {
    if (!(error instanceof Error)) return String(error)
    const { line, column } = (error as PrettierParseError).loc?.start ?? {}
    if (typeof line !== 'number' || typeof column !== 'number') return error.message
    const firstLine = error.message.split('\n')[0] ?? error.message
    const reason = firstLine.replace(/\s*\(\d+:\d+\)\s*$/, '')
    return `Line ${line}, column ${column}: ${reason}`
}

/**
 * Formats `source` as `languageId`, applying only the options that language honours. Never throws:
 * a parse error or an unknown language id both come back as `{ ok: false, message }`.
 *
 * @since 0.2.0
 */
export async function formatSource(
    source: string,
    languageId: LanguageId,
    values: OptionValues,
): Promise<FormatOutcome> {
    const language = languageById(languageId)
    if (!language) {
        return { ok: false, message: `Unknown language "${languageId}".` }
    }

    try {
        const [standalone, plugins] = await Promise.all([
            loadStandalone(),
            Promise.all(language.plugins.map(loadPlugin)),
        ])

        const options: Record<string, string | number | boolean> = {}
        for (const option of optionsFor(language.id)) {
            options[option.key] = values[option.key]
        }

        // The cast asserts what building the bag from `optionsFor` cannot express structurally —
        // that every key optionsFor names, and its value's kind, already matches Prettier's Options.
        const code = await standalone.format(source, {
            ...options,
            parser: language.parser,
            plugins,
        } as FormatOptions)
        return { ok: true, code }
    } catch (error) {
        return { ok: false, message: describeError(error) }
    }
}
