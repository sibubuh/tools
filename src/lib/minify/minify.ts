import type { MinifyLanguageId } from './languages'
import { minifyLanguageById } from './languages'
import type { MinifyOptionValues } from './options'
import { toTransformOptions } from './transform'

// `typeof import(...)` is a type query, erased at compile time, so naming the module here costs
// nothing at runtime; the real module arrives through the dynamic import below.
type EsbuildModule = typeof import('esbuild-wasm')

/** @since 0.2.0 */
export type MinifyOutcome = { ok: true; code: string } | { ok: false; message: string }

// `initialize` may be called once per page and throws on a second call, so what is cached is the
// promise rather than a flag: two runs starting inside the same debounce window both await this
// one call instead of racing into a second.
let starting: Promise<EsbuildModule> | null = null

async function loadEsbuild(): Promise<EsbuildModule> {
    if (!starting) {
        starting = (async () => {
            const [esbuild, { default: wasmURL }] = await Promise.all([
                import('esbuild-wasm'),
                import('esbuild-wasm/esbuild.wasm?url'),
            ])
            await esbuild.initialize({ wasmURL })
            return esbuild
        })()
    }
    return starting
}

type EsbuildFailure = Error & { errors?: { text: string; location: EsbuildLocation | null }[] }
type EsbuildLocation = { line: number; column: number }

// esbuild rejects with a plain `Error` carrying an extra `errors` array, not a documented
// subclass, so reading it is a narrowing assertion on an undocumented but stable shape. Its
// `message` is a multi-line summary that repeats `<stdin>:1:11:` and the word ERROR; the first
// entry of `errors` carries the same facts in fields, which reads better in one line.
function describeError(error: unknown): string {
    if (!(error instanceof Error)) return String(error)
    const first = (error as EsbuildFailure).errors?.[0]
    if (!first) return error.message
    if (!first.location) return first.text
    // The column esbuild reports is a 0-based byte offset into the line; it is shown as given,
    // the same as the formatter's, rather than converted into something an editor would agree
    // with only for plain ASCII.
    return `Line ${first.location.line}, column ${first.location.column}: ${first.text}`
}

/**
 * Minifies `source` as `languageId` with the panel's values. Never throws: a syntax error or an
 * unknown language id both come back as `{ ok: false, message }`.
 *
 * Browser only. The module is reached through a dynamic `import()` behind `import.meta.env.SSR`
 * so the WebAssembly binary stays out of the server build, which inlines every dependency it can
 * see.
 *
 * @since 0.2.0
 */
export async function minifySource(
    source: string,
    languageId: MinifyLanguageId,
    values: MinifyOptionValues,
): Promise<MinifyOutcome> {
    const language = minifyLanguageById(languageId)
    if (!language) {
        return { ok: false, message: `Unknown language "${languageId}".` }
    }

    try {
        const esbuild = await loadEsbuild()
        const result = await esbuild.transform(source, toTransformOptions(language, values))
        return { ok: true, code: result.code }
    } catch (error) {
        return { ok: false, message: describeError(error) }
    }
}
