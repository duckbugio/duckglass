#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>
static NSWindow *testWindow;
void prepare_host(NSView *host) {
    [NSApplication sharedApplication];
    testWindow = [[NSWindow alloc] initWithContentRect:host.frame styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
    testWindow.releasedWhenClosed = NO;
    testWindow.contentView = host;
}
extern void finish_pending(void);
extern size_t ipc_count(void);
@interface ProtocolTask : NSObject<WKURLSchemeTask>
@property(nonatomic, copy) NSURLRequest *request;
@property(nonatomic, strong) NSURLResponse *response;
@property(nonatomic, strong) NSData *data;
@property(nonatomic) NSUInteger completions;
@end
@implementation ProtocolTask
- (void)didReceiveResponse:(NSURLResponse *)response { self.response = response; }
- (void)didReceiveData:(NSData *)data { self.data = data; }
- (void)didFinish { self.completions++; }
- (void)didFailWithError:(NSError *)error { NSCAssert(NO, @"Unexpected failure: %@", error); }
@end
static ProtocolTask *task(NSString *scheme) {
    ProtocolTask *task = [ProtocolTask new];
    task.request = [NSURLRequest requestWithURL:[NSURL URLWithString:[scheme stringByAppendingString:@"://localhost/style.css"]]];
    return task;
}
@interface PopupDelegate : NSObject<WKUIDelegate, WKNavigationDelegate>
@property(nonatomic, strong) WKWebView *child;
@property(nonatomic) BOOL loaded;
@end
@implementation PopupDelegate
- (void)webView:(WKWebView *)webview didFinishNavigation:(WKNavigation *)navigation { (void)webview; (void)navigation; self.loaded = YES; }
- (WKWebView *)webView:(WKWebView *)webview createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features {
    (void)webview; (void)action; (void)features;
    self.child = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, 800, 600) configuration:configuration];
    self.child.navigationDelegate = self;
    return self.child;
}
- (void)webView:(WKWebView *)webview decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))handler {
    (void)action; handler(webview == self.child ? WKNavigationActionPolicyCancel : WKNavigationActionPolicyAllow);
}
@end
static void waitFor(NSString *operation, BOOL (^ready)(void)) {
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:10];
    while (!ready() && deadline.timeIntervalSinceNow > 0) [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.01]];
    NSCAssert(ready(), @"WebKit operation completed before timeout: %@", operation);
}
void check_protocols(WKWebView *root) {
    @autoreleasepool {
        PopupDelegate *delegate = [PopupDelegate new];
        root.UIDelegate = delegate; root.navigationDelegate = delegate;
        root.configuration.preferences.javaScriptCanOpenWindowsAutomatically = YES;
        [root loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"tauri://localhost/index.html"]]];
        waitFor(@"root load", ^BOOL { return delegate.loaded; });
        __block BOOL opened = NO;
        [root evaluateJavaScript:@"window.sendProtocolCheck = () => window.webkit.messageHandlers.ipc.postMessage('child-ipc'); window.child = window.open('about:blank#native-glass-check'); window.capturedDocument = window.child.document; window.capturedNode = window.capturedDocument.createElement('div'); window.capturedDocument.body.append(window.capturedNode); window.childPageHidden = false; window.child.addEventListener('pagehide', () => { window.childPageHidden = true; }); true" completionHandler:^(id result, NSError *error) {
            (void)result; NSCAssert(!error, @"Popup creation succeeds: %@", error); opened = YES;
        }];
        waitFor(@"popup creation", ^BOOL { return opened && delegate.child != nil; });
        WKWebView *child = delegate.child;
        [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.5]];
        __block BOOL identityChecked = NO;
        [root evaluateJavaScript:@"child.document === capturedDocument && capturedNode.isConnected && !childPageHidden" completionHandler:^(id result, NSError *error) {
            NSCAssert(!error && [result boolValue], @"Cancelled marker preserves the captured document, DOM node and page lifecycle"); identityChecked = YES;
        }];
        waitFor(@"document identity", ^BOOL { return identityChecked; });
        for (NSString *scheme in @[@"tauri", @"ipc", @"asset"]) {
            id<WKURLSchemeHandler> handler = [child.configuration urlSchemeHandlerForURLScheme:scheme];
            NSCAssert(handler, @"Child inherits the original custom protocol");
            ProtocolTask *completed = task(scheme);
            [handler webView:child startURLSchemeTask:completed]; finish_pending();
            NSCAssert(completed.completions == 1 && completed.data.length && [completed.response.URL isEqual:completed.request.URL], @"Plain child receives the original response and URL");
            ProtocolTask *cancelled = task(scheme);
            [handler webView:child startURLSchemeTask:cancelled];
            [handler webView:child stopURLSchemeTask:cancelled]; finish_pending();
            NSCAssert(!cancelled.completions && !cancelled.response && !cancelled.data, @"A late response after cancellation never touches the task");
            ProtocolTask *reused = task(scheme);
            [handler webView:child startURLSchemeTask:reused];
            [handler webView:child stopURLSchemeTask:reused];
            [handler webView:child startURLSchemeTask:reused]; finish_pending();
            NSCAssert(!reused.completions && !reused.response, @"An old UUID cannot deliver into a newer task at the same address");
            finish_pending(); NSCAssert(reused.completions == 1, @"The newer task still completes");
            ProtocolTask *parentTask = task(scheme), *childTask = task(scheme);
            [handler webView:root startURLSchemeTask:parentTask];
            [handler webView:child startURLSchemeTask:childTask];
            [handler webView:child stopURLSchemeTask:childTask]; finish_pending(); finish_pending();
            NSCAssert(parentTask.completions == 1 && !childTask.completions, @"Child cancellation does not cancel a concurrent root request");
        }
        __block BOOL evaluated = NO;
        [child evaluateJavaScript:@"window.opener.sendProtocolCheck(); true" completionHandler:^(id result, NSError *error) {
            (void)result; NSCAssert(!error, @"Inherited child IPC remains available: %@", error); evaluated = YES;
        }];
        waitFor(@"child IPC", ^BOOL { return evaluated && ipc_count() == 1; });
        NSCAssert(evaluated && ipc_count() == 1, @"Child IPC reaches the original Rust callback exactly once");
    }
}

static WKWebView *orphanChild;
static ProtocolTask *orphanTask;
void start_disposal_check(WKWebView *root) {
    orphanChild = [[WKWebView alloc] initWithFrame:root.bounds configuration:root.configuration];
    orphanTask = task(@"tauri");
    [[orphanChild.configuration urlSchemeHandlerForURLScheme:@"tauri"] webView:orphanChild startURLSchemeTask:orphanTask];
}
void finish_disposal_check(void) {
    finish_pending();
    NSCAssert(!orphanTask.response && !orphanTask.data && !orphanTask.completions, @"Root disposal invalidates outstanding child responses");
    [[orphanChild.configuration urlSchemeHandlerForURLScheme:@"tauri"] webView:orphanChild stopURLSchemeTask:orphanTask];
    orphanChild = nil; orphanTask = nil;
}
