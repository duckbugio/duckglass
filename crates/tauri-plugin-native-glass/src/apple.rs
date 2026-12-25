use dispatch2::DispatchQueue;
use std::ffi::{c_char, c_void, CStr, CString};
use std::{
    collections::HashMap,
    sync::{Arc, Mutex, Weak},
};
use tauri::{Emitter, Manager, Runtime, Webview};

struct EventSink<R: Runtime> {
    view: Webview<R>,
}
pub(crate) struct NavigationState<R: Runtime> {
    sinks: Mutex<HashMap<(String, String), Arc<EventSink<R>>>>,
}
impl<R: Runtime> Default for NavigationState<R> {
    fn default() -> Self {
        Self {
            sinks: Mutex::new(HashMap::new()),
        }
    }
}
impl<R: Runtime> NavigationState<R> {
    pub(crate) fn clear_view(&self, label: &str) {
        if let Ok(mut sinks) = self.sinks.lock() {
            sinks.retain(|(view, _), _| view != label);
        }
    }
    pub(crate) fn clear_window(&self, label: &str) {
        if let Ok(mut sinks) = self.sinks.lock() {
            sinks.retain(|_, sink| sink.view.window().label() != label);
        }
    }
    pub(crate) fn clear(&self) {
        if let Ok(mut sinks) = self.sinks.lock() {
            sinks.clear();
        }
    }
}

type Action = unsafe extern "C" fn(*mut c_void, *const c_char);
type Release = unsafe extern "C" fn(*mut c_void);
extern "C" {
    fn native_glass_call(
        view: *mut c_void,
        request: *const c_char,
        context: *mut c_void,
        action: Action,
        release: Release,
    ) -> *mut c_char;
    fn native_glass_free(response: *mut c_char);
    #[cfg(target_os = "ios")]
    fn native_glass_present_sheet(
        view: *mut c_void,
        request: *const c_char,
        context: *mut c_void,
        done: Action,
    );
    fn native_glass_share(
        view: *mut c_void,
        request: *const c_char,
        context: *mut c_void,
        done: Action,
    );
    fn native_glass_capture(
        view: *mut c_void,
        request: *const c_char,
        context: *mut c_void,
        done: Action,
    );
    fn native_glass_pick_date(
        view: *mut c_void,
        request: *const c_char,
        context: *mut c_void,
        done: Action,
    );
    fn native_glass_move(view: *mut c_void, request: *const c_char);
    pub(crate) fn native_glass_reset(view: *mut c_void);
    #[cfg(target_os = "ios")]
    pub(crate) fn native_glass_install_status_bar_scroll(view: *mut c_void);
    #[cfg(target_os = "ios")]
    pub(crate) fn native_glass_cover_launch(view: *mut c_void);
    #[cfg(target_os = "ios")]
    pub(crate) fn native_glass_uncover_launch(view: *mut c_void);
    #[cfg(target_os = "ios")]
    pub(crate) fn native_glass_paint_canvas(view: *mut c_void);
}

unsafe extern "C" fn action<R: Runtime>(context: *mut c_void, payload: *const c_char) {
    // The native view holds a Weak sink, so it cannot retain the runtime/window tree.
    let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let context = &*(context as *const Weak<EventSink<R>>);
        if let Some(sink) = context.upgrade() {
            if let Ok(payload) =
                serde_json::from_slice::<serde_json::Value>(CStr::from_ptr(payload).to_bytes())
            {
                let event = match payload.get("type").and_then(|value| value.as_str()) {
                    Some("layout") => "native-glass://layout",
                    Some("hover") => "native-glass://hover",
                    Some(
                        "pickerChange" | "pickerQuery" | "pickerOpenChange" | "searchChange"
                        | "searchFocusChange" | "textChange" | "textSelection" | "textFocusChange"
                        | "textHeight" | "textPaste" | "textGhostPress" | "edgeSwipe" | "drag",
                    ) => "native-glass://input",
                    _ => "native-glass://action",
                };
                // A movement or a call can trigger a UIKit layout callback while Tauri still
                // holds the webview dispatcher lock. Deliver events after that IPC returns.
                DispatchQueue::main().exec_async(move || {
                    let _ = sink.view.emit_to(
                        tauri::EventTarget::webview(sink.view.label()),
                        event,
                        payload,
                    );
                });
            }
        }
    }));
}
unsafe extern "C" fn release<R: Runtime>(context: *mut c_void) {
    drop(Box::from_raw(context as *mut Weak<EventSink<R>>));
}

