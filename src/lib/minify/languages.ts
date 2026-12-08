/** @since 0.2.0 */
export type MinifyLanguageId = 'css' | 'javascript'

/**
 * esbuild's own loader name. It is the only field of a catalogue entry the transform reads, so
 * adding a language is an entry here and nothing else.
 *
 * @since 0.2.0
 */
export type LoaderId = 'css' | 'js'

/** @since 0.2.0 */
export type MinifyLanguage = {
    id: MinifyLanguageId
    label: string
    loader: LoaderId
    sample: string
}

// Written long rather than messy: a minifier's "before" has to carry the comments, the generous
// names, and the whitespace that are exactly what it strips, or the first render looks like a
// no-op. The legal comment in the JavaScript sample is there so the Legal comments control has
// something to act on without the visitor typing one.
const CSS_SAMPLE = `/* Gringotts vault door — the outer frame and the lock. */
:root {
    --gringotts-goblin-gold: #ffd700;
    --gringotts-vault-shadow: rgba(0, 0, 0, 0.45);
}

.vault-door {
    border: 1px solid var(--gringotts-goblin-gold);
    background-color: #1a1a1a;
    box-shadow: 0 2px 8px var(--gringotts-vault-shadow);
    padding: 16px 24px 16px 24px;
}

.vault-door:hover {
    opacity: 0.80;
}
`

const JAVASCRIPT_SAMPLE = `/*! The Sorting Hat, as it decides. */

const HOGWARTS_HOUSES = {
    gryffindor: { founder: 'Godric Gryffindor', trait: 'brave' },
    slytherin: { founder: 'Salazar Slytherin', trait: 'ambitious' },
}

// A student the hat has never heard of is refused rather than guessed at.
function sortStudent(studentName, preferredHouse) {
    const chosenHouse = HOGWARTS_HOUSES[preferredHouse]
    if (chosenHouse === undefined) {
        throw new Error('Unknown house: ' + preferredHouse)
    }
    return { name: studentName, house: preferredHouse, founder: chosenHouse.founder }
}

console.log(sortStudent('Hermione Granger', 'gryffindor'))
`

/**
 * The minifier's language catalogue, in the order its picker lists them.
 *
 * @since 0.2.0
 */
export const MINIFY_LANGUAGES: MinifyLanguage[] = [
    { id: 'css', label: 'CSS', loader: 'css', sample: CSS_SAMPLE },
    { id: 'javascript', label: 'JavaScript', loader: 'js', sample: JAVASCRIPT_SAMPLE },
]

/** @since 0.2.0 */
export const DEFAULT_MINIFY_LANGUAGE: MinifyLanguageId = 'css'

/**
 * Looks up a language by id, returning `null` for anything outside the catalogue — a tampered
 * share link or a stale bookmark falls back to the default instead of throwing.
 *
 * @since 0.2.0
 */
export function minifyLanguageById(id: string): MinifyLanguage | null {
    return MINIFY_LANGUAGES.find((language) => language.id === id) ?? null
}

/**
 * The sample source for a language, seeding the page on first load and on Reset.
 * @since 0.2.0
 */
export function minifySampleOf(id: MinifyLanguageId): string {
    return minifyLanguageById(id)?.sample ?? ''
}

/**
 * Whether `source` is one of the catalogue's own samples, verbatim — the page's signal that a
 * visitor has not typed anything of their own yet, so a language switch may replace it.
 *
 * @since 0.2.0
 */
export function isMinifySample(source: string): boolean {
    return MINIFY_LANGUAGES.some((language) => language.sample === source)
}
