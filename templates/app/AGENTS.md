# Agents

UI: use the `duckglass` skill. UI project config: `design/`.

Install the skill once per checkout, at the version of the `@duckbugio/glass-*` packages:

```sh
npx degit duckbugio/duckglass/skills/duckglass#v0.1.0 .claude/skills/duckglass
```

Not negotiable (the skill's `SKILL.md` has the full list and the reasons):

- Only the kit: every control, colour, radius and icon comes from `@duckbugio/glass-*`.
  No other UI or icon package, no copied kit code, no local button, field or dialog.
- The app has no chrome: no header, tab bar, sidebar, Back, drawer, `position: fixed`,
  safe-area or tab-bar offsets. The manifest, the routes and what a page registers are
  the whole contract with the shell.
- A kit component that looks wrong is a duckglass defect: report or fix it there, never
  patch it in a page.
- Every string through `t` / `countText`, in every locale, in the same change.
- A rule is fixed in the code, never waived: `eslint-disable` and `stylelint-disable`
  are banned.

Before saying "done", all three pass:

```sh
npm run lint
npm test
npx glass doctor
```

Then look at the screen on every device the change touches, next to the kit's reference
(`templates/app/design/references/` in duckglass at the installed tag; `design/references/`
holds this app's own captures), and say what was not checked.
