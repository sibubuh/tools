# Using the minify playground

The playground (`/minify`) runs a minifier on CSS or JavaScript you paste. Pick a language, adjust the options, read the result beside what you typed, and see how many bytes it saved.

It minifies in your browser. The code never reaches a server, so there is nothing to agree to and nothing stored, the same promise the Prettier playground makes.

## Languages

Two: CSS and JavaScript.

Each opens with its own sample, written long on purpose: a Gringotts vault stylesheet for CSS, a Sorting Hat function for JavaScript. A minifier's "before" needs comments, generous names, and whitespace to have something worth removing, so a short sample would look like a no-op.

Switching languages swaps that sample for the new one's, but only while the Source pane still holds a sample. The moment you type or paste your own code, it stays put through every later language change.

## Minify options

Five controls, in two groups.

**Minify**, on by default, together the same as turning a minifier on:

- **Whitespace**: removes indentation, line breaks, and the blank lines that make source readable but add nothing a parser needs.
- **Identifiers**: renames a variable or function to a shorter name. JavaScript only. CSS has no identifier a minifier can safely rename, so the control is not offered there.
- **Syntax**: rewrites code to a shorter equivalent, such as folding a constant expression or dropping an `else` after a `return`.

**Output**, which changes what the result looks like rather than how hard it is squeezed:

- **Target** (JavaScript only): the oldest JavaScript the result has to run on, from `esnext` down to `es2015`. An older target can make the output longer, because a newer feature sometimes has no short equivalent in an older one. Not offered for CSS, where the same setting controls something else entirely (which CSS features are rewritten for older browsers), so the control would mean a different thing than it does for JavaScript.
- **Legal comments**: what happens to a comment that starts with `/*!` or carries `@license` or `@preserve`, the marker a license notice conventionally uses. **Drop** removes it, the default. **Keep in place** leaves it where it was. **Move to the end** collects it after the rest of the output.

## How the size figures are counted

Between the toolbar and the panes, a line like:

```
Original 393 B · Minified 266 B · 32% smaller · gzip 182 B
```

The byte counts are the text itself, encoded as UTF-8, not a file written to disk. The gzip figure comes from your own browser compressing the minified text, the same way a web server typically compresses a response before sending it, so it is a reasonable estimate of what actually crosses the network. Where your browser cannot do that, the gzip figure is left out rather than guessed at.

## Sharing code and options

"Copy link" writes the language, the source, and any option you changed into the page's URL, the same as the Prettier playground. Everything after the `#` stays in the browser, never sent to a server, so a shared link carries your code to the person you send it to and to nobody else.

Nothing is written to the URL until you click the button.

## What the playground cannot do

- **Bundle.** It minifies the one snippet you pasted. It does not resolve an `import` or follow a reference to another file.
- **Read a project's configuration.** No `.browserslistrc`, no build config. Set the options in the panel instead.
- **Produce a source map.** The minified output has no map back to your original source.
- **Minify HTML.** Only CSS and JavaScript.
- **Replace the minifier in your build.** It settles "how much would this save" and tidies a snippet before it goes into a theme's `<style>` block or a plugin's footer script. Your project's own build still decides what actually ships.
