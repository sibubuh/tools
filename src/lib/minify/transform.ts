import type { TransformOptions } from 'esbuild-wasm'
import type { MinifyLanguage } from './languages'
import type { MinifyOptionValues } from './options'

// esbuild's `legalComments` is a union, the catalogue's choices are plain strings, and nothing
// structural connects the two. The tuple is the union's only source; `tests/minifyOptions.test.ts`
// asserts it still matches the catalogue, so a value added to one and not the other fails there
// rather than silently falling back to 'none' in front of a visitor.
const LEGAL_COMMENTS = ['none', 'inline', 'eof'] as const

type LegalComments = (typeof LEGAL_COMMENTS)[number]

function legalCommentsOf(raw: string | boolean): LegalComments {
    return LEGAL_COMMENTS.includes(raw as LegalComments) ? (raw as LegalComments) : 'none'
}

/**
 * The esbuild transform options one language and one set of panel values ask for. Pure, and the
 * whole of the page's option surface: it is split out from `minifySource` so every control can be
 * tested without loading the WebAssembly module.
 *
 * `target` is set only for JavaScript. esbuild reads it on a CSS transform too, where it selects
 * which CSS features are lowered rather than which syntax is emitted — a different meaning under
 * the same label, so the control is not offered there and the option is not sent.
 *
 * @since 0.2.0
 */
export function toTransformOptions(
    language: MinifyLanguage,
    values: MinifyOptionValues,
): TransformOptions {
    const options: TransformOptions = {
        loader: language.loader,
        minifyWhitespace: values.minifyWhitespace === true,
        minifyIdentifiers: values.minifyIdentifiers === true,
        minifySyntax: values.minifySyntax === true,
        legalComments: legalCommentsOf(values.legalComments),
    }
    if (language.id === 'javascript') {
        options.target = String(values.target)
    }
    return options
}
