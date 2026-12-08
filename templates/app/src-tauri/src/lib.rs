/// The app: the native glass plugin (every native bar, tab, sheet and menu the shell draws)
/// and, on phones and tablets, haptics. Nothing else is native; the shell owns the chrome.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_native_glass::init());
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_haptics::init());
    builder
        .run(tauri::generate_context!())
        .expect("error while running the app");
}
