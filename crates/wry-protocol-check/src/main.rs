use objc2::{rc::Retained, MainThreadOnly};
use objc2_app_kit::NSView;
use objc2_foundation::{MainThreadMarker, NSPoint, NSRect, NSSize};
use std::{
    ffi::c_void,
    ptr::NonNull,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Mutex,
    },
};
use wry::{
    http::Response,
    raw_window_handle::{
        AppKitWindowHandle, HandleError, HasWindowHandle, RawWindowHandle, WindowHandle,
    },
    RequestAsyncResponder, WebViewBuilder, WebViewExtMacOS,
};

static PENDING: Mutex<Vec<RequestAsyncResponder>> = Mutex::new(Vec::new());
static IPC_COUNT: AtomicUsize = AtomicUsize::new(0);
struct Host(Retained<NSView>);
impl HasWindowHandle for Host {
    fn window_handle(&self) -> Result<WindowHandle<'_>, HandleError> {
        let handle = AppKitWindowHandle::new(NonNull::from(&*self.0).cast());
        Ok(unsafe { WindowHandle::borrow_raw(RawWindowHandle::AppKit(handle)) })
    }
}
#[no_mangle]
extern "C" fn finish_pending() {
    let responder = PENDING.lock().unwrap().remove(0);
    responder.respond(
        Response::builder()
            .header("Content-Type", "text/css")
            .body(b"body { color: red }".to_vec())
            .unwrap(),
    );
}
#[no_mangle]
extern "C" fn ipc_count() -> usize {
    IPC_COUNT.load(Ordering::SeqCst)
}
extern "C" {
    fn prepare_host(host: *const c_void);
    fn start_disposal_check(root: *const c_void);
    fn finish_disposal_check();
    fn check_protocols(root: *const c_void);
}
fn main() {
    let mtm = MainThreadMarker::new().unwrap();
    let host = Host(NSView::initWithFrame(
        NSView::alloc(mtm),
        NSRect::new(NSPoint::new(0., 0.), NSSize::new(800., 600.)),
    ));
    unsafe {
        prepare_host(Retained::as_ptr(&host.0).cast());
    }
    let mut builder = WebViewBuilder::new().with_ipc_handler(|request| {
        assert_eq!(request.body(), "child-ipc");
        IPC_COUNT.fetch_add(1, Ordering::SeqCst);
    });
    for scheme in ["tauri", "ipc", "asset"] {
        builder =
            builder.with_asynchronous_custom_protocol(scheme.into(), |_, request, responder| {
                if request.uri().path() == "/index.html" {
                    responder.respond(
                        Response::builder()
                            .header("Content-Type", "text/html")
                            .body(b"<!doctype html><title>Protocol check</title>".to_vec())
                            .unwrap(),
                    );
                } else {
                    PENDING.lock().unwrap().push(responder);
                }
            });
    }
    let root = builder.build_as_child(&host).unwrap();
    unsafe {
        check_protocols(Retained::as_ptr(&root.webview()).cast());
    }
    unsafe {
        start_disposal_check(Retained::as_ptr(&root.webview()).cast());
    }
    drop(root);
    unsafe {
        finish_disposal_check();
    }
    assert!(PENDING.lock().unwrap().is_empty());
    println!("WRY CHILD PROTOCOL CHECKS PASS: resources, IPC, cancellation, stale response, concurrent tasks");
}
