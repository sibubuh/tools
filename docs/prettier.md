# Using the Prettier playground

The playground (`/prettier`) runs Prettier, the code formatter, on source you paste. Pick a language, adjust the options, read the result beside what you typed.

It formats in your browser. The code never reaches a server, so there is nothing to agree to and nothing stored — closing the tab is the whole cleanup.

## Languages

Sixteen, each loading its own parser the first time you pick it:

- JavaScript / JSX
- Flow
- TypeScript / TSX
- JSON, JSON5, JSONC
- CSS, SCSS, Less
- HTML, Vue, Angular
- Markdown, MDX
- YAML
- GraphQL

Each one opens with a short, deliberately messy sample written in that language, so the first thing you see is Prettier doing its job. Switching languages swaps that sample for the new one's — but only while the Source pane still holds a sample. The moment you type or paste your own code, it stays put through every later language change; picking the right language for code you already pasted never costs you the paste.

## Formatting options

The panel shows only the options the language you picked actually honours. CSS has no semicolon switch, Markdown has no arrow-function switch, and neither appears while you are formatting one.

The options are grouped into four panels:

- **Global**: print width, tab width, tabs or spaces, line ending, and whether code embedded in another language is formatted too. These apply to every language.
- **JavaScript**: semicolons, quote style, trailing commas, bracket spacing, arrow function parentheses, and the rest of the JavaScript family's rules. A few of them reach JSON as well.
- **Markup**: whitespace sensitivity and attribute layout for HTML, Vue and Angular, prose wrapping for Markdown and YAML, and one attribute rule shared with JSX.
- **Experimental**: newer Prettier behaviour that is still settling — ternary layout and where an operator sits when an expression wraps.

Every option starts at Prettier's own default, so a fresh page formats the way `prettier` on the command line would. Each control also shows its default next to it, so what you have changed is visible without resetting.

## Sharing code and options

"Copy link" writes the language, the source, and any option you changed into the page's URL, then copies that URL. Anyone who opens it sees the same code with the same settings.

Everything after the `#` in a URL stays in the browser — it is never sent to the server, not even as a request header. So a shared link carries your code to the person you send it to and to nobody else.

Nothing is written to the URL until you click the button. Reloading the page before that loses what you typed.

A very long snippet makes a very long link, and some chat clients and link shorteners cut one short. The page warns you when that becomes likely.

## What the playground cannot do

- **Syntax highlighting.** Both panes are plain monospaced text.
- **Range formatting.** The whole paste is formatted; you cannot select part of it.
- **Configuration files.** It cannot read a `.prettierrc` from your project. Set the options in the panel instead.
- **Pragma options.** Prettier can be told to format only files carrying a `@format` comment, or to add one. Neither switch is offered here. A `prettier-ignore` comment in your source still works — that is part of the language, not a setting.
- **Plugins.** Only Prettier's built-in languages. A community plugin for PHP or Astro cannot be added.
- **Seeing how Prettier decided.** The official playground can show the syntax tree and Prettier's internal layout document. This one shows the formatted result only.
