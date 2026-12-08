# Vocabulary

What the owner says and what it means here; and the one word this product uses for
each thing in its interface (the skill's `references/copy.md`: one word per thing). Add
a row whenever a word was not understood at once.

| The owner says | Means | Go to |
| --- | --- | --- |
| "the menu", "the sidebar", "the tab bar", "the dock" | Navigation drawn by the shell from `src/manifest.ts` | `duckglass` skill, `references/shell.md` |
| "the header", "the top bar", "the back button" | Chrome placed by the shell; a page registers title and actions | `references/chrome.md` |
| "a popup", "a modal", "a card that slides up" | A sheet (`defineSheet`), a `Dialog`, or a `ConfirmDialog`: ask which by its content | `references/sheets.md` |
| "the three dots" | The entity menu from the entity's items builder | `references/menus.md` |
| "chips", "pills" above a list | Filters (`Filters facets`) | `references/filters.md` |
| "it jumps", "it flickers" | Layout stability or a native surface redrawn | `references/performance.md`, `references/native.md` |
| "glass looks broken" | First the launch, then `doctor` | `references/environment.md` |

## Interface words

| Thing | The word in the interface (per language) | Never |
| --- | --- | --- |
| <entity> | <en>, <…> | <synonyms that must not appear> |
