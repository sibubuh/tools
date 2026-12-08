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
    sample: string
}

// Deliberately unformatted (no spaces, mixed quotes) so the first render visibly does something.
const JAVASCRIPT_SAMPLE = `const houses={'gryffindor':{founder:"Godric Gryffindor",traits:['brave','daring']},'slytherin':{founder:'Salazar Slytherin',traits:["ambitious","cunning"]}}
function sortStudent(name,house){if(!houses[house]){throw new Error('Unknown house: '+house)}
return {name:name,house:house,founder:houses[house].founder}}
`

/**
 * The playground's language catalogue, in the order its picker lists them.
 *
 * @since 0.2.0
 */
export const LANGUAGES: PlaygroundLanguage[] = [
    {
        id: 'javascript',
        label: 'JavaScript / JSX',
        parser: 'babel',
        plugins: ['babel', 'estree'],
        sample: JAVASCRIPT_SAMPLE,
    },
    {
        id: 'flow',
        label: 'Flow',
        parser: 'flow',
        plugins: ['flow', 'estree'],
        sample: `function decode(symbol:string,repetitions:number):string{
if(!symbol){throw new Error('Robert Langdon needs a symbol')}
return symbol.repeat(repetitions)}
`,
    },
    {
        id: 'typescript',
        label: 'TypeScript / TSX',
        parser: 'typescript',
        plugins: ['typescript', 'estree'],
        sample: `interface Symbologist{name:string,institution:string}
function introduce(person:Symbologist):string{
return person.name+' teaches at '+person.institution}
const langdon:Symbologist={name:'Robert Langdon',institution:'Harvard'}
`,
    },
    {
        id: 'json',
        label: 'JSON',
        parser: 'json',
        plugins: ['babel', 'estree'],
        sample: `{"house":"Gryffindor","founder":"Godric Gryffindor","traits":["brave","daring","chivalrous"]}`,
    },
    {
        id: 'json5',
        label: 'JSON5',
        parser: 'json5',
        plugins: ['babel', 'estree'],
        sample: `{house:'Ravenclaw',founder:'Rowena Ravenclaw',traits:['wise','witty',],}`,
    },
    {
        id: 'jsonc',
        label: 'JSONC',
        parser: 'jsonc',
        plugins: ['babel', 'estree'],
        sample: `{
// The four houses of Hogwarts
"houses":["Gryffindor","Hufflepuff","Ravenclaw","Slytherin"]
}`,
    },
    {
        id: 'css',
        label: 'CSS',
        parser: 'css',
        plugins: ['postcss'],
        sample: `.vault{background:gold;border:1px solid bronze;}
.griphook{color:   green;font-weight:bold}
`,
    },
    {
        id: 'scss',
        label: 'SCSS',
        parser: 'scss',
        plugins: ['postcss'],
        sample: `$goblin-gold: #ffd700;
.vault{
border:1px solid $goblin-gold;
.door{width:100px;&:hover{opacity:.8}}
}
`,
    },
    {
        id: 'less',
        label: 'Less',
        parser: 'less',
        plugins: ['postcss'],
        sample: `@goblin-gold: #ffd700;
.vault{border:1px solid @goblin-gold;   padding:4px}
`,
    },
    {
        id: 'html',
        label: 'HTML',
        parser: 'html',
        plugins: ['html'],
        sample: `<div class="vault"><h1>Gringotts</h1><p>Guarded by   dragons.</p></div>
`,
    },
    {
        id: 'vue',
        label: 'Vue',
        parser: 'vue',
        plugins: ['html'],
        sample: `<template>
<div class="vault" v-if="open">{{  message  }}</div>
</template>
<script>
export default {data(){return {message:'Gringotts',open:true}}}
</script>
`,
    },
    {
        id: 'angular',
        label: 'Angular',
        parser: 'angular',
        plugins: ['html'],
        sample: `<div *ngIf="isWizard"><p>{{  name  }}</p><button (click)="cast('lumos')" [disabled]="wandless">Light</button></div>
`,
    },
    {
        id: 'markdown',
        label: 'Markdown',
        parser: 'markdown',
        plugins: ['markdown'],
        sample: `#   The Louvre

Robert Langdon   studies the  pyramid's symbolism.
`,
    },
    {
        id: 'mdx',
        label: 'MDX',
        parser: 'mdx',
        plugins: ['markdown'],
        sample: `# The Louvre

<Info>Robert Langdon   studies the pyramid.</Info>

Sophie   Neveu agrees.
`,
    },
    {
        id: 'yaml',
        label: 'YAML',
        parser: 'yaml',
        plugins: ['yaml'],
        sample: `house:   Slytherin
founder: Salazar Slytherin
traits:
  -   ambitious
  -   cunning
`,
    },
    {
        id: 'graphql',
        label: 'GraphQL',
        parser: 'graphql',
        plugins: ['graphql'],
        sample: `query GetWizard($id:ID!){
wizard(id:$id){name,house,patronus}
}
`,
    },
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

/**
 * The sample source for a language, seeding the playground on first load and on Reset.
 * @since 0.2.0
 */
export function sampleOf(id: LanguageId): string {
    return languageById(id)?.sample ?? ''
}

/**
 * Whether `source` is one of the catalogue's own samples, verbatim — the playground's signal that
 * a visitor has not typed anything of their own yet, so a language switch may replace it.
 * @since 0.2.0
 */
export function isSample(source: string): boolean {
    return LANGUAGES.some((language) => language.sample === source)
}
