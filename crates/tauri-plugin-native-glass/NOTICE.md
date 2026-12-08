# Research and provenance

This is an independent implementation using public Apple APIs. No source from
unlicensed repositories or private Apple material variants is incorporated.

The design follows the native sibling-view and content ownership patterns in:

- [Tauri platform webviews](https://docs.rs/tauri/latest/tauri/webview/struct.PlatformWebview.html)
  and the official Tauri plugin permission/runtime APIs (MIT OR Apache-2.0 dependencies).
- [window-vibrancy](https://github.com/tauri-apps/window-vibrancy), MIT OR Apache-2.0:
  availability checks, public Regular/Clear glass distinction and native coordinate handling.
- [system-components](https://github.com/sosweetham/tauri-plugin-system-components):
  evaluated as a native-over-webview reference, not copied or linked. Its current
  repository declares MIT in manifests but has no LICENSE file; its global state,
  private-API window mode and unconditional keyboard workaround are not adopted.
- Apple [Adopting Liquid Glass](https://developer.apple.com/documentation/TechnologyOverviews/adopting-liquid-glass),
  [UITabBar](https://developer.apple.com/documentation/uikit/uitabbar),
  [UIKit glass button configuration](https://developer.apple.com/documentation/uikit/uibuttonconfiguration/glassbuttonconfiguration),
  and [Build an AppKit app with the new design](https://developer.apple.com/videos/play/wwdc2025/310/):
  standard bars and glass buttons own their material and interaction. Glass is
  reserved for selected navigation/toolbar controls, not the content layer.

The dependency implementations retain their own licenses. Apple SDK interfaces
are used as platform APIs; the library does not redistribute Apple SDK headers.
