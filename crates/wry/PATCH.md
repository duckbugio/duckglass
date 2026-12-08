# Inherited WebKit custom-protocol handlers

Upstream: Wry 0.57.0 (the version resolved by Tauri 2.12.4 / `tauri-runtime-wry` 2.12.2),
unmodified package metadata and full MIT/Apache-2.0 licenses included. The crates.io archive
checksum is `a819957a01b3119af85e638a38d242af76dbc87d130dca67bfd0441072e21ff0`;
`.cargo_vcs_info.json` records its upstream revision.

## Problem

Wry's `WKURLSchemeHandler` callbacks assume their `WKWebView` argument is a Rust-initialized
`WryWebView`. Public `WKUIDelegate` popup creation passes a plain `WKWebView` using the supplied
configuration, which inherits the root's handlers. Its first custom-protocol request aborts in
`WryWebView::add_custom_task_key` because the subclass ivars do not exist. Wry's own macOS
`NewWindowResponse::Allow` also creates such a plain view.

Live native presentations of `tauri-plugin-native-glass` render application content in such
child `WKWebView`s, so without this patch they cannot load any `tauri://` or custom-protocol
resource.

## Change

The existing task UUID registry moves to the existing configuration owner (`WEBVIEW_STATE`).
Scheme callbacks accept public `WKWebView`; inherited children share the owner's request
callbacks. The task UUID checks still reject cancelled tasks and stale responses when an address
is reused. Root disposal invalidates outstanding responses through the existing owner-state
check. No WebKit private API, method swizzling, resource URL rewriting, or alternate asset
transport is used.

Files changed: `src/wkwebview/mod.rs`, `src/wkwebview/class/wry_web_view.rs`,
`src/wkwebview/class/url_scheme_handler.rs`. One trailing space in upstream `SECURITY.md` is
removed for the repository whitespace check. Reproduce the diff with:

```sh
diff -ru ~/.cargo/registry/src/*/wry-0.57.0 crates/wry
```

The presentation owns no independent JavaScript application: React event handlers and the
native-glass SDK keep their parent-realm closures and use the main Tauri IPC bridge. Wry does not
accept direct script-message IPC from an `about:blank` URI; this patch does not change that
authorization boundary.

## Use

```toml
[patch.crates-io]
wry = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.0" }
```

Without the patch everything works except live presentations.

## Validation

The child-request regression verifies a real same-origin popup calling its parent closure, plus
original custom-protocol resources, cancellation, task-address reuse, concurrent root/child
requests, and owner disposal. It uses only public Wry/AppKit/WebKit APIs and creates no visible
window. Rerun it on every Tauri or Wry bump.

The regression fixture is not in this repository yet; it is added with the CI job described in
`docs/ARCHITECTURE.md` section 9. Until then, the live-presentation QA of an app built on the
kit is the check.

## Removal

Delete this crate and the `[patch.crates-io]` line after upgrading to an upstream Wry release
that supports inherited custom-protocol handlers on plain `WKWebView` popups, then rerun the
child request/cancellation regression and native presentation QA. No upstream issue has been
filed yet.