pub(crate) async fn call<R: Runtime>(
    view: Webview<R>,
    operation: &str,
    value: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let request =
        CString::new(serde_json::json!({"operation": operation, "value": value}).to_string())
            .map_err(|e| e.to_string())?;
    let (send, mut receive) = tauri::async_runtime::channel(1);
    let context_view = view.clone();
    let operation = operation.to_owned();
    let surface_id = value
        .get("id")
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_owned();
    // No borrowed native pointer escapes with_webview.
    let handle = move |native: tauri::webview::PlatformWebview| {
        let key = (context_view.label().to_owned(), surface_id);
        let state = context_view.state::<NavigationState<R>>();
        let sink = Arc::new(EventSink {
            view: context_view.clone(),
        });
        let mut removed_sink = None;
        if operation == "set" || operation == "remove" {
            let Ok(mut sinks) = state.sinks.lock() else {
                let _ = send.try_send(Err("Native navigation state lock is poisoned".to_owned()));
                return;
            };
            if operation == "set" {
                sinks.insert(key.clone(), sink.clone());
            } else {
                removed_sink = sinks.remove(&key);
            }
        }
        let context = Box::into_raw(Box::new(Arc::downgrade(&sink))) as *mut c_void;
        let response = unsafe {
            native_glass_call(
                native.inner(),
                request.as_ptr(),
                context,
                action::<R>,
                release::<R>,
            )
        };
        // Removal may emit a final gesture cancellation through the previous sink.
        drop(removed_sink);
        let result = if response.is_null() {
            Err("Native glass returned no response".into())
        } else {
            let bytes = unsafe { CStr::from_ptr(response).to_bytes().to_vec() };
            unsafe { native_glass_free(response) };
            serde_json::from_slice::<serde_json::Value>(&bytes)
                .map_err(|e| e.to_string())
                .and_then(|value| {
                    if let Some(error) = value.get("error").and_then(|v| v.as_str()) {
                        Err(error.to_owned())
                    } else {
                        Ok(value)
                    }
                })
        };
        if result.is_err() && operation == "set" {
            if let Ok(mut sinks) = state.sinks.lock() {
                sinks.remove(&key);
            }
        }
        let _ = send.try_send(result);
    };
    // Tauri's iOS event loop rests while a finger scrolls the page, and a control that appears
    // meanwhile would wait for the release. The main queue is served then too.
    DispatchQueue::main().exec_async(move || {
        // A failure drops the sender, which ends the wait below.
        let _ = view.with_webview(handle);
    });
    receive
        .recv()
        .await
        .ok_or_else(|| "Native glass dispatch ended before completion".to_owned())?
}

/// Queue a movement on the main thread without a response or a callback context.
pub(crate) fn move_surface<R: Runtime>(
    view: &Webview<R>,
    value: serde_json::Value,
) -> Result<(), String> {
    let request = CString::new(value.to_string()).map_err(|e| e.to_string())?;
    view.with_webview(move |native| unsafe { native_glass_move(native.inner(), request.as_ptr()) })
        .map_err(|e| e.to_string())
}

#[cfg(target_os = "ios")]
type SheetAnswer = tauri::async_runtime::Sender<Result<Option<String>, String>>;

/// Native calls this exactly once per sheet and hands back the context it was given.
#[cfg(target_os = "ios")]
unsafe extern "C" fn sheet_done(context: *mut c_void, payload: *const c_char) {
    let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let send = Box::from_raw(context as *mut SheetAnswer);
        let result =
            serde_json::from_slice::<serde_json::Value>(CStr::from_ptr(payload).to_bytes())
                .map_err(|e| e.to_string())
                .and_then(|value| match value.get("error").and_then(|v| v.as_str()) {
                    Some(error) => Err(error.to_owned()),
                    None => Ok(value
                        .get("actionId")
                        .and_then(|v| v.as_str())
                        .map(str::to_owned)),
                });
        let _ = send.try_send(result);
    }));
}

