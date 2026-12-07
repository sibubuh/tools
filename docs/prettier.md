# Using the Prettier playground

The Prettier playground (`/prettier`) formats source code in your browser using Prettier, a code formatter. Paste source, pick a language, adjust the formatting options, and read the formatted result. Nothing is uploaded to a server.

## Languages

The playground supports sixteen languages, each loading its own Prettier parser on demand:

- JavaScript / JSX
- Flow
- TypeScript / TSX
- JSON, JSON5, JSONC
- CSS, SCSS, Less
- HTML, Vue, Angular
- Markdown, MDX
- YAML
- GraphQL

## Formatting options

Prettier's formatting rules are exposed as options you can adjust. The playground shows only the options that apply to the language you picked — a CSS snippet does not show the semicolon option, for example.

The options are grouped into four categories:

- **Global** options apply to all languages: print width, tab width, tabs vs. spaces, and line ending style.
- **JavaScript** options apply to JavaScript-family languages (JavaScript, Flow, TypeScript, and their JSON variants): semicolons, quotes, comma placement, arrow function parentheses.
- **Markup** options apply to HTML and template languages (HTML, Vue, Angular): attribute formatting, whitespace handling.
- **Experimental** options are newer Prettier features still being refined: ternary operator placement and operator positioning in long expressions.

The playground defaults to Prettier's own defaults; your edits are saved in the URL hash so you can share a link with specific options.

## Sharing code and options

The "Copy link" button writes your language, source, and any changed formatting options into the URL hash. The resulting link carries everything needed to recreate what you have on screen. Share the link, and a visitor who opens it will see the same code formatted with the same options.

**The link stays in the URL hash**, which is never sent to the server, so your code never leaves your computer or the visitor's.

## What the playground cannot do

- **Syntax highlighting.** The playground shows plain text, not colored syntax.
- **Range formatting.** You cannot format only part of a file; the whole paste is formatted.
- **Configuration files.** The playground cannot read a `.prettierrc` file from your project. Adjust the options in the panel instead.
- **Pragmas.** Comments like `<!-- prettier-ignore -->` are not supported.
- **Custom plugins.** Only Prettier's built-in plugins are available.
