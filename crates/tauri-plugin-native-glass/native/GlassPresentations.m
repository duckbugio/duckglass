// Live web presentations are separate compositor planes, above the controls they cover.
static char presentationOwnerKey;
#if !TARGET_OS_OSX
static void NGResetMenuInteraction(WKWebView *webview);
#endif

@interface NGPresentationHost : NGView
@property(nonatomic, strong) WKWebView *webview;
@property(nonatomic, strong) NGView *scrim;
@property(nonatomic, copy) NSDictionary *geometry;
@property(nonatomic) CGSize maskSize;
@property(nonatomic) CGFloat maskRadius;
#if TARGET_OS_OSX
@property(nonatomic, strong) NSVisualEffectView *material;
@property(nonatomic, strong) CAShapeLayer *webMask;
@property(nonatomic, copy) NSDictionary *webMaskGeometry;
#else
@property(nonatomic, strong) UIVisualEffectView *material;
@property(nonatomic) BOOL usesSheetLayout;
#endif
- (void)placeMaterial;
@end

@implementation NGPresentationHost
#if TARGET_OS_OSX
- (BOOL)isFlipped { return YES; }
- (BOOL)isOpaque { return NO; }
- (void)layout { [super layout]; [self placeMaterial]; }
- (NSView *)hitTest:(NSPoint)point {
    NSView *hit = [super hitTest:point];
    return hit == self || hit == self.material || hit == self.scrim ? nil : hit;
}
#else
- (void)layoutSubviews { [super layoutSubviews]; [self placeMaterial]; }
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event {
    UIView *hit = [super hitTest:point withEvent:event];
    return hit == self || hit == self.material || hit == self.scrim ? nil : hit;
}
#endif
- (void)placeMaterial {
#if !TARGET_OS_OSX
    if (self.usesSheetLayout) return;
#endif
    NSDictionary *value = self.geometry;
    [CATransaction begin]; [CATransaction setDisableActions:YES];
    self.scrim.frame = self.bounds;
    self.scrim.layer.backgroundColor = CGColorGetConstantColor(kCGColorBlack);
    self.scrim.layer.opacity = [value[@"visible"] boolValue] ? MIN(1, MAX(0, [value[@"backdropOpacity"] doubleValue])) : 0;
    [CATransaction commit];
    self.material.hidden = ![value[@"material"] boolValue] || ![value[@"visible"] boolValue];
    CGRect viewport = NGRect(value[@"viewport"]);
    CGFloat scale = viewport.size.width > 0 ? self.webview.bounds.size.width / viewport.size.width : 1;
    CGRect frame = NGWebViewRect(self.webview, NGRect(value[@"frame"]), viewport);
    CGFloat radius = MIN(MAX(0, [value[@"radius"] doubleValue] * scale), MIN(frame.size.width, frame.size.height) / 2);
#if TARGET_OS_OSX
    // macOS has no public transparent WebPage background. Clip only the owned WK plane;
    // glass controls and the material are siblings and never inherit this mask.
    NSDictionary *geometry = @{
        @"frame": [NSValue valueWithRect:frame], @"radius": @(radius),
        @"viewport": value[@"viewport"] ?: @{}, @"bounds": [NSValue valueWithRect:self.webview.bounds],
        @"visible": @([value[@"visible"] boolValue]), @"regions": value[@"regions"] ?: @[]
    };
    if (![self.webMaskGeometry isEqual:geometry]) {
        CGMutablePathRef path = CGPathCreateMutable();
        if ([value[@"visible"] boolValue]) {
            if (!CGRectIsEmpty(frame)) CGPathAddRoundedRect(path, NULL, frame, radius, radius);
            for (NSDictionary *region in value[@"regions"]) {
                CGRect rect = NGWebViewRect(self.webview, NGRect(region[@"frame"]), viewport);
                CGFloat corner = MIN(MAX(0, [region[@"radius"] doubleValue] * scale), MIN(rect.size.width, rect.size.height) / 2);
                if (!CGRectIsEmpty(rect)) CGPathAddRoundedRect(path, NULL, rect, corner, corner);
            }
        }
        [CATransaction begin]; [CATransaction setDisableActions:YES];
        self.webMask.frame = self.webview.bounds;
        self.webMask.bounds = self.webview.bounds;
        self.webMask.path = path;
        [CATransaction commit];
        CGPathRelease(path);
        self.webMaskGeometry = geometry;
    }
#endif
    if (CGRectIsEmpty(frame)) self.material.hidden = YES;
    if (self.material.hidden) return;
    [CATransaction begin]; [CATransaction setDisableActions:YES];
    self.material.frame = [self convertRect:frame fromView:self.webview];
    BOOL newMask = !CGSizeEqualToSize(self.maskSize, frame.size) || self.maskRadius != radius;
#if TARGET_OS_OSX
    self.material.appearance = [NSAppearance appearanceNamed:[value[@"dark"] boolValue] ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
    // NSVisualEffectView's public material mask never masks an ancestor of native controls.
    NSSize size = frame.size;
    if (newMask) self.material.maskImage = [NSImage imageWithSize:size flipped:NO drawingHandler:^BOOL(NSRect bounds) {
        [NSColor.blackColor setFill];
        [[NSBezierPath bezierPathWithRoundedRect:bounds xRadius:radius yRadius:radius] fill];
        return YES;
    }];
#else
    self.material.overrideUserInterfaceStyle = [value[@"dark"] boolValue] ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
    // UIKit forwards a direct effect-view mask to its renderers; an ancestor mask breaks glass.
    if (newMask) {
        UIView *mask = [[UIView alloc] initWithFrame:self.material.bounds];
        mask.backgroundColor = UIColor.blackColor;
        mask.layer.cornerRadius = radius;
        self.material.maskView = mask;
    }
#endif
    self.maskSize = frame.size; self.maskRadius = radius;
    [CATransaction commit];
}
@end

@interface NGPresentation : NSObject
@property(nonatomic, copy) NSString *identifier;
@property(nonatomic, strong) NGPresentationHost *host;
@property(nonatomic) unsigned long long sequence;
@property(nonatomic, copy) NSDictionary *sheetOptions;
@property(nonatomic, weak) WKWebView *sourceWebview;
@property(nonatomic) CGFloat sheetHeight;
@property(nonatomic) BOOL userDismissed;
#if !TARGET_OS_OSX
@property(nonatomic, strong) id traitRegistration;
#endif
#if TARGET_OS_OSX
@property(nonatomic, strong) NSViewController *controller;
#else
@property(nonatomic, strong) UIViewController *controller;
#endif
@end
@implementation NGPresentation
@end

#if !TARGET_OS_OSX
static void NGApplySheetDetent(NGPresentation *presentation, BOOL large) {
    presentation.host.backgroundColor = large ? UIColor.systemGroupedBackgroundColor : UIColor.clearColor;
    presentation.host.material.hidden = large;
    NSString *detent = large ? @"large" : @"compact";
    [presentation.host.webview evaluateJavaScript:[NSString stringWithFormat:@"document.documentElement.dataset.nativeSheetDetent = '%@'", detent] completionHandler:nil];
}

// The width class of the window, not the device: an iPad in a narrow window and a closed
// foldable are compact, an open foldable is regular.
static BOOL NGIsWideSheet(NGPresentation *presentation) {
    return presentation.sourceWebview.traitCollection.horizontalSizeClass == UIUserInterfaceSizeClassRegular;
}

// A short sheet on a wide screen takes the system form width; page sizing is for long content.
// A narrow window drops both, so a sheet folded from a wide screen fills it again.
static void NGConfigureSheetSize(NGPresentation *presentation) {
    if (@available(iOS 17.0, *)) {
        BOOL wide = NGIsWideSheet(presentation);
        BOOL large = [presentation.sheetOptions[@"mode"] isEqual:@"large"];
        presentation.controller.sheetPresentationController.prefersPageSizing = wide && large;
        presentation.controller.preferredContentSize = wide && !large ? CGSizeMake(540, MAX(100, presentation.sheetHeight)) : CGSizeZero;
    }
}

static void NGConfigureSheetDetents(NGPresentation *presentation, BOOL animated) {
    UISheetPresentationController *sheet = presentation.controller.sheetPresentationController;
    BOOL largeOnly = [presentation.sheetOptions[@"mode"] isEqual:@"large"];
    // A wide screen shows a centered form of its content's height; a second detent would dock it.
    BOOL expandable = [presentation.sheetOptions[@"expandable"] boolValue] && !NGIsWideSheet(presentation);
    NSString *compactID = @"duckbug-compact";
    UISheetPresentationControllerDetent *large = UISheetPresentationControllerDetent.largeDetent;
    UISheetPresentationControllerDetent *compact = nil;
    if (@available(iOS 16.0, *)) {
        if (!largeOnly) {
            __weak NGPresentation *weakPresentation = presentation;
            compact = [UISheetPresentationControllerDetent customDetentWithIdentifier:compactID resolver:^CGFloat(id<UISheetPresentationControllerDetentResolutionContext> context) {
                // Keep enough room between the two detents for a native expansion gesture.
                CGFloat maximum = context.maximumDetentValue * (expandable ? 0.6 : 1);
                NGPresentation *current = weakPresentation;
                // The web measurement includes the bottom safe area. UIKit adds it to the detent.
                CGFloat contentHeight = current.sheetHeight - current.host.safeAreaInsets.bottom;
                return MIN(maximum, MAX(100, contentHeight));
            }];
        }
    }
    NSArray<UISheetPresentationControllerDetent *> *detents = compact
        ? (expandable ? @[compact, large] : @[compact])
        : @[large];
    BOOL useLarge = !compact || (expandable && animated &&
        [sheet.selectedDetentIdentifier isEqual:UISheetPresentationControllerDetentIdentifierLarge]);
    UISheetPresentationControllerDetentIdentifier selected = useLarge ? UISheetPresentationControllerDetentIdentifierLarge : compactID;

    void (^configure)(void) = ^{
        NGConfigureSheetSize(presentation);
        sheet.detents = detents;
        sheet.prefersGrabberVisible = compact != nil && expandable;
        if (![selected isEqual:sheet.selectedDetentIdentifier]) sheet.selectedDetentIdentifier = selected;
        NGApplySheetDetent(presentation, useLarge);
    };
    if (animated) [sheet animateChanges:configure];
    else configure();
}
#endif

@interface NGPresentationOwner : NSObject <WKUIDelegate, WKNavigationDelegate
#if !TARGET_OS_OSX
, UISheetPresentationControllerDelegate
#endif
>
@property(nonatomic, weak) WKWebView *root;
@property(nonatomic, strong) id<WKUIDelegate> previousDelegate;
@property(nonatomic) BOOL previousPopupPreference;
@property(nonatomic, strong) NSMutableSet<NSString *> *prepared;
@property(nonatomic, strong) NSMutableDictionary<NSString *, NSDictionary *> *preparedSheets;
@property(nonatomic, strong) NSMutableDictionary<NSString *, NGPresentation *> *presentations;
- (void)close:(NSString *)identifier notify:(BOOL)notify;
@end

@implementation NGPresentationOwner
- (void)dealloc {
    for (NGPresentation *presentation in _presentations.allValues) {
        presentation.host.webview.UIDelegate = nil;
        presentation.host.webview.navigationDelegate = nil;
        [presentation.host removeFromSuperview];
        [presentation.controller removeFromParentViewController];
    }
}
- (BOOL)respondsToSelector:(SEL)selector {
    return [super respondsToSelector:selector] || [self.previousDelegate respondsToSelector:selector];
}
- (id)forwardingTargetForSelector:(SEL)selector {
    return [self.previousDelegate respondsToSelector:selector] ? self.previousDelegate : [super forwardingTargetForSelector:selector];
}
- (NGPresentation *)presentationForWebview:(WKWebView *)webview {
    for (NGPresentation *presentation in self.presentations.allValues) if (presentation.host.webview == webview) return presentation;
    return nil;
}
- (WKWebView *)webView:(WKWebView *)webview createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features {
    NSString *prefix = @"about:blank#native-glass-";
    NSString *url = action.request.URL.absoluteString;
    NSString *identifier = [url hasPrefix:prefix] ? [url substringFromIndex:prefix.length] : nil;
    BOOL ownedSource = webview == self.root || [self presentationForWebview:webview];
    if (!ownedSource || !identifier || ![self.prepared containsObject:identifier]) {
        // An internal request is never handed to Wry's ordinary new-window policy.
        if (webview == self.root && !identifier && (!self.prepared.count || self.previousPopupPreference) && [self.previousDelegate respondsToSelector:_cmd])
            return [self.previousDelegate webView:webview createWebViewWithConfiguration:configuration forNavigationAction:action windowFeatures:features];
        return nil;
    }
    if (!self.root.superview || self.presentations[identifier]) return nil;
    [self.prepared removeObject:identifier];
    if (!self.prepared.count) self.root.configuration.preferences.javaScriptCanOpenWindowsAutomatically = self.previousPopupPreference;
    NGPresentation *presentation = [NGPresentation new];
    presentation.identifier = identifier;
    presentation.sheetOptions = self.preparedSheets[identifier];
    [self.preparedSheets removeObjectForKey:identifier];
    presentation.sourceWebview = webview;
    NGPresentationHost *host = [[NGPresentationHost alloc] initWithFrame:self.root.frame];
    presentation.host = host;
    host.hidden = YES;
    host.translatesAutoresizingMaskIntoConstraints = NO;
#if TARGET_OS_OSX
    host.material = [[NSVisualEffectView alloc] initWithFrame:NSZeroRect];
    host.material.material = NSVisualEffectMaterialSheet;
    host.material.blendingMode = NSVisualEffectBlendingModeWithinWindow;
    host.material.state = NSVisualEffectStateFollowsWindowActiveState;
#else
    host.backgroundColor = UIColor.clearColor;
    host.material = [[UIVisualEffectView alloc] initWithEffect:[UIBlurEffect effectWithStyle:UIBlurEffectStyleSystemMaterial]];
    host.material.userInteractionEnabled = NO;
#endif
    host.scrim = [[NGView alloc] initWithFrame:host.bounds];
#if TARGET_OS_OSX
    host.scrim.wantsLayer = YES;
#else
    host.scrim.userInteractionEnabled = NO;
#endif
    host.scrim.layer.opacity = 0;
    [host addSubview:host.scrim];
    host.material.hidden = YES;
    [host addSubview:host.material];
    host.webview = [[WKWebView alloc] initWithFrame:host.bounds configuration:configuration];
    host.webview.UIDelegate = self;
    host.webview.navigationDelegate = self;
#if TARGET_OS_OSX
    host.webview.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    host.webview.wantsLayer = YES;
    host.webMask = [CAShapeLayer layer];
    host.webMask.fillColor = NSColor.blackColor.CGColor;
    host.webview.layer.mask = host.webMask;
    if (@available(macOS 12.0, *)) host.webview.underPageBackgroundColor = NSColor.clearColor;
#else
    host.webview.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    host.webview.opaque = NO;
    host.webview.backgroundColor = UIColor.clearColor;
    host.webview.scrollView.backgroundColor = UIColor.clearColor;
    host.webview.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    host.webview.scrollView.scrollsToTop = NO;
#endif
    [host addSubview:host.webview];
#if TARGET_OS_OSX
    NSResponder *responder = self.root;
    while (responder && ![responder isKindOfClass:NSViewController.class]) responder = responder.nextResponder;
    if (responder) {
        presentation.controller = [NSViewController new]; presentation.controller.view = host;
        [(NSViewController *)responder addChildViewController:presentation.controller];
    }
#else
    UIResponder *responder = self.root;
    while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
    if (responder) {
        presentation.controller = [UIViewController new]; presentation.controller.view = host;
        [(UIViewController *)responder addChildViewController:presentation.controller];
    }
#endif
    [self.root.superview addSubview:host];
    [NSLayoutConstraint activateConstraints:@[
        [host.leadingAnchor constraintEqualToAnchor:self.root.leadingAnchor],
        [host.trailingAnchor constraintEqualToAnchor:self.root.trailingAnchor],
        [host.topAnchor constraintEqualToAnchor:self.root.topAnchor],
        [host.bottomAnchor constraintEqualToAnchor:self.root.bottomAnchor]
    ]];
#if !TARGET_OS_OSX
    [presentation.controller didMoveToParentViewController:(UIViewController *)responder];
#endif
    self.presentations[identifier] = presentation;
    return host.webview;
}
- (void)webView:(WKWebView *)webview decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    (void)webview; (void)action;
    // window.open already exposes the inherited initial blank document to React. Even the
    // marker URL can replace that document asynchronously; it identifies creation only.
    decisionHandler(WKNavigationActionPolicyCancel);
}
#if !TARGET_OS_OSX
- (void)sheetPresentationControllerDidChangeSelectedDetentIdentifier:(UISheetPresentationController *)sheet {
    for (NGPresentation *presentation in self.presentations.allValues) {
        if (presentation.controller != sheet.presentedViewController) continue;
        NGApplySheetDetent(presentation, [sheet.selectedDetentIdentifier isEqual:UISheetPresentationControllerDetentIdentifierLarge]);
        return;
    }
}
- (void)presentationControllerDidAttemptToDismiss:(UIPresentationController *)controller {
    for (NGPresentation *presentation in self.presentations.allValues) {
        if (presentation.controller != controller.presentedViewController || ![presentation.sheetOptions[@"dismissible"] boolValue]) continue;
        NSData *data = [NSJSONSerialization dataWithJSONObject:@{@"id": presentation.identifier} options:0 error:nil];
        NSString *detail = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        [self.root evaluateJavaScript:[NSString stringWithFormat:@"window.dispatchEvent(new CustomEvent('native-glass:sheet-dismiss-requested',{detail:%@}))", detail] completionHandler:nil];
        return;
    }
}
- (void)presentationControllerDidDismiss:(UIPresentationController *)controller {
    for (NGPresentation *presentation in self.presentations.allValues) {
        if (presentation.controller == controller.presentedViewController) { presentation.userDismissed = YES; [self close:presentation.identifier notify:YES]; return; }
    }
}
#endif
- (void)webViewDidClose:(WKWebView *)webview {
    NGPresentation *presentation = [self presentationForWebview:webview];
    if (presentation) [self close:presentation.identifier notify:YES];
    else if ([self.previousDelegate respondsToSelector:_cmd]) [self.previousDelegate webViewDidClose:webview];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webview {
    NGPresentation *presentation = [self presentationForWebview:webview];
    if (presentation) [self close:presentation.identifier notify:YES];
}
- (void)close:(NSString *)identifier notify:(BOOL)notify {
    [self.prepared removeObject:identifier];
    [self.preparedSheets removeObjectForKey:identifier];
    if (!self.prepared.count) self.root.configuration.preferences.javaScriptCanOpenWindowsAutomatically = self.previousPopupPreference;
    NGPresentation *presentation = self.presentations[identifier];
    if (!presentation) return;
    NSMutableArray<NSString *> *descendants = [NSMutableArray array];
#if !TARGET_OS_OSX
    for (NGPresentation *nested in self.presentations.allValues.copy) {
        if (nested == presentation) continue;
        UIViewController *ancestor = nested.controller.presentingViewController;
        while (ancestor && ancestor != presentation.controller) ancestor = ancestor.presentingViewController;
        if (ancestor == presentation.controller) [descendants addObject:nested.identifier];
    }
#endif
    [self.presentations removeObjectForKey:identifier];
#if !TARGET_OS_OSX
    // A field still editing when its sheet leaves takes the keyboard (or, with a hardware
    // keyboard, its 68pt shortcut bar) away without a final notification. WebKit keeps the last
    // reported frame and every page below keeps a visual viewport cut short by it.
    [presentation.host endEditing:YES];
    if (@available(iOS 17.0, *)) if (presentation.traitRegistration) [presentation.sourceWebview unregisterForTraitChanges:presentation.traitRegistration];
    presentation.traitRegistration = nil;
#endif
    void (^finish)(void) = ^{
        for (NSString *nestedID in descendants) [self close:nestedID notify:YES];
        WKWebView *child = presentation.host.webview;
        NSMutableDictionary *registry = objc_getAssociatedObject(self.root, &registryKey);
        for (NSString *key in registry.allKeys) {
            NGSurface *surface = registry[key];
            if (surface.webview == child) { [surface dispose]; [registry removeObjectForKey:key]; }
        }
        [child stopLoading]; child.UIDelegate = nil; child.navigationDelegate = nil;
#if !TARGET_OS_OSX
        NGResetMenuInteraction(child);
        if (presentation.controller.presentedViewController) [presentation.controller dismissViewControllerAnimated:NO completion:nil];
        if (presentation.controller.parentViewController) [presentation.controller willMoveToParentViewController:nil];
#endif
        [presentation.host removeFromSuperview];
        [presentation.controller removeFromParentViewController];
        if (notify || presentation.sheetOptions) {
            NSString *event = notify ? @"native-glass:presentation-closed" : @"native-glass:presentation-dismissed";
            NSData *data = [NSJSONSerialization dataWithJSONObject:@{@"id": identifier, @"userDismissed": @(presentation.userDismissed)} options:0 error:nil];
            NSString *detail = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
            [self.root evaluateJavaScript:[NSString stringWithFormat:@"window.dispatchEvent(new CustomEvent('%@',{detail:%@}))", event, detail] completionHandler:nil];
        }
    };
#if !TARGET_OS_OSX
    if (presentation.sheetOptions && presentation.controller.presentingViewController && !presentation.userDismissed) {
        UIViewController *controller = presentation.controller;
        void (^dismiss)(void) = ^{
            UIViewController *presenter = controller.presentingViewController;
            BOOL animated = !notify && ![presentation.sheetOptions[@"fullScreen"] boolValue];
            if (presenter) [presenter dismissViewControllerAnimated:animated completion:finish];
            else finish();
        };
        id<UIViewControllerTransitionCoordinator> transition = controller.transitionCoordinator;
        BOOL queued = (controller.isBeingPresented || controller.isBeingDismissed) && transition && [transition animateAlongsideTransition:nil completion:^(__unused id<UIViewControllerTransitionCoordinatorContext> context) { dismiss(); }];
        if (!queued) dismiss();
        return;
    }
#endif
    finish();
}
@end

static NGPresentationOwner *NGPresentations(WKWebView *root, BOOL create) {
    NGPresentationOwner *owner = objc_getAssociatedObject(root, &presentationOwnerKey);
    if (!owner && create) {
        owner = [NGPresentationOwner new]; owner.root = root;
        owner.previousDelegate = root.UIDelegate;
        owner.previousPopupPreference = root.configuration.preferences.javaScriptCanOpenWindowsAutomatically;
        owner.prepared = [NSMutableSet new]; owner.preparedSheets = [NSMutableDictionary new]; owner.presentations = [NSMutableDictionary new];
        objc_setAssociatedObject(root, &presentationOwnerKey, owner, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        root.UIDelegate = owner;
    }
    return owner;
}

static WKWebView *NGPresentationWebView(WKWebView *root, id identifier) {
    if (!identifier || identifier == NSNull.null) return root;
    if (![identifier isKindOfClass:NSString.class]) return nil;
    return NGPresentations(root, NO).presentations[identifier].host.webview;
}

static NSDictionary *NGPresentationCall(WKWebView *root, NSString *operation, NSDictionary *value) {
    NSString *identifier = value[@"id"];
    NSCharacterSet *valid = [NSCharacterSet characterSetWithCharactersInString:@"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"];
    if (![identifier isKindOfClass:NSString.class] || !identifier.length || identifier.length > 128 || [identifier rangeOfCharacterFromSet:valid.invertedSet].location != NSNotFound)
        return @{ @"error": @"Invalid native presentation identifier" };
    NGPresentationOwner *owner = NGPresentations(root, [operation isEqual:@"preparePresentation"]);
    if ([operation isEqual:@"closePresentation"]) { [owner close:identifier notify:NO]; return @{ @"closed": @YES }; }
    if ([operation isEqual:@"preparePresentation"]) {
        if (!root.superview || owner.presentations[identifier]) return @{ @"error": @"Native presentation is unavailable or already open" };
        [owner.prepared addObject:identifier];
#if !TARGET_OS_OSX
        if ([value[@"sheet"] isKindOfClass:NSDictionary.class]) owner.preparedSheets[identifier] = value[@"sheet"];
#endif
        root.configuration.preferences.javaScriptCanOpenWindowsAutomatically = YES;
        return @{ @"ready": @YES };
    }
    NGPresentation *presentation = owner.presentations[identifier];
    if (!presentation) return @{ @"error": @"Native presentation has not opened" };
#if !TARGET_OS_OSX
    // Where the presentation's page is in the window, so a page can map a point in it onto
    // another (a viewer flying out of a thumbnail inside a sheet).
    if ([operation isEqual:@"framePresentation"]) {
        WKWebView *webview = presentation.host.webview;
        CGRect frame = webview.window ? [webview convertRect:webview.bounds toView:nil] : CGRectNull;
        if (CGRectIsNull(frame)) return @{ @"error": @"Native presentation is not on screen" };
        return @{ @"x": @(frame.origin.x), @"y": @(frame.origin.y), @"width": @(frame.size.width), @"height": @(frame.size.height) };
    }
#endif
    if ([operation isEqual:@"showPresentation"]) {
#if !TARGET_OS_OSX
        // Over everything, sheets included, with no system transition: the page animates
        // itself (the media viewer's zoom out of its thumbnail).
        if ([presentation.sheetOptions[@"fullScreen"] boolValue]) {
            UIViewController *controller = presentation.controller;
            UIResponder *responder = presentation.sourceWebview;
            while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
            UIViewController *presenter = (UIViewController *)responder;
            while (presenter.presentedViewController) presenter = presenter.presentedViewController;
            if (!presenter || presenter.isBeingPresented || presenter.isBeingDismissed) return @{ @"error": @"Native presenter is unavailable" };
            [controller willMoveToParentViewController:nil];
            [presentation.host removeFromSuperview];
            [controller removeFromParentViewController];
            presentation.host.translatesAutoresizingMaskIntoConstraints = YES;
            controller.modalPresentationStyle = UIModalPresentationOverFullScreen;
            controller.modalPresentationCapturesStatusBarAppearance = NO;
            controller.modalInPresentation = YES;
            presentation.host.webview.underPageBackgroundColor = UIColor.clearColor;
            presentation.host.usesSheetLayout = YES;
            presentation.host.material.hidden = YES;
            presentation.host.hidden = NO;
            [presenter presentViewController:controller animated:NO completion:nil];
            if (!controller.presentingViewController) return @{ @"error": @"UIKit rejected the full-screen presentation" };
            return @{ @"shown": @YES };
        }
        if (presentation.sheetOptions) {
            UIViewController *controller = presentation.controller;
            UIResponder *responder = presentation.sourceWebview;
            while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
            UIViewController *presenter = (UIViewController *)responder;
            while (presenter.presentedViewController) presenter = presenter.presentedViewController;
            if (!presenter || presenter.isBeingPresented || presenter.isBeingDismissed) return @{ @"error": @"Native sheet presenter is unavailable" };
            [controller willMoveToParentViewController:nil];
            [presentation.host removeFromSuperview];
            [controller removeFromParentViewController];
            presentation.host.translatesAutoresizingMaskIntoConstraints = YES;
            controller.modalPresentationStyle = UIModalPresentationPageSheet;
            presentation.host.webview.underPageBackgroundColor = UIColor.clearColor;
            presentation.host.usesSheetLayout = YES;
            // Keep the system glass in the presented view, below the live web content.
            UIVisualEffectView *material = presentation.host.material;
            material.frame = presentation.host.bounds;
            material.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
            if (@available(iOS 26.0, *)) {
                // Regular glass lets a footer action or the dock beneath glow through as coloured
                // blobs. The sheet's own background tint covers what is under it; the edge stays glass.
                UIGlassEffect *glass = [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];
                // The grouped background of the tall sheet: groups are light cards on it at any height.
                glass.tintColor = [UIColor.systemGroupedBackgroundColor colorWithAlphaComponent:0.86];
                material.effect = glass;
            }
            // Guarded forms request React's close decision before UIKit removes the sheet.
            controller.modalInPresentation = ![presentation.sheetOptions[@"dismissible"] boolValue] || [presentation.sheetOptions[@"controlled"] boolValue];
            controller.sheetPresentationController.delegate = owner;
            NGConfigureSheetDetents(presentation, NO);
            // Folding a foldable or resizing a window changes the width class under an open
            // sheet: its size and detents follow, as they would for a sheet opened there.
            if (@available(iOS 17.0, *)) {
                NSMutableArray<UITrait> *traits = [NSMutableArray arrayWithObject:UITraitHorizontalSizeClass.class];
                if (@available(iOS 27.1, *)) [traits addObjectsFromArray:UITraitCollection.systemTraitsAffectingVerticalBarEdge];
                __weak NGPresentation *weakPresentation = presentation;
                presentation.traitRegistration = [presentation.sourceWebview registerForTraitChanges:traits withHandler:^(__unused id<UITraitEnvironment> environment, __unused UITraitCollection *previous) {
                    NGPresentation *current = weakPresentation;
                    if (!current.host.usesSheetLayout || !current.controller.presentingViewController) return;
                    NGConfigureSheetDetents(current, YES);
                }];
            }
            presentation.host.hidden = NO;
            [presenter presentViewController:controller animated:YES completion:nil];
            if (!controller.presentingViewController) return @{ @"error": @"UIKit rejected native sheet presentation" };
            return @{ @"shown": @YES };
        }
#endif
        presentation.host.hidden = NO; return @{ @"shown": @YES };
    }
    if ([operation isEqual:@"updatePresentation"]) {
        NSNumber *number = value[@"sequence"];
        unsigned long long sequence = [number isKindOfClass:NSNumber.class] ? number.unsignedLongLongValue : 0;
        if (!sequence || number.doubleValue < 1) return @{ @"error": @"Invalid native presentation sequence" };
        if (sequence <= presentation.sequence) return @{ @"updated": @YES, @"stale": @YES };
        CGRect frame = NGRect(value[@"frame"]), viewport = NGRect(value[@"viewport"]);
        CGFloat radius = [value[@"radius"] doubleValue];
        if (!isfinite(frame.origin.x) || !isfinite(frame.origin.y) || !isfinite(frame.size.width) || !isfinite(frame.size.height) || frame.size.width < 0 || frame.size.height < 0 ||
            !isfinite(viewport.origin.x) || !isfinite(viewport.origin.y) || !isfinite(viewport.size.width) || !isfinite(viewport.size.height) || viewport.size.width <= 0 || viewport.size.height <= 0 || !isfinite(radius) || radius < 0)
            return @{ @"error": @"Invalid native presentation geometry" };
        id regions = value[@"regions"];
        if (regions && (![regions isKindOfClass:NSArray.class] || [regions count] > 64))
            return @{ @"error": @"Invalid native presentation regions" };
        for (id region in regions) {
            if (![region isKindOfClass:NSDictionary.class] || ![region[@"frame"] isKindOfClass:NSDictionary.class] || ![region[@"radius"] isKindOfClass:NSNumber.class])
                return @{ @"error": @"Invalid native presentation region" };
            NSDictionary *bounds = region[@"frame"];
            for (NSString *key in @[@"x", @"y", @"width", @"height"])
                if (![bounds[key] isKindOfClass:NSNumber.class] || !isfinite([bounds[key] doubleValue])) return @{ @"error": @"Invalid native presentation region frame" };
            if ([bounds[@"width"] doubleValue] < 0 || [bounds[@"height"] doubleValue] < 0 || !isfinite([region[@"radius"] doubleValue]) || [region[@"radius"] doubleValue] < 0)
                return @{ @"error": @"Invalid native presentation region geometry" };
        }
#if !TARGET_OS_OSX
        if (presentation.sheetOptions) {
            presentation.controller.overrideUserInterfaceStyle = [value[@"dark"] boolValue] ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
            BOOL detentsChanged = NO;
            if ([value[@"sheet"] isKindOfClass:NSDictionary.class]) {
                NSDictionary *previous = presentation.sheetOptions;
                NSDictionary *next = value[@"sheet"];
                detentsChanged = [previous[@"mode"] isEqual:@"large"] != [next[@"mode"] isEqual:@"large"] ||
                    [previous[@"expandable"] boolValue] != [next[@"expandable"] boolValue];
                presentation.sheetOptions = next;
                presentation.controller.modalInPresentation = ![next[@"dismissible"] boolValue] || [next[@"controlled"] boolValue];
            }
            CGFloat height = [value[@"contentHeight"] isKindOfClass:NSNumber.class] ? [value[@"contentHeight"] doubleValue] : frame.size.height;
            BOOL heightChanged = ![presentation.sheetOptions[@"mode"] isEqual:@"large"] &&
                isfinite(height) && height > 0 && fabs(presentation.sheetHeight - height) > 1;
            if (heightChanged) presentation.sheetHeight = height;
            if (presentation.host.usesSheetLayout && ![presentation.sheetOptions[@"fullScreen"] boolValue]) {
                if (detentsChanged) NGConfigureSheetDetents(presentation, YES);
                else if (heightChanged) {
                    NGConfigureSheetSize(presentation);
                    if (@available(iOS 16.0, *)) [presentation.controller.sheetPresentationController invalidateDetents];
                }
            }
            presentation.sequence = sequence;
            return @{ @"updated": @YES };
        }
#endif
        presentation.host.geometry = value;
        [presentation.host placeMaterial];
        presentation.sequence = sequence;
        return @{ @"updated": @YES };
    }
    return @{ @"error": @"Unknown native presentation operation" };
}

static void NGResetPresentations(WKWebView *root) {
    NGPresentationOwner *owner = NGPresentations(root, NO);
    if (!owner) return;
    for (NSString *identifier in owner.presentations.allKeys) [owner close:identifier notify:NO];
    if (root.UIDelegate == owner) root.UIDelegate = owner.previousDelegate;
    root.configuration.preferences.javaScriptCanOpenWindowsAutomatically = owner.previousPopupPreference;
    objc_setAssociatedObject(root, &presentationOwnerKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}