/// Presents a system sheet and waits for the person's choice: an action ID, or none if cancelled.
#[cfg(target_os = "ios")]
pub(crate) async fn present_sheet<R: Runtime>(
    view: Webview<R>,
    value: serde_json::Value,
) -> Result<Option<String>, String> {
    let request = CString::new(value.to_string()).map_err(|e| e.to_string())?;
    let (send, mut receive) = tauri::async_runtime::channel(1);
    view.with_webview(move |native| {
        let context = Box::into_raw(Box::new(send as SheetAnswer)) as *mut c_void;
        unsafe {
            native_glass_present_sheet(native.inner(), request.as_ptr(), context, sheet_done)
        };
    })
    .map_err(|e| e.to_string())?;
    receive
        .recv()
        .await
        .ok_or_else(|| "Native sheet ended without an answer".to_owned())?
}

type ResultAnswer = tauri::async_runtime::Sender<Result<String, String>>;

/// Native calls this exactly once per share sheet or date picker with `{result}` or `{error}`,
/// and hands back the context it was given. A missing result is a cancel.
unsafe extern "C" fn result_done(context: *mut c_void, payload: *const c_char) {
    let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let send = Box::from_raw(context as *mut ResultAnswer);
        let result =
            serde_json::from_slice::<serde_json::Value>(CStr::from_ptr(payload).to_bytes())
                .map_err(|e| e.to_string())
                .and_then(|value| match value.get("error").and_then(|v| v.as_str()) {
                    Some(error) => Err(error.to_owned()),
                    None => Ok(value
                        .get("result")
                        .and_then(|v| v.as_str())
                        .unwrap_or("cancelled")
                        .to_owned()),
                });
        let _ = send.try_send(result);
    }));
}

/// Presents the system share sheet and waits until it closes: `shared` or `cancelled`.
pub(crate) async fn share<R: Runtime>(
    view: Webview<R>,
    value: serde_json::Value,
) -> Result<String, String> {
    let request = CString::new(value.to_string()).map_err(|e| e.to_string())?;
    let (send, mut receive) = tauri::async_runtime::channel(1);
    view.with_webview(move |native| {
        let context = Box::into_raw(Box::new(send as ResultAnswer)) as *mut c_void;
        unsafe { native_glass_share(native.inner(), request.as_ptr(), context, result_done) };
    })
    .map_err(|e| e.to_string())?;
    receive
        .recv()
        .await
        .ok_or_else(|| "Native share sheet ended without an answer".to_owned())?
}

/// The page as a JPEG in base64.
pub(crate) async fn capture<R: Runtime>(
    view: Webview<R>,
    value: serde_json::Value,
) -> Result<String, String> {
    let request = CString::new(value.to_string()).map_err(|e| e.to_string())?;
    let (send, mut receive) = tauri::async_runtime::channel(1);
    view.with_webview(move |native| {
        let context = Box::into_raw(Box::new(send as ResultAnswer)) as *mut c_void;
        unsafe { native_glass_capture(native.inner(), request.as_ptr(), context, result_done) };
    })
    .map_err(|e| e.to_string())?;
    receive
        .recv()
        .await
        .ok_or_else(|| "The page capture ended without an answer".to_owned())?
}

/// Presents the system date picker in the app's locale and waits until it closes: the chosen
/// `YYYY-MM-DD`, `cleared` or `cancelled`.
pub(crate) async fn pick_date<R: Runtime>(
    view: Webview<R>,
    value: serde_json::Value,
) -> Result<String, String> {
    let request = CString::new(value.to_string()).map_err(|e| e.to_string())?;
    let (send, mut receive) = tauri::async_runtime::channel(1);
    view.with_webview(move |native| {
        let context = Box::into_raw(Box::new(send as ResultAnswer)) as *mut c_void;
        unsafe { native_glass_pick_date(native.inner(), request.as_ptr(), context, result_done) };
    })
    .map_err(|e| e.to_string())?;
    receive
        .recv()
        .await
        .ok_or_else(|| "Native date picker ended without an answer".to_owned())?
}
