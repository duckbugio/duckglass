// These tests use owned views and protocol doubles, never WebKit's internal view tree.
@interface NGPresentationTestAction : NSObject
@property(nonatomic, strong) NSURLRequest *request;
@end
@implementation NGPresentationTestAction
@end

@interface NGPresentationTestWebView : WKWebView
@property(nonatomic, strong) NSMutableArray<NSString *> *scripts;
@end
@implementation NGPresentationTestWebView
- (void)evaluateJavaScript:(NSString *)script completionHandler:(void (^)(id, NSError *))completion {
    [self.scripts addObject:script];
    if (completion) completion(nil, nil);
}
@end

@interface NGPresentationTestDelegate : NSObject <WKUIDelegate>
@property(nonatomic) NSInteger ordinaryWindows;
@property(nonatomic) NSInteger alerts;
@end
@implementation NGPresentationTestDelegate
- (WKWebView *)webView:(WKWebView *)webview createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features {
    (void)webview; (void)configuration; (void)action; (void)features;
    self.ordinaryWindows++; return nil;
}
- (void)webView:(WKWebView *)webview runJavaScriptAlertPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(void))completion {
    (void)webview; (void)message; (void)frame;
    self.alerts++; completion();
}
@end

static WKNavigationAction *presentationAction(NSString *url) {
    NGPresentationTestAction *action = [NGPresentationTestAction new];
    action.request = [NSURLRequest requestWithURL:[NSURL URLWithString:url]];
    return (WKNavigationAction *)action;
}
static void releasePresentationContext(void *context) { (void)context; }
static NSDictionary *presentationBridge(WKWebView *root, NSDictionary *value) {
    NSData *json = [NSJSONSerialization dataWithJSONObject:@{@"operation": @"set", @"value": value} options:0 error:nil];
    NSString *request = [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding];
    char *response = native_glass_call((__bridge void *)root, request.UTF8String, NULL, NULL, releasePresentationContext);
    NSDictionary *result = [NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:response] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
    native_glass_free(response); return result;
}
static void checkPresentations(void) {
    NSView *container = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 800, 600)];
    WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
    configuration.preferences.javaScriptCanOpenWindowsAutomatically = NO;
    NGPresentationTestWebView *root = [[NGPresentationTestWebView alloc] initWithFrame:container.bounds configuration:configuration];
    root.scripts = [NSMutableArray new];
    [container addSubview:root];
    NGPresentationTestDelegate *previous = [NGPresentationTestDelegate new]; root.UIDelegate = previous;
    NSCAssert(NGPresentationCall(root, @"preparePresentation", @{@"id": @"bad/id"})[@"error"], @"Presentation identifiers reject URL delimiters");
    NSCAssert([NGPresentationCall(root, @"preparePresentation", @{@"id": @"one"})[@"ready"] boolValue], @"Preparation reserves a live presentation");
    NGPresentationOwner *owner = NGPresentations(root, NO);
    NSCAssert(root.UIDelegate == owner && owner.previousDelegate == previous, @"The public forwarding delegate retains Wry's delegate");
    NSCAssert(root.configuration.preferences.javaScriptCanOpenWindowsAutomatically, @"Only an armed presentation enables programmatic window creation");
    __block BOOL completed = NO;
    // These opaque protocol arguments are unused; WebKit alone constructs their real instances.
    WKWindowFeatures *features = (WKWindowFeatures *)[NSObject new];
    [root.UIDelegate webView:root runJavaScriptAlertPanelWithMessage:@"forward" initiatedByFrame:(WKFrameInfo *)[NSObject new] completionHandler:^{ completed = YES; }];
    NSCAssert(completed && previous.alerts == 1, @"Unrelated delegate selectors still reach the original delegate");
    WKNavigationAction *unarmed = presentationAction(@"about:blank#native-glass-unarmed");
    NSCAssert(![owner webView:root createWebViewWithConfiguration:configuration forNavigationAction:unarmed windowFeatures:features] && previous.ordinaryWindows == 0, @"Unarmed internal windows never reach the ordinary window policy");
    WKWebView *child = [owner webView:root createWebViewWithConfiguration:configuration forNavigationAction:presentationAction(@"about:blank#native-glass-one") windowFeatures:features];
    NGPresentationHost *host = owner.presentations[@"one"].host;
    NSCAssert(child && child == NGPresentationWebView(root, @"one") && host.hidden && host.superview == container, @"A new child is retained but hidden until its document is ready");
    NSCAssert(!root.configuration.preferences.javaScriptCanOpenWindowsAutomatically, @"Consuming the reservation restores Wry's popup preference immediately");
    [owner webView:root createWebViewWithConfiguration:configuration forNavigationAction:presentationAction(@"https://example.com") windowFeatures:features];
    NSCAssert(previous.ordinaryWindows == 1, @"Ordinary windows retain the existing delegate policy");
    for (NSString *url in @[@"about:blank#native-glass-one", @"about:blank", @"https://example.com"]) {
        __block WKNavigationActionPolicy policy = WKNavigationActionPolicyAllow;
        [owner webView:child decidePolicyForNavigationAction:presentationAction(url) decisionHandler:^(WKNavigationActionPolicy next) { policy = next; }];
        NSCAssert(policy == WKNavigationActionPolicyCancel, @"Creation marker and subsequent navigations cannot replace the initial blank document already captured by React");
    }
    NSCAssert([NGPresentationCall(root, @"showPresentation", @{@"id": @"one"})[@"shown"] boolValue] && !host.hidden, @"Ready documents become visible without a system modal dimmer");
    NSDictionary *viewport = @{@"x":@0,@"y":@0,@"width":@800,@"height":@600};
    NSDictionary *item = @{@"id":@"action", @"title":@"Action", @"frame":@{@"x":@0,@"y":@0,@"width":@80,@"height":@40}};
    NSMutableDictionary *model = [@{@"id":@"child-control", @"presentation":@"buttons", @"presentationId":@"one", @"compact":@YES, @"visible":@YES, @"frame":@{@"x":@20,@"y":@20,@"width":@80,@"height":@40}, @"viewport":viewport, @"items":@[item]} mutableCopy];
    NSCAssert(!presentationBridge(root, model)[@"error"], @"The bridge accepts an owned child presentation");
    NSMutableDictionary *registry = objc_getAssociatedObject(root, &registryKey);
    NGSurface *surface = registry[@"child-control"];
    NSButton *button = surface.buttons[@"action"];
    NSCAssert(surface.webview == child && surface.clip.superview == host && !objc_getAssociatedObject(child, &registryKey), @"Child controls use child geometry but retain the root registry and callback owner");
    NSCAssert([host.subviews indexOfObject:surface.clip] > [host.subviews indexOfObject:child], @"Native sheet controls stay above their own live web content");
    NGPresentationCall(root, @"updatePresentation", @{@"id":@"one", @"sequence":@1, @"viewport":viewport, @"frame":@{@"x":@10,@"y":@20,@"width":@400,@"height":@300}, @"radius":@30, @"dark":@NO, @"visible":@YES, @"material":@YES});
    NSCAssert(!host.material.hidden && host.material.maskImage && !host.layer.mask && !surface.host.layer.mask, @"Material and webview masks never affect an ancestor of native glass controls");
    NSImage *mask = host.material.maskImage;
    NGPresentationCall(root, @"updatePresentation", @{@"id":@"one", @"sequence":@3, @"viewport":viewport, @"frame":@{@"x":@50,@"y":@20,@"width":@400,@"height":@300}, @"radius":@30, @"dark":@NO, @"visible":@YES, @"material":@YES});
    NSCAssert(host.material.maskImage == mask && surface.buttons[@"action"] == button, @"Translation reuses both the material mask and native control");
    NSCAssert([host.subviews indexOfObject:host.scrim] < [host.subviews indexOfObject:host.material] && [host.subviews indexOfObject:host.material] < [host.subviews indexOfObject:child], @"Dimming is an independent sibling below the material and live content");
    NSDictionary *latest = host.geometry;
    for (NSNumber *sequence in @[@2, @3]) {
        NSDictionary *reply = NGPresentationCall(root, @"updatePresentation", @{@"id":@"one", @"sequence":sequence, @"viewport":viewport, @"frame":@{@"x":@5,@"y":@20,@"width":@100,@"height":@100}, @"radius":@5, @"dark":@YES, @"visible":@NO, @"material":@NO});
        NSCAssert([reply[@"stale"] boolValue] && host.geometry == latest && host.material.frame.origin.x == 50 && !host.material.hidden && host.material.maskImage == mask, @"Older or duplicate updates cannot roll back geometry, material or appearance");
    }
    NSCAssert(NGPresentationCall(root, @"updatePresentation", @{@"id":@"one", @"sequence":@0})[@"error"], @"A presentation update requires a positive sequence");
    NSCAssert(child.layer.mask == host.webMask && !surface.clip.layer.mask && !surface.host.layer.mask && !host.layer.mask, @"Only the owned WK compositor plane receives the surface mask");
    NSCAssert(CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(100, 60), NO) && !CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(50, 20), NO) && !CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(0, 0), NO), @"The opaque page is limited to its rounded surface");
    NSCAssert(CGRectEqualToRect(child.frame, host.bounds), @"Masking preserves the complete CSS viewport and input coordinate space");
    NSArray *regions = @[@{@"frame":@{@"x":@600,@"y":@100,@"width":@100,@"height":@100}, @"radius":@12}];
    NSMutableDictionary *update = [@{@"id":@"one", @"sequence":@4, @"viewport":viewport, @"frame":@{@"x":@50,@"y":@20,@"width":@400,@"height":@300}, @"radius":@30, @"dark":@NO, @"visible":@YES, @"material":@NO, @"regions":regions} mutableCopy];
    NGPresentationCall(root, @"updatePresentation", update);
    NSCAssert(host.material.hidden && CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(650, 150), NO) && !CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(600, 100), NO), @"Additional popup regions remain visible outside the sheet even without material");
    CGPathRef path = CGPathRetain(host.webMask.path);
    update[@"sequence"] = @5; update[@"dark"] = @YES; update[@"backdropOpacity"] = @0.14;
    NGPresentationCall(root, @"updatePresentation", update);
    [host placeMaterial];
    NSCAssert(host.webMask.path == path && surface.buttons[@"action"] == button, @"Unchanged geometry reuses the exact mask path and native control");
    NSCAssert(fabs(host.scrim.layer.opacity - 0.14) < 0.001 && (!host.layer || host.layer.opacity == 1) && (!surface.host.layer || surface.host.layer.opacity == 1), @"The scrim darkens only the background, never the glass controls' ancestors");
    CGPathRelease(path);
    update[@"sequence"] = @6;
    update[@"viewport"] = @{@"x":@10,@"y":@20,@"width":@400,@"height":@300};
    update[@"frame"] = @{@"x":@20,@"y":@30,@"width":@50,@"height":@50};
    update[@"radius"] = @10;
    update[@"regions"] = @[@{@"frame":@{@"x":@200,@"y":@120,@"width":@50,@"height":@40}, @"radius":@5}];
    NGPresentationCall(root, @"updatePresentation", update);
    NSCAssert(CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(70, 70), NO) && CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(430, 240), NO) && !CGPathContainsPoint(host.webMask.path, NULL, CGPointMake(210, 140), NO), @"Primary and popup regions use the same viewport scale and offset");
    update[@"sequence"] = @7; update[@"visible"] = @NO;
    NGPresentationCall(root, @"updatePresentation", update);
    NSCAssert(host.scrim.layer.opacity == 0, @"Hidden presentations remove their dimming too");
    NSCAssert(CGPathIsEmpty(host.webMask.path), @"An invisible presentation exposes no opaque WK pixels");
    NSMutableArray *tooMany = [NSMutableArray new];
    for (NSUInteger i = 0; i < 65; i++) [tooMany addObject:regions.firstObject];
    for (id invalid in @[@"wrong type", @[@{}], @[@{@"frame":@{@"x":@0,@"y":@0,@"width":@(-1),@"height":@10}, @"radius":@0}], tooMany]) {
        update[@"sequence"] = @8; update[@"regions"] = invalid;
        NSCAssert(NGPresentationCall(root, @"updatePresentation", update)[@"error"] && owner.presentations[@"one"].sequence == 7, @"Invalid or excessive regions cannot change the existing mask or advance its sequence");
    }
    CGRect originalFrame = child.frame, originalBounds = child.bounds;
    child.frame = CGRectMake(15, 100, 600, 400);
    child.bounds = CGRectMake(0, 25, 600, 400);
    NSDictionary *keyboard = @{@"id":@"one", @"sequence":@8, @"viewport":@{@"x":@0,@"y":@150,@"width":@300,@"height":@200}, @"frame":@{@"x":@20,@"y":@200,@"width":@200,@"height":@100}, @"radius":@12, @"dark":@NO, @"visible":@YES, @"material":@YES};
    NSCAssert(!NGPresentationCall(root, @"updatePresentation", keyboard)[@"error"], @"Keyboard geometry is accepted");
    NSCAssert(CGRectEqualToRect(host.material.frame, [surface hostFrame:keyboard]) && CGRectEqualToRect(host.material.frame, CGRectMake(55, 200, 400, 200)), @"Material and native controls share viewport offset, WK scale and child-to-host conversion during keyboard pan");
    NSCAssert(CGRectEqualToRect(host.webMask.bounds, child.bounds), @"The owned WK mask follows the same nonzero local bounds origin");
    child.frame = originalFrame; child.bounds = originalBounds;
    NGPresentationCall(root, @"preparePresentation", @{@"id":@"two"});
    [owner webView:root createWebViewWithConfiguration:configuration forNavigationAction:presentationAction(@"about:blank#native-glass-two") windowFeatures:features];
    NSCAssert([container.subviews indexOfObject:owner.presentations[@"two"].host] > [container.subviews indexOfObject:host], @"A later presentation covers earlier native controls naturally");
    NGPresentationCall(root, @"closePresentation", @{@"id":@"one"});
    NSCAssert(!host.superview && !surface.clip.superview && !registry[@"child-control"] && NGPresentationWebView(root, @"two"), @"Closing a host disposes only its controls");
    model[@"presentationId"] = @"missing";
    NSCAssert(presentationBridge(root, model)[@"error"], @"Unknown presentation IDs cannot fall through to page controls");
    [owner webViewWebContentProcessDidTerminate:NGPresentationWebView(root, @"two")];
    NSCAssert(!NGPresentationWebView(root, @"two") && root.scripts.count == 1 && [root.scripts.lastObject containsString:@"native-glass:presentation-closed"] && [root.scripts.lastObject containsString:@"two"], @"A failed child informs the parent document and removes its host");
    NGPresentationCall(root, @"preparePresentation", @{@"id":@"three"});
    [owner webView:root createWebViewWithConfiguration:configuration forNavigationAction:presentationAction(@"about:blank#native-glass-three") windowFeatures:features];
    native_glass_reset((__bridge void *)root);
    NSCAssert(root.UIDelegate == previous && !root.configuration.preferences.javaScriptCanOpenWindowsAutomatically && container.subviews.count == 1, @"Reset removes children and restores original public delegate and popup preference");
}
