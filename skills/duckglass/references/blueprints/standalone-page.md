# Standalone page

**Use when** a screen stands outside the app's chrome: sign-in, sign-up, a password
reset, the result of an external flow (a payment, a confirmation link), an invitation
opened by its link. **Not when** the viewer is signed in and inside the product: every
such screen lives in the shell.

Blocks: `../shell.md` ("Startup and sign-in"), `../states.md`, `../copy.md`.

## Reference

- The template's sign-in. Model for the wiring: `LoginPage` in
  `packages/glass-shell/examples/billing/SettingsPages.tsx`, the `login` route with
  `layout: 'standalone'` and `manifest.signedOut` in `app.tsx`. The example's inline
  layout style is a shortcut of a minimal demo: do not copy it; lay the page out with
  kit primitives.
- TODO(step4): the template's sign-in file and the captures in
  `templates/app/design/references/standalone-page/`.

## Anatomy

| # | Region | Component | Holds |
| --- | --- | --- | --- |
| 1 | Route | `manifest.route({layout: 'standalone'})`, no `section` | No sidebar, header, dock or drawer; the kit's own background, not the shell canvas |
| 2 | Column | `Flex direction="column"` in a centred column of form width | One task. Nothing else on the page |
| 3 | Brand | The app's mark and name (`Text variant="header-1"`) | The logo is the header; no title bar, no Close button |
| 4 | Form | `TextInput`, `Button` (one primary), `Alert` for a failure; a consent as `Switch` rows of one group | Fields in the order they are filled |
| 5 | Result (a terminal state) | `EmptyState` with the outcome's icon, one sentence, and actions that are links (`Button href`) | "Payment received", "This invitation has expired" |
| 6 | Secondary links | `Link` | "Create an account", "Forgot password" |

TODO(step4): if the template adds a kit frame for standalone pages, name it here in
place of region 2.

## Behaviour

- **Signed out**: `manifest.signedOut.useSignedOut` tells the shell; a visitor of any
  route is sent to `redirect(returnTo)`. After signing in the page navigates to
  `returnTo` with `useNavigation().navigate(returnTo ?? '/', {replace: true})`.
  `returnTo` is kept across sign-up and a second factor.
- **Session restore**: while `signedOut.usePending` is truthy the shell keeps the URL
  and shows the loading fallback; the sign-in page does not flash.
- **Submit** shows `Button loading`; a failure is an `Alert` above the button; values
  stay.
- **Actions are links** with `href`, never `onClick` navigation.
- **A page opened by a link by a guest** ends in a centred state; it does not offer
  Close or Back, and does not repeat its title in a header.
- **No chrome means no chrome**: do not draw a header, a footer bar or a tab strip to
  "make it look like the app".

## States

| State | Component |
| --- | --- |
| Idle | The form |
| Submitting | `Button loading` |
| Failed | `Alert` by tone; the field's message under the field |
| Checking a link | `EmptyState loading fill` |
| Outcome (success, expired, not allowed) | `EmptyState` with the outcome's icon and the next step as a link |

## Devices

| Desktop web, macOS | Phone web, iPhone | iPad | iPhone Duo |
| --- | --- | --- | --- |
| A centred column of form width on the kit's background; the macOS titlebar area stays clear | Full width in the gutter; the keyboard does not cover the focused field or the submit; safe areas are the shell's | Form width, centred | Closed: phone. Open: centred, clear of the side status bar |

The page sets no safe-area padding, no `100vh` height and no fixed footer. If the
column does not centre or clears an inset wrongly, that is a kit question
(TODO(step4): confirm what the standalone layout provides).

## Copy

- The primary button names the action: "Sign in", "Create account".
- A placeholder is a word or two; check it at 320 px.
- The reader's words: the resource by name, no ids, no internal terms.
- Legal links are links, not a paragraph of small print.

## Must not

- A hand-drawn result page (inline min-height and padding, a loader over a title).
- A Close button and a repeated title on a page opened by a link.
- A consent as a card of loose checkboxes.
- `onClick` navigation; a redirect by `window.location`.
- App chrome drawn by the page; a section in the manifest for sign-in.
- A raw id or a technical line as the description of what is being accepted.
- Guarding routes with `useVisible`.

## Acceptance

1. Open a protected link signed out: sign in; you land on that link.
2. Reload while signed in: no flash of the sign-in page.
3. Fail a sign-in: the message is in the form, values stay, focus is sensible.
4. 320, 390 and 1280 wide, both themes; the largest text size; the longest language.
5. On the iPhone simulator: the keyboard does not cover the field in focus or the
   submit.
6. Each outcome state was reached and offers its next step as a link.
