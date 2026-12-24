#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>
#import <TargetConditionals.h>
#if TARGET_OS_OSX
#import <AppKit/AppKit.h>
#define NGController NSViewController
#else
#import <UIKit/UIKit.h>
#define NGController UIViewController
static UITextField *searchField(UIView *view) {
    if ([view isKindOfClass:UITextField.class]) return (UITextField *)view;
    for (UIView *child in view.subviews) { UITextField *field = searchField(child); if (field) return field; }
    return nil;
}
static UITabBar *tabBar(UIView *view) {
    if ([view isKindOfClass:UITabBar.class]) return (UITabBar *)view;
    for (UIView *child in view.subviews) { UITabBar *bar = tabBar(child); if (bar) return bar; }
    return nil;
}
static UINavigationBar *navigationBar(UIView *view) {
    if ([view isKindOfClass:UINavigationBar.class]) return (UINavigationBar *)view;
    for (UIView *child in view.subviews) { UINavigationBar *bar = navigationBar(child); if (bar) return bar; }
    return nil;
}
static UITableView *pickerTable(UIView *view) {
    if ([view isKindOfClass:UITableView.class]) return (UITableView *)view;
    for (UIView *child in view.subviews) { UITableView *table = pickerTable(child); if (table) return table; }
    return nil;
}
static UIButton *nativeButton(UIView *view, NSString *label) {
    if ([view isKindOfClass:UIButton.class] && [view.accessibilityLabel isEqualToString:label]) return (UIButton *)view;
    for (UIView *child in view.subviews) { UIButton *button = nativeButton(child, label); if (button) return button; }
    return nil;
}
static UIColor *titleColor(UIButton *button) {
    NSAttributedString *label = button.titleLabel.attributedText;
    return label.length ? [label attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:nil] ?: button.titleLabel.textColor : button.titleLabel.textColor;
}
static void assertSameColor(UIColor *actual, UIColor *expected, UITraitCollection *traits) {
    CGFloat ar, ag, ab, aa, er, eg, eb, ea;
    NSCAssert([[actual resolvedColorWithTraitCollection:traits] getRed:&ar green:&ag blue:&ab alpha:&aa], @"Rendered foreground resolves to RGB");
    NSCAssert([[expected resolvedColorWithTraitCollection:traits] getRed:&er green:&eg blue:&eb alpha:&ea], @"Expected foreground resolves to RGB");
    printf("FOREGROUND actual=%.3f/%.3f/%.3f/%.3f expected=%.3f/%.3f/%.3f/%.3f\n", ar, ag, ab, aa, er, eg, eb, ea); fflush(stdout);
    NSCAssert(fabs(ar-er) < 0.01 && fabs(ag-eg) < 0.01 && fabs(ab-eb) < 0.01 && fabs(aa-ea) < 0.01, @"Native title preserves its expected semantic foreground");
}
static void assertAttachmentColor(UIImage *image, UIColor *expected, UITraitCollection *traits) {
    CGFloat red, green, blue, alpha;
    NSCAssert([[expected resolvedColorWithTraitCollection:traits] getRed:&red green:&green blue:&blue alpha:&alpha], @"Attachment foreground resolves to RGB");
    UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:image.size];
    UIImage *raster = [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) { (void)context; [image drawAtPoint:CGPointZero]; }];
    CGImageRef source = raster.CGImage;
    size_t width = CGImageGetWidth(source), height = CGImageGetHeight(source);
    unsigned char *pixels = calloc(width * height, 4);
    CGColorSpaceRef colors = CGColorSpaceCreateDeviceRGB();
    CGContextRef context = CGBitmapContextCreate(pixels, width, height, 8, width * 4, colors, kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
    NSCAssert(context, @"Attachment pixels can be inspected");
    CGContextDrawImage(context, CGRectMake(0, 0, width, height), source);
    size_t sample = 0;
    for (size_t pixel = 0; pixel < width * height; pixel++) if (pixels[pixel * 4 + 3] > pixels[sample + 3]) sample = pixel * 4;
    CGFloat opacity = pixels[sample + 3];
    printf("ATTACHMENT actual=%.3f/%.3f/%.3f/%.3f expected=%.3f/%.3f/%.3f/%.3f\n", pixels[sample]/opacity, pixels[sample+1]/opacity, pixels[sample+2]/opacity, opacity/255, red, green, blue, alpha); fflush(stdout);
    NSCAssert(opacity > 0 && opacity / 255 <= alpha + 0.02, @"Attachment respects the native foreground opacity");
    NSCAssert(fabs(pixels[sample] / opacity - red) < 0.06 && fabs(pixels[sample+1] / opacity - green) < 0.06 && fabs(pixels[sample+2] / opacity - blue) < 0.06, @"Prominent badge and disclosure use the native foreground");
    CGContextRelease(context); CGColorSpaceRelease(colors); free(pixels);
}
#endif

extern char *native_glass_call(void *, const char *, void *, void (*)(void *, const char *), void (*)(void *));
extern void native_glass_free(char *);
extern void native_glass_move(void *, const char *);
extern void native_glass_reset(void *);
static int released = 0;
static int actions = 0;
static NSMutableArray *edgeEvents;
static __weak WKWebView *demoWebview;
static void releaseContext(void *context) { released++; free(context); }
static void action(void *context, const char *value) {
    NSDictionary *payload = [NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:value] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
    if ([payload[@"type"] isEqualToString:@"layout"]) { printf("LAYOUT %s\n", value); fflush(stdout); return; }
    if ([payload[@"type"] isEqualToString:@"edgeSwipe"]) [edgeEvents addObject:payload];
    actions++;
    NSString *message = [NSString stringWithFormat:@"Native action received (%d): %s", actions, value];
    NSString *array = [[NSString alloc] initWithData:[NSJSONSerialization dataWithJSONObject:@[message] options:0 error:nil] encoding:NSUTF8StringEncoding];
    [demoWebview evaluateJavaScript:[NSString stringWithFormat:@"document.getElementById('status').textContent=(%@)[0]", array] completionHandler:nil];
    printf("ACTION %s\n", value); fflush(stdout);
}
static NSString *call(WKWebView *view, NSString *operation, NSDictionary *value) {
    NSData *request = [NSJSONSerialization dataWithJSONObject:@{@"operation":operation, @"value":value} options:0 error:nil];
    NSString *json = [[NSString alloc] initWithData:request encoding:NSUTF8StringEncoding];
    char *response = native_glass_call((__bridge void *)view, json.UTF8String, malloc(1), action, releaseContext);
    NSString *output = [NSString stringWithUTF8String:response]; native_glass_free(response);
    printf("NATIVE %s\n", output.UTF8String); fflush(stdout);
    return output;
}
#if !TARGET_OS_OSX
@protocol NGSmokeSearchSurface <NSObject>
- (void)apply:(NSDictionary *)model;
- (void)move:(NSDictionary *)position;
- (void)dispose;
@end

static void translateHeaderSearch(NSObject<NGSmokeSearchSurface> *surface, NSMutableDictionary *model, CGFloat dx, CGFloat dy) {
    UIView *host = [surface valueForKey:@"host"];
    UIViewPropertyAnimator *animator = [surface valueForKey:@"searchHeaderAnimator"];
    NSCAssert(animator.state == UIViewAnimatingStateActive && animator.isRunning, @"Translation starts during the native morph");
    CGRect destination = host.frame;
    CGFloat progress = animator.fractionComplete;
    NSMutableDictionary *frame = [model[@"frame"] mutableCopy];
    frame[@"x"] = @([frame[@"x"] doubleValue] + dx); frame[@"y"] = @([frame[@"y"] doubleValue] + dy);
    model[@"frame"] = frame;
    [surface move:model];
    [surface apply:model];
    NSCAssert([surface valueForKey:@"searchHeaderAnimator"] == animator && animator.isRunning && animator.fractionComplete >= progress,
        @"Movement and subsequent web updates preserve the morph and its elapsed time");
    NSCAssert(CGRectEqualToRect(host.frame, CGRectOffset(destination, dx, dy)), @"The in-flight search follows both translation axes immediately");
    NSCAssert(fabs(host.transform.tx - dx) < 0.01 && fabs(host.transform.ty - dy) < 0.01,
        @"Translation is independent of the animated bounds and center");
}

static void checkTabletTabBar(WKWebView *webview, NSDictionary *viewport) {
    NSCAssert(UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPad, @"Run on iPad");
    CGFloat width = webview.bounds.size.width, height = webview.bounds.size.height;
    NSMutableDictionary *model = [@{@"id":@"tablet-tabs",@"presentation":@"tabBar",@"frame":@{@"x":@0,@"y":@(height-80),@"width":@(width),@"height":@60},@"viewport":viewport,@"visible":@YES,@"interactive":@YES,@"generation":@1,@"compact":@YES,@"selectedId":@"home",@"items":@[@{@"id":@"home",@"title":@"Home",@"symbol":@"house"},@{@"id":@"projects",@"title":@"Projects",@"symbol":@"folder"}]} mutableCopy];
    NSString *result = call(webview,@"set",model);
    NSDictionary *response = [NSJSONSerialization JSONObjectWithData:[result dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
    NSCAssert(!response[@"error"] && [response[@"bottomInset"] doubleValue] > 0, @"iPad tab bar has a measured safe inset");
    UITabBar *bar = tabBar(webview.superview); NSCAssert(bar && !bar.hidden && bar.items.count == 2, @"Native iPad tab bar is visible");
    UITabBarItem *old = bar.items.firstObject; int before = actions;
    [bar.delegate tabBar:bar didSelectItem:bar.items.lastObject]; NSCAssert(actions == before+1, @"iPad tab action delivered");
    model[@"items"] = @[@{@"id":@"new",@"title":@"New",@"symbol":@"star"},@{@"id":@"other",@"title":@"Other",@"symbol":@"gear"}]; model[@"selectedId"] = @"new";
    call(webview,@"set",model); before = actions; [bar.delegate tabBar:bar didSelectItem:old]; NSCAssert(actions == before, @"Stale tab cannot activate successor item");
    CGRect frame = webview.frame; frame.size = CGSizeMake(height,width); webview.frame = frame;
    model[@"viewport"] = @{@"x":@0,@"y":@0,@"width":@(height),@"height":@(width)};
    model[@"frame"] = @{@"x":@0,@"y":@(width-80),@"width":@(height),@"height":@60};
    result = call(webview,@"set",model); response = [NSJSONSerialization JSONObjectWithData:[result dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
    NSCAssert(!response[@"error"] && tabBar(webview.superview) == bar && [response[@"bottomInset"] doubleValue] > 0, @"Rotation retains the tab bar and measures its inset");
    NSDictionary *keyboard = @{UIKeyboardAnimationDurationUserInfoKey:@0,UIKeyboardAnimationCurveUserInfoKey:@0};
    [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillShowNotification object:nil userInfo:keyboard];
    NSCAssert(bar.superview.hidden, @"Keyboard hides the iPad dock");
    [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillHideNotification object:nil userInfo:keyboard];
    NSCAssert(!bar.superview.hidden, @"Dock returns after keyboard dismissal");
    printf("IPAD TAB BAR PASS\n"); fflush(stdout); exit(0);
}

static void checkDockFocusHeight(WKWebView *webview, NSDictionary *viewport) {
    NSCAssert(UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone, @"Run on iPhone");
    CGFloat width = webview.bounds.size.width, height = webview.bounds.size.height;
    NSMutableDictionary *model = [@{@"id":@"dock-focus-height",@"presentation":@"search",@"frame":@{@"x":@(width-80),@"y":@(height-100),@"width":@64,@"height":@64},@"viewport":viewport,@"visible":@YES,@"generation":@1,@"items":@[@{@"id":@"search",@"title":@"Search",@"symbol":@"magnifyingglass",@"search":@{@"value":@""}}]} mutableCopy];
    call(webview,@"set",model); UIButton *button = nativeButton(webview.superview,@"Search");
    UIView *host = button.superview.superview; [button sendActionsForControlEvents:UIControlEventTouchUpInside];
    NSCAssert(searchField(host).isFirstResponder && CGRectGetWidth(host.frame) == CGRectGetHeight(host.frame) && searchField(host).placeholder.length == 0, @"A focused dock circle stays a circle, with no text inside, until the field grows");
    CGRect circle = host.frame;
    model[@"frame"] = @{@"x":@16,@"y":@(height-100),@"width":@(width-32),@"height":@64}; call(webview,@"set",model);
    NSCAssert(CGRectEqualToRect(host.frame, circle), @"The web's expanded anchor cannot snap the circle before the keyboard morph");
    // No software keyboard rises (a hardware keyboard): focus hands the frame back to the web.
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 1200 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        NSCAssert(fabs(host.frame.size.height-48)<0.1 && host.frame.size.width > circle.size.width * 3, @"Without a keyboard the field grows to its anchor, at most 48pt high");
        call(webview,@"set",model);
        NSCAssert(fabs(host.frame.size.height-48)<0.1, @"Web updates cannot grow focused dock field while hardware keyboard is used");
        NSDictionary *movement = @{@"id":@"dock-focus-height",@"generation":@1,@"sequence":@1,@"frame":model[@"frame"],@"viewport":viewport};
        NSData *data = [NSJSONSerialization dataWithJSONObject:movement options:0 error:nil];
        NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]; native_glass_move((__bridge void *)webview,json.UTF8String);
        NSCAssert(fabs(host.frame.size.height-48)<0.1, @"Movement retains the focused dock height");
        NSDictionary *shown = @{UIKeyboardFrameEndUserInfoKey:[NSValue valueWithCGRect:CGRectMake(0,height-300,width,300)],UIKeyboardAnimationDurationUserInfoKey:@0,UIKeyboardAnimationCurveUserInfoKey:@0};
        [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillChangeFrameNotification object:nil userInfo:shown];
        NSDictionary *hidden = @{UIKeyboardFrameEndUserInfoKey:[NSValue valueWithCGRect:CGRectMake(0,height,width,300)],UIKeyboardAnimationDurationUserInfoKey:@0,UIKeyboardAnimationCurveUserInfoKey:@0};
        [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillChangeFrameNotification object:nil userInfo:hidden];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 100 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            NSCAssert(searchField(host).isFirstResponder && fabs(host.frame.size.height-48)<0.1, @"Keyboard dismissal keeps focused dock field at 48pt");
            printf("DOCK FOCUS HEIGHT PASS\n"); fflush(stdout); exit(0);
        });
    });
}

static void checkIntegratedHeaderSearch(WKWebView *webview, NSDictionary *viewport, const char *pass, BOOL preview) {
    NSDictionary *search = @{@"id":@"search", @"title":@"Search", @"symbol":@"magnifyingglass",
        @"glassGroup":@"actions", @"search":@{@"value":@"retained", @"revision":@0}};
    NSDictionary *add = @{@"id":@"add", @"title":@"Compose", @"symbol":@"square.and.pencil", @"glassGroup":@"actions",
        @"selected":NSNull.null, @"picker":NSNull.null, @"indicators":@[]};
    NSDictionary *menu = @{@"id":@"menu", @"title":@"Menu", @"symbol":@"sidebar.left", @"placement":@"leading"};
    CGFloat anchorWidth = [viewport[@"width"] doubleValue] - 32;
    NSMutableDictionary *model = [@{@"id":@"integrated-header", @"presentation":@"header",
        @"frame":@{@"x":@16, @"y":@80, @"width":@(anchorWidth), @"height":@56}, @"viewport":viewport,
        @"visible":@YES, @"generation":@1, @"header":@{@"title":@"Assistant"}, @"items":@[menu, search, add]} mutableCopy];
    NSCAssert(![call(webview, @"set", model) containsString:@"error"], @"Integrated header accepted");
    [webview.superview layoutIfNeeded];
    UINavigationBar *bar = navigationBar(webview.superview);
    UINavigationItem *item = bar.topItem;
    UISearchController *controller = item.searchController;
    NSArray<UIBarButtonItem *> *group = item.trailingItemGroups.firstObject.barButtonItems;
    if (@available(iOS 26.0, *)) {
        NSCAssert(controller && item.preferredSearchBarPlacement == UINavigationItemSearchBarPlacementIntegratedButton &&
            group.count == 1 && group.firstObject != item.searchBarPlacementBarButtonItem,
            @"UIKit positions Search after the authored trailing Compose action");
    }
    UIBarButtonItem *compose = group.firstObject;
    UIButton *renderedCompose = nativeButton(webview.superview, @"Compose");
    NSCAssert([compose.accessibilityLabel isEqualToString:@"Compose"] && compose.image && !compose.customView &&
        (!renderedCompose || [renderedCompose isDescendantOfView:bar]), @"UIKit owns the trailing compose item without an overlapping host button");
    int previousActions = actions;
    [UIApplication.sharedApplication sendAction:compose.action to:compose.target from:compose forEvent:nil];
    NSCAssert(actions == previousActions + 1, @"UIKit's compose item forwards a single action");

    CGRect restingBar = [bar convertRect:bar.bounds toView:webview];
    CGFloat scale = CGRectGetWidth(webview.bounds) / [viewport[@"width"] doubleValue];
    NSUInteger sequence = 0;
    for (NSNumber *shift in @[@128, @0]) {
        NSDictionary *movement = @{@"id":@"integrated-header", @"generation":@1, @"sequence":@(++sequence),
            @"frame":@{@"x":@(16 + shift.doubleValue), @"y":@80, @"width":@(anchorWidth), @"height":@56}, @"viewport":viewport,
            @"translation":@{@"x":shift, @"y":@0}};
        NSData *data = [NSJSONSerialization dataWithJSONObject:movement options:0 error:nil];
        NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        native_glass_move((__bridge void *)webview, json.UTF8String);
        CGRect moved = [bar convertRect:bar.bounds toView:webview];
        NSCAssert(fabs(CGRectGetMinX(moved) - CGRectGetMinX(restingBar) - shift.doubleValue * scale) < 0.5 &&
            fabs(CGRectGetWidth(moved) - CGRectGetWidth(restingBar)) < 0.5, @"Drawer movement translates the full-width UIKit bar without changing its layout");
    }
    UIView *title = item.titleView;
    NSDictionary *request = @{@"id":@"integrated-header", @"itemId":@"search"};
    if (preview) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{ call(webview, @"focusControl", request); });
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 3 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ controller.active = NO; });
        return;
    }
    NSCAssert(![call(webview, @"focusControl", request) containsString:@"error"], @"Native search focus is requested");
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 500 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        UISearchTextField *field = controller.searchBar.searchTextField;
        NSCAssert(controller.active && field.isFirstResponder && [field.text isEqualToString:@"retained"], @"UIKit presents the retained query and owns focus");
        model[@"edgeSwipeEpoch"] = @"same-title";
        call(webview, @"set", model);
        NSCAssert(item.searchController == controller && item.titleView == title && field.isFirstResponder, @"Same-title bridge updates retain the native controller, title, and focused editor");
        controller.active = NO;
        NSCAssert(![call(webview, @"focusControl", request) containsString:@"error"], @"Focus is accepted during a system dismissal");
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 900 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            NSCAssert(controller.active && item.searchController == controller && field.isFirstResponder, @"UIKit settles on the latest search intent");
            model[@"items"] = @[add]; model[@"generation"] = @2; call(webview, @"set", model);
            NSCAssert(!controller.active && item.searchController == nil && navigationBar(webview.superview) == bar,
                @"Removing search dismisses it and retains the navigation header");
            printf("%s\n", pass); fflush(stdout); exit(0);
        });
    });
}

static void checkHeaderMenu(WKWebView *webview, NSDictionary *viewport) {
    NSDictionary *search = @{@"id":@"search", @"title":@"Search", @"symbol":@"magnifyingglass",
        @"glassGroup":@"actions", @"search":@{@"value":@"", @"revision":@0}};
    NSDictionary *picker = @{@"dismissOnAction":@YES, @"searchable":@NO, @"items":@[
        @{@"id":@"project", @"title":@"New project", @"symbol":@"folder", @"selectionMode":@"action"},
        @{@"id":@"group", @"title":@"New group", @"symbol":@"folder.badge.plus", @"selectionMode":@"action"}]};
    NSDictionary *add = @{@"id":@"add", @"title":@"Create", @"symbol":@"plus", @"glassGroup":@"actions", @"picker":picker};
    NSDictionary *model = @{@"id":@"menu-header", @"presentation":@"header",
        @"frame":@{@"x":@16, @"y":@80, @"width":@([viewport[@"width"] doubleValue] - 32), @"height":@56}, @"viewport":viewport,
        @"visible":@YES, @"generation":@1, @"header":@{@"title":@"Projects"}, @"items":@[search, add]};
    NSCAssert(![call(webview, @"set", model) containsString:@"error"], @"Header with a menu action accepted");
    [webview.superview layoutIfNeeded];
    UINavigationItem *item = navigationBar(webview.superview).topItem;
    UIBarButtonItem *create = item.trailingItemGroups.firstObject.barButtonItems.firstObject;
    NSCAssert(UIDevice.currentDevice.userInterfaceIdiom != UIUserInterfaceIdiomPhone ||
        (create && !create.customView && create.menu.children.count && !create.action),
        @"UIKit's bar item carries the action menu, so the menu morphs out of the bar's own glass");
    if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) {
        NSCAssert([call(webview, @"openPicker", @{@"id":@"menu-header", @"itemId":@"add"}) containsString:@"error"],
            @"A bar item's menu cannot be opened by a call, and the call says so");
        NSMutableDictionary *next = [model mutableCopy]; next[@"generation"] = @2;
        call(webview, @"set", next);
        [webview.superview layoutIfNeeded];
        UIBarButtonItem *replaced = navigationBar(webview.superview).topItem.trailingItemGroups.firstObject.barButtonItems.firstObject;
        NSCAssert(replaced != create && replaced.menu && !replaced.customView,
            @"A new route replaces the bar item, which takes down a menu the old one was showing");
    }
    printf("HEADER MENU PASS\n"); fflush(stdout); exit(0);
}

static void checkSemanticHeaderMorph(WKWebView *webview, NSDictionary *viewport) {
    if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) {
        checkIntegratedHeaderSearch(webview, viewport, "SEMANTIC HEADER MORPH PASS", NO);
        return;
    }
    CGFloat width = webview.bounds.size.width;
    NSMutableDictionary *model = [@{@"id":@"morph-header",@"presentation":@"header",@"frame":@{@"x":@16,@"y":@80,@"width":@(width-32),@"height":@56},@"viewport":viewport,@"visible":@YES,@"generation":@1,@"header":@{@"title":@"Projects",@"controlSize":@48,@"searchLeadingInset":@58},@"items":@[@{@"id":@"menu",@"title":@"Menu",@"symbol":@"sidebar.left",@"placement":@"leading"},@{@"id":@"search",@"title":@"Search",@"symbol":@"magnifyingglass",@"search":@{@"value":@""}},@{@"id":@"add",@"title":@"Add",@"symbol":@"plus"}]} mutableCopy];
    call(webview,@"set",model); [webview.superview layoutIfNeeded];
    UIButton *button = nativeButton(webview.superview,@"Search"), *menu = nativeButton(webview.superview,@"Menu");
    CGRect rest = [button convertRect:button.bounds toView:webview];
    UIButton *add = nativeButton(webview.superview,@"Add");
    UITextField *field = searchField(webview.superview);
    UIView *searchView = field; while (searchView.superview && ![NSStringFromClass(searchView.superview.class) isEqual:@"NGHost"]) searchView = searchView.superview;
    printf("SEMANTIC BEFORE %s reduce=%d\n", NSStringFromCGRect(searchView.frame).UTF8String, UIAccessibilityIsReduceMotionEnabled()); fflush(stdout);
    CFTimeInterval started = CACurrentMediaTime();
    [button sendActionsForControlEvents:UIControlEventTouchUpInside];
    searchView = field; while (searchView.superview && ![NSStringFromClass(searchView.superview.class) isEqual:@"NGHost"]) searchView = searchView.superview;
    NSCAssert(field.isFirstResponder && !menu.hidden && !add.hidden, @"Header search keeps the neighboring actions");
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 70 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        CALayer *presentation = searchView.layer.presentationLayer;
        printf("SEMANTIC MORPH presentation=%.1f final=%.1f rest=%.1f\n", presentation.bounds.size.width, CGRectGetMaxX(rest)-16-58, rest.size.width); fflush(stdout);
        if (CACurrentMediaTime()-started < 0.22) NSCAssert(presentation && presentation.bounds.size.width > 48 && presentation.bounds.size.width < CGRectGetMaxX(rest)-16-58, @"Header search renders intermediate morph geometry");
        [field resignFirstResponder];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 60 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            NSCAssert([field becomeFirstResponder], @"Opening can resume during an interrupted close");
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 350 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
                NSCAssert(field.isFirstResponder && fabs(searchView.frame.origin.x-58)<1 && fabs(CGRectGetMaxX(searchView.frame)-(CGRectGetMaxX(rest)-16))<1, @"Interrupted search reaches its expanded right-anchored frame");
                NSMutableArray *items = [model[@"items"] mutableCopy]; NSMutableDictionary *search = [items[1] mutableCopy]; search[@"disabled"] = @YES; items[1] = search; model[@"items"] = items;
                call(webview,@"set",model);
                dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 350 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
                    NSCAssert(!field.isFirstResponder && !navigationBar(webview.superview).hidden && !menu.hidden && searchView.bounds.size.width <= 49, @"Disabling search closes morph and restores header");
                    printf("SEMANTIC HEADER MORPH PASS\n"); fflush(stdout); exit(0);
                });
            });
        });
    });
}

static void checkHeaderMotion(WKWebView *webview, NSDictionary *viewport) {
    BOOL preview = [NSProcessInfo.processInfo.arguments containsObject:@"--preview-header-motion"];
    if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) {
        checkIntegratedHeaderSearch(webview, viewport, "HEADER MOTION PASS", preview);
        return;
    }
    NSDictionary *menu = @{@"id":@"menu", @"title":@"Menu", @"symbol":@"sidebar.left", @"placement":@"leading"};
    NSDictionary *search = @{@"id":@"search", @"title":@"Search", @"symbol":@"magnifyingglass", @"search":@{@"value":@""}};
    NSMutableDictionary *model = [@{@"id":@"motion-header", @"presentation":@"header", @"frame":@{@"x":@16,@"y":@80,@"width":@(webview.bounds.size.width-32),@"height":@56}, @"viewport":viewport, @"visible":@YES, @"generation":@1, @"header":@{@"title":@"Projects",@"controlSize":@48,@"searchLeadingInset":@58}, @"items":@[menu, search]} mutableCopy];
    NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"Initial header accepted");
    UITextField *field = searchField(webview.superview);
    NSCAssert(field && nativeButton(webview.superview, @"Search"), @"Search starts collapsed");
    UIView *host = nativeButton(webview.superview, @"Search").superview;
    __block UIVisualEffectView *material;
    for (UIView *view in host.subviews) if ([view isKindOfClass:UIVisualEffectView.class] && !view.hidden && (!material || CGRectGetMaxX(view.frame) > CGRectGetMaxX(material.frame))) material = (UIVisualEffectView *)view;
    if (!preview) NSCAssert(material, @"The trailing action has a material backing");
    UIView *titleView = navigationBar(webview.superview).topItem.titleView;
    CGFloat startWidth = material.bounds.size.width;
    void (^update)(NSString *, NSString *) = ^(NSString *title, NSString *group) {
        model[@"header"] = @{@"title":title,@"controlSize":@48,@"searchLeadingInset":@58};
        NSMutableDictionary *groupedSearch = [search mutableCopy];
        if (group) groupedSearch[@"glassGroup"] = group;
        NSDictionary *add = @{@"id":[group ?: @"none" stringByAppendingString:@"-add"], @"title":@"Add", @"symbol":@"plus", @"glassGroup":group ?: @"none"};
        model[@"items"] = group ? @[menu, groupedSearch, add] : @[menu, search];
        NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"Header update accepted");
        NSCAssert(searchField(webview.superview) == field, @"Header updates preserve the search editor");
        if (!preview) NSCAssert(material.superview == host && navigationBar(webview.superview).topItem.titleView == titleView, @"Material and title hosts survive route changes");
    };
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 1 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ update(@"Issues", @"route-a"); });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 1080 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        CALayer *layer = material.layer.presentationLayer;
        CALayer *searchLayer = nativeButton(webview.superview, @"Search").layer.presentationLayer;
        CALayer *rootLayer = webview.superview.layer.presentationLayer;
        CGRect materialRect = [layer convertRect:layer.bounds toLayer:rootLayer];
        CGRect searchRect = [searchLayer convertRect:searchLayer.bounds toLayer:rootLayer];
        NSMutableArray<NSNumber *> *titleOpacity = [NSMutableArray new];
        for (UIView *child in titleView.subviews) if ([child isKindOfClass:UIStackView.class]) [titleOpacity addObject:@(child.layer.presentationLayer.opacity)];
        NSUInteger visibleMaterials = 0;
        for (UIView *view in host.subviews) if ([view isKindOfClass:UIVisualEffectView.class] && !view.hidden && view.alpha > 0.01) visibleMaterials++;
        printf("HEADER MOTION SAMPLE start=%.1f presentation=%.1f destination=%.1f x=%.1f visible=%lu reduce=%d\n", startWidth, layer.bounds.size.width, material.bounds.size.width, layer.position.x, (unsigned long)visibleMaterials, UIAccessibilityIsReduceMotionEnabled()); fflush(stdout);
        printf("HEADER MOTION RECTS material=%s search=%s\n", NSStringFromCGRect(materialRect).UTF8String, NSStringFromCGRect(searchRect).UTF8String); fflush(stdout);
        printf("HEADER TITLE SAMPLE host=%.3f content=%s\n", titleView.layer.presentationLayer.opacity, titleOpacity.description.UTF8String); fflush(stdout);
        if (!preview) NSCAssert(visibleMaterials == 1, @"One shared trailing material remains visible during the transition");
        if (!preview && !UIAccessibilityIsReduceMotionEnabled()) NSCAssert(layer && layer.bounds.size.width > startWidth && layer.bounds.size.width < material.bounds.size.width, @"Material renders intermediate width");
        if (!preview && UIAccessibilityIsReduceMotionEnabled()) NSCAssert(fabs(layer.bounds.size.width-material.bounds.size.width) < 0.5, @"Reduce Motion applies the final material geometry immediately");
        if (!preview && !UIAccessibilityIsReduceMotionEnabled()) NSCAssert(titleOpacity.count == 2 && titleOpacity[0].doubleValue > 0 && titleOpacity[0].doubleValue < 1 && titleOpacity[1].doubleValue > 0 && titleOpacity[1].doubleValue < 1 && titleView.layer.presentationLayer.opacity == 1, @"Only title contents crossfade while their host remains opaque");
        if (!preview) NSCAssert(CGRectContainsPoint(materialRect, CGPointMake(CGRectGetMidX(searchRect), CGRectGetMidY(searchRect))), @"The search icon stays inside its moving material");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2500 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{ update(@"Runs", @"route-b"); });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 4 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ update(@"Projects", nil); });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 4080 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{ update(@"Issues", @"route-a"); });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 4160 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{ update(@"Projects", nil); });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 5 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ update(@"Issues", @"route-a"); });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 5050 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{ update(@"Issues", @"route-a"); });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 6 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        NSCAssert(![call(webview,@"focusControl",@{@"id":@"motion-header",@"itemId":@"search"}) containsString:@"error"], @"Search focuses after transitions");
        field.text = @"retained query";
        update(@"Issues", @"route-a");
        NSCAssert(field.isFirstResponder && [field.text isEqualToString:@"retained query"], @"Same-title updates preserve active search and text");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 8 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        [field resignFirstResponder];
        update(@"Projects", nil);
        NSCAssert(nativeButton(webview.superview, @"Menu") && !nativeButton(webview.superview, @"Add"), @"Final header has the requested actions");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 9 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        printf("HEADER MOTION PASS: group changes, rapid reversals, same-title update and search focus\n"); fflush(stdout); exit(0);
    });
}

static void checkHeaderRouteMotion(WKWebView *webview, NSDictionary *viewport) {
    NSDictionary *menu = @{@"id":@"menu", @"title":@"Menu", @"symbol":@"sidebar.left", @"placement":@"leading", @"glassGroup":NSNull.null};
    NSDictionary *back = @{@"id":@"back", @"title":@"Back", @"symbol":@"chevron.left", @"placement":@"leading", @"glassGroup":NSNull.null};
    NSDictionary *single = @{@"id":@"old", @"title":@"Old", @"symbol":@"plus"};
    NSDictionary *left = @{@"id":@"new-left", @"title":@"New left", @"symbol":@"magnifyingglass", @"glassGroup":@"new-route"};
    NSDictionary *right = @{@"id":@"new-right", @"title":@"New right", @"symbol":@"plus", @"glassGroup":@"new-route"};
    NSMutableDictionary *model = [@{@"id":@"route-motion", @"presentation":@"header", @"frame":@{@"x":@16,@"y":@80,@"width":@(webview.bounds.size.width-32),@"height":@56}, @"viewport":viewport, @"visible":@YES, @"generation":@1, @"header":@{@"title":@"Projects",@"controlSize":@48}, @"items":@[menu, single]} mutableCopy];
    NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"Initial route accepted");
    if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) {
        UINavigationBar *bar = navigationBar(webview.superview);
        UINavigationItem *item = bar.topItem;
        NSCAssert(item.trailingItemGroups.firstObject.barButtonItems.count == 1, @"UIKit owns the first route's action");
        [webview.superview layoutIfNeeded];
        UIView *titleView = item.titleView;
        CGFloat oldWidth = CGRectGetWidth(titleView.bounds);
        model[@"items"] = @[back, left, right];
        model[@"header"] = @{@"title":@"Assistant overview", @"subtitle":@"20 Nov, 20:39", @"subtitleSymbol":@"clock", @"controlSize":@48};
        model[@"generation"] = @2;
        call(webview, @"set", model);
        NSCAssert(navigationBar(webview.superview) == bar && bar.topItem == item &&
            item.trailingItemGroups.firstObject.barButtonItems.count == 2, @"UIKit retains the header and groups the successor actions");
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 250 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            NSCAssert(item.titleView == titleView && CGRectGetWidth(titleView.bounds) > oldWidth + 10,
                @"The retained UIKit title view fits a longer title after switching pages");
            UIStackView *content = (UIStackView *)titleView.subviews.lastObject;
            UIStackView *subtitleRow = (UIStackView *)content.arrangedSubviews.lastObject;
            NSCAssert([subtitleRow isKindOfClass:UIStackView.class] && subtitleRow.arrangedSubviews.count == 2,
                @"The scheduled subtitle has a dedicated symbol and label");
            UIImageView *clock = (UIImageView *)subtitleRow.arrangedSubviews.firstObject;
            UILabel *subtitle = (UILabel *)subtitleRow.arrangedSubviews.lastObject;
            NSCAssert(clock.image.isSymbolImage && clock.image.renderingMode == UIImageRenderingModeAlwaysTemplate &&
                [clock.tintColor isEqual:subtitle.textColor] && CGRectGetWidth(clock.bounds) > 0 &&
                CGRectGetWidth(clock.bounds) <= subtitle.font.lineHeight + 2 &&
                fabs(CGRectGetMidY(clock.frame) - CGRectGetMidY(subtitle.frame)) <= 1,
                @"The schedule clock uses the subtitle tint, font size and vertical alignment");
            printf("HEADER ROUTE MOTION PASS\n"); fflush(stdout); exit(0);
        });
        return;
    }
    UIView *host = nativeButton(webview.superview, @"Old").superview;
    __block UIVisualEffectView *material;
    for (UIView *view in host.subviews) if ([view isKindOfClass:UIVisualEffectView.class] && !view.hidden) material = (UIVisualEffectView *)view;
    NSCAssert(material, @"Single route action has shared material");
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        model[@"items"] = @[back, left, right]; model[@"header"] = @{@"title":@"Issues",@"controlSize":@48}; model[@"generation"] = @2;
        NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"New route accepted");
        NSCAssert(material.superview == host, @"New item IDs keep the trailing material");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 1080 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        CALayer *root = webview.superview.layer.presentationLayer, *glass = material.layer.presentationLayer;
        UIButton *button = nativeButton(webview.superview, @"New left"); CALayer *icon = button.layer.presentationLayer;
        CGRect glassRect = [glass convertRect:glass.bounds toLayer:root], iconRect = [icon convertRect:icon.bounds toLayer:root];
        printf("HEADER ROUTE SAMPLE glass=%s left=%s opacity=%.3f\n", NSStringFromCGRect(glassRect).UTF8String, NSStringFromCGRect(iconRect).UTF8String, icon.opacity); fflush(stdout);
        NSCAssert(button && glass && icon, @"New route has a rendered action and backing");
        if (icon.opacity > 0.05) NSCAssert(CGRectContainsPoint(glassRect, CGPointMake(CGRectGetMidX(iconRect), CGRectGetMidY(iconRect))), @"Visible new action stays within its moving material");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 1180 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        CALayer *root = webview.superview.layer.presentationLayer, *glass = material.layer.presentationLayer;
        CALayer *icon = nativeButton(webview.superview, @"New left").layer.presentationLayer;
        CGRect glassRect = [glass convertRect:glass.bounds toLayer:root], iconRect = [icon convertRect:icon.bounds toLayer:root];
        printf("HEADER ROUTE LATE glass=%s left=%s opacity=%.3f\n", NSStringFromCGRect(glassRect).UTF8String, NSStringFromCGRect(iconRect).UTF8String, icon.opacity); fflush(stdout);
        if (icon.opacity > 0.05) NSCAssert(CGRectContainsPoint(glassRect, CGPointMake(CGRectGetMidX(iconRect), CGRectGetMidY(iconRect))), @"New action remains within the material later in the transition");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2500 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        model[@"items"] = @[menu, single]; model[@"header"] = @{@"title":@"Projects",@"controlSize":@48}; model[@"generation"] = @3;
        NSCAssert(![call(webview,@"set",model) containsString:@"error"] && material.superview == host, @"Returning route retains its trailing material");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 3500 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{ printf("HEADER ROUTE MOTION PASS\n"); fflush(stdout); exit(0); });
}

static void checkHeaderSearchHandoff(WKWebView *webview, NSDictionary *viewport) {
    NSDictionary *search = @{@"id":@"old-search", @"title":@"Old search", @"symbol":@"magnifyingglass", @"glassGroup":@"old-route", @"search":@{@"value":@"retained"}};
    NSDictionary *add = @{@"id":@"old-add", @"title":@"Old add", @"symbol":@"plus", @"glassGroup":@"old-route"};
    NSDictionary *next = @{@"id":@"next", @"title":@"Next", @"symbol":@"plus"};
    NSMutableDictionary *model = [@{@"id":@"search-handoff", @"presentation":@"header", @"frame":@{@"x":@16,@"y":@80,@"width":@(webview.bounds.size.width-32),@"height":@56}, @"viewport":viewport, @"visible":@YES, @"generation":@1, @"header":@{@"title":@"Projects",@"controlSize":@48}, @"items":@[search, add]} mutableCopy];
    NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"Grouped search route accepted");
    UINavigationBar *bar = navigationBar(webview.superview);
    if (bar.topItem.searchController) {
        UISearchController *controller = bar.topItem.searchController;
        model[@"items"] = @[next]; model[@"generation"] = @2; call(webview, @"set", model);
        NSCAssert(!controller.active && !bar.topItem.searchController && navigationBar(webview.superview) == bar,
            @"Successor keeps the native navigation bar as UIKit removes the search");
        model[@"items"] = @[search, add]; model[@"generation"] = @3; call(webview, @"set", model);
        NSCAssert(bar.topItem.searchController && bar.topItem.searchController != controller,
            @"Returning search receives a new controller");
        printf("HEADER SEARCH HANDOFF PASS\n"); fflush(stdout); exit(0);
    }
    UIButton *old = nativeButton(webview.superview, @"Old search"); NSCAssert(old, @"Collapsed search trigger exists");
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        model[@"items"] = @[next]; model[@"generation"] = @2;
        NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"Non-search successor accepted");
        if (!UIAccessibilityIsReduceMotionEnabled()) NSCAssert(old.superview && !old.userInteractionEnabled && old.accessibilityElementsHidden, @"Retiring search is visible briefly but cannot receive input or accessibility focus");
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 1500 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        NSCAssert(!old.superview, @"Retiring search is removed after its transition");
        model[@"items"] = @[search, add]; model[@"generation"] = @3;
        call(webview,@"set",model);
        NSCAssert(![call(webview,@"focusControl",@{@"id":@"search-handoff",@"itemId":@"old-search"}) containsString:@"error"], @"Successor search focuses");
        UITextField *field = searchField(webview.superview); NSCAssert(field.isFirstResponder, @"Expanded search owns focus");
        model[@"items"] = @[next]; model[@"generation"] = @4; call(webview,@"set",model);
        NSCAssert(!field.isFirstResponder && ![field isDescendantOfView:webview.superview], @"Removing an expanded search dismisses its editor immediately");
        printf("HEADER SEARCH HANDOFF PASS\n"); fflush(stdout); exit(0);
    });
}

static void checkHeaderHandoff(WKWebView *webview, NSDictionary *viewport) {
    NSMutableDictionary *model = [@{@"id":@"handoff-header", @"presentation":@"header", @"frame":@{@"x":@16,@"y":@80,@"width":@(webview.bounds.size.width-32),@"height":@56}, @"viewport":viewport, @"visible":@YES, @"generation":@1, @"header":@{@"title":@"Runs",@"controlSize":@48}, @"items":@[@{@"id":@"menu",@"title":@"Menu",@"symbol":@"sidebar.left",@"placement":@"leading"}]} mutableCopy];
    NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"First header model accepted");
    UIButton *menu = nativeButton(webview.superview, @"Menu"); UINavigationBar *bar = navigationBar(webview.superview);
    NSCAssert(menu && bar && !bar.hidden && !menu.hidden, @"First header is visible");
    model[@"generation"] = @2; model[@"header"] = @{@"title":@"Projects",@"controlSize":@48};
    NSCAssert(![call(webview,@"set",model) containsString:@"error"], @"Successor model accepted");
    NSCAssert(nativeButton(webview.superview, @"Menu") == menu && navigationBar(webview.superview) == bar && !menu.hidden && !bar.hidden, @"Route successor retains the visible native host and control");
    int before = actions; [menu sendActionsForControlEvents:UIControlEventTouchUpInside]; NSCAssert(actions == before + 1, @"Successor control is interactive");
    printf("HEADER HANDOFF PASS\n"); fflush(stdout); exit(0);
}

static void checkHeaderSearchSwap(WKWebView *webview, NSDictionary *viewport) {
    NSMutableDictionary *model = [@{@"id":@"swap-header",@"presentation":@"header",@"frame":@{@"x":@16,@"y":@80,@"width":@(webview.bounds.size.width-32),@"height":@56},@"viewport":viewport,@"visible":@YES,@"generation":@1,@"header":@{@"title":@"Projects"},@"items":@[@{@"id":@"old-search",@"title":@"Search",@"symbol":@"magnifyingglass",@"search":@{@"value":@"old",@"revision":@0}}]} mutableCopy];
    call(webview,@"set",model); [webview.superview layoutIfNeeded];
    UINavigationItem *item = navigationBar(webview.superview).topItem;
    UISearchController *systemSearch = item.searchController;
    if (systemSearch) {
        UISearchTextField *field = systemSearch.searchBar.searchTextField;
        field.text = @"old edit"; [field sendActionsForControlEvents:UIControlEventEditingChanged];
        model[@"items"] = @[@{@"id":@"new-search",@"title":@"New search",@"symbol":@"magnifyingglass",@"search":@{@"value":@"new",@"revision":@0}}];
        call(webview, @"set", model);
        NSCAssert(item.searchController && item.searchController != systemSearch &&
            [item.searchController.searchBar.searchTextField.text isEqualToString:@"new"],
            @"Same-generation swap gives UIKit a fresh editor and revision");
        printf("HEADER SEARCH SWAP PASS\n"); fflush(stdout); exit(0);
    }
    UIButton *button = nativeButton(webview.superview, @"Search"); [button sendActionsForControlEvents:UIControlEventTouchUpInside];
    UITextField *oldField = searchField(webview.superview); NSCAssert(oldField.isFirstResponder, @"Old search focused");
    oldField.text = @"old edit"; [oldField sendActionsForControlEvents:UIControlEventEditingChanged];
    model[@"items"] = @[@{@"id":@"new-search",@"title":@"New search",@"symbol":@"magnifyingglass",@"search":@{@"value":@"new",@"revision":@0}}];
    call(webview,@"set",model); [webview.superview layoutIfNeeded];
    UITextField *newField = searchField(webview.superview);
    NSCAssert(newField && newField != oldField && !oldField.isFirstResponder && [newField.text isEqual:@"new"], @"Same-generation search swap drops old editor and revision");
    NSCAssert(!navigationBar(webview.superview).hidden && nativeButton(webview.superview, @"New search"), @"New collapsed search and header are visible");
    printf("HEADER SEARCH SWAP PASS\n"); fflush(stdout); exit(0);
}

static void checkSemanticSearchPersistence(WKWebView *webview, NSDictionary *viewport) {
    if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) {
        checkIntegratedHeaderSearch(webview, viewport, "SEMANTIC SEARCH PERSISTENCE PASS", NO);
        return;
    }
    NSDictionary *model = @{@"id":@"persistent-header", @"presentation":@"header", @"frame":@{@"x":@0,@"y":@80,@"width":@(webview.bounds.size.width),@"height":@48}, @"viewport":viewport, @"visible":@YES, @"generation":@1, @"header":@{@"title":@"Projects"}, @"items":@[@{@"id":@"search",@"title":@"Search",@"symbol":@"magnifyingglass",@"placement":@"trailing",@"search":@{@"value":@"retained"}}, @{@"id":@"plus",@"title":@"Add",@"symbol":@"plus",@"placement":@"trailing"}]};
    call(webview,@"set",model); [webview.superview layoutIfNeeded];
    UIButton *button = nativeButton(webview.superview, @"Search"); NSCAssert(button, @"Collapsed search exists");
    [button sendActionsForControlEvents:UIControlEventTouchUpInside];
    UITextField *field = searchField(webview.superview); NSCAssert(field.isFirstResponder, @"Search starts editing");
    UINavigationBar *bar = navigationBar(webview.superview); NSCAssert(bar.hidden, @"Header content is hidden beneath expanded search");
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 500 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        NSCAssert(field.isFirstResponder && [field.text isEqual:@"retained"] && bar.hidden, @"Editor remains first responder and header stays hidden after UIKit settles");
        [field resignFirstResponder];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 350 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            NSCAssert(!bar.hidden, @"Header returns when search closes");
            printf("SEMANTIC SEARCH PERSISTENCE PASS\n"); fflush(stdout); exit(0);
        });
    });
}

static void checkNativeSheet(WKWebView *webview, NSDictionary *viewport) {
    NSDictionary *sheet = @{@"mode":@"compact", @"expandable":@YES, @"dismissible":@YES, @"controlled":@NO};
    NSCAssert(![call(webview, @"preparePresentation", @{@"id":@"sheet-smoke", @"sheet":sheet}) containsString:@"error"], @"Native sheet prepares");
    [webview evaluateJavaScript:@"window.open('about:blank#native-glass-sheet-smoke','_blank')" completionHandler:nil];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.5 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        NSDictionary *frame = @{@"x":@0,@"y":@0,@"width":viewport[@"width"],@"height":@280};
        NSDictionary *update = @{@"id":@"sheet-smoke",@"sequence":@1,@"frame":frame,@"viewport":viewport,@"radius":@0,@"visible":@YES,@"sheet":sheet,@"contentHeight":@280};
        NSCAssert(![call(webview,@"updatePresentation",update) containsString:@"error"], @"Native sheet accepts compact content height");
        NSCAssert(![call(webview,@"showPresentation",@{@"id":@"sheet-smoke"}) containsString:@"error"], @"Native sheet presents");
        UIResponder *responder = webview;
        while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
        UIViewController *shown = ((UIViewController *)responder).presentedViewController;
        NSCAssert(shown.sheetPresentationController && shown.sheetPresentationController.detents.count == 2 && !shown.modalInPresentation, @"UIKit owns expandable sheet and interactive dismissal");
        NSMutableDictionary *guarded = [sheet mutableCopy]; guarded[@"controlled"] = @YES;
        NSMutableDictionary *next = [update mutableCopy]; next[@"sequence"] = @2; next[@"sheet"] = guarded;
        call(webview,@"updatePresentation",next);
        NSCAssert(shown.modalInPresentation, @"Guarded form rejects irreversible dismissal");
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 600 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            CGFloat height = CGRectGetHeight(shown.view.bounds);
            NSCAssert(fabs(height - 280) <= 1, @"Content-sized sheet should be 280 points, got %.1f", height);
            call(webview,@"closePresentation",@{@"id":@"sheet-smoke"});
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(2.0 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
                NSCAssert(!shown.presentingViewController, @"Native sheet finishes closing");
                printf("NATIVE SHEET PASS\n"); fflush(stdout); exit(0);
            });
        });
    });
}

static void checkSemanticSurfaces(WKWebView *webview, NSDictionary *viewport) {
    CGFloat width = webview.bounds.size.width;
    UILabel *fade = [[NSClassFromString(@"NGHeaderLabel") alloc] initWithFrame:CGRectMake(0,0,60,24)];
    fade.font = [UIFont systemFontOfSize:16]; fade.text = @"A very long native header title"; [fade layoutSubviews];
    NSCAssert(fade.layer.mask != nil, @"Overflowing title fades at its edge");
    fade.text = @"Short"; [fade layoutSubviews]; NSCAssert(fade.layer.mask == nil, @"Short title is not faded");
    NSMutableDictionary *header = [@{@"id":@"semantic-header", @"presentation":@"header", @"frame":@{@"x":@0,@"y":@80,@"width":@(width),@"height":@56}, @"viewport":viewport, @"visible":@YES, @"generation":@1, @"edgeSwipeEpoch":@"route-1", @"header":@{@"title":@"Board",@"titleActionId":@"title",@"controlSize":@(width <= 390 ? 44 : 48)}, @"items":@[
        @{@"id":@"title",@"title":@"Board",@"symbol":@""}, @{@"id":@"back",@"title":@"Back",@"symbol":@"chevron.left",@"placement":@"leading"}, @{@"id":@"search",@"title":@"Search",@"symbol":@"magnifyingglass",@"placement":@"trailing",@"search":@{@"value":@"retained"}}, @{@"id":@"plus",@"title":@"Add",@"symbol":@"plus",@"placement":@"trailing"}]} mutableCopy];
    NSCAssert(![call(webview,@"set",header) containsString:@"error"], @"Header accepted");
    [webview.superview layoutIfNeeded];
    UINavigationItem *navigationItem = navigationBar(webview.superview).topItem;
    int before;
    if (navigationItem.searchController) {
        UIButton *back = nativeButton(webview.superview, @"Back");
        UIButton *title = (UIButton *)navigationItem.titleView;
        NSCAssert(back && title && [title.accessibilityLabel isEqualToString:@"Board"] &&
            nativeButton(webview.superview, @"Add"), @"UIKit renders the title and actions");
        int titleBefore = actions; [title sendActionsForControlEvents:UIControlEventTouchUpInside];
        NSCAssert(actions == titleBefore + 1, @"Title action delivered");
        before = actions; [back sendActionsForControlEvents:UIControlEventTouchUpInside];
        NSCAssert(actions == before + 1, @"Header action delivered");
        UISearchController *controller = navigationItem.searchController;
        header[@"edgeSwipeEpoch"] = @"route-2"; call(webview, @"set", header);
        NSCAssert(navigationItem.searchController == controller && navigationItem.titleView == title &&
            nativeButton(webview.superview, @"Back") == back, @"Epoch updates retain native controller and controls");
        NSMutableArray *headerItems = [header[@"items"] mutableCopy]; [headerItems removeObjectAtIndex:2]; header[@"items"] = headerItems;
        call(webview, @"set", header);
        NSCAssert(!navigationItem.searchController, @"Removing search releases the native controller");
    } else {
        UIButton *back = nativeButton(webview.superview, @"Back");
        UIButton *searchButton = nativeButton(webview.superview, @"Search");
        UIButton *title = nativeButton(webview.superview, @"Board");
        NSCAssert(back && searchButton && title && !searchButton.hidden, @"Header renders collapsed native search and controls");
        CGFloat expectedSize = width <= 390 ? 44 : 48;
        printf("HEADER SIZES search=%.1f back=%.1f expected=%.1f\n", searchButton.bounds.size.width, back.bounds.size.width, expectedSize); fflush(stdout);
        NSCAssert(fabs(searchButton.bounds.size.width - expectedSize) < 1 && fabs(back.bounds.size.width - expectedSize) < 1, @"Header controls preserve the workspace size");
        int titleBefore = actions; [title sendActionsForControlEvents:UIControlEventTouchUpInside]; NSCAssert(actions == titleBefore + 1, @"Title action delivered");
        before = actions; [back sendActionsForControlEvents:UIControlEventTouchUpInside]; NSCAssert(actions == before + 1, @"Header action delivered");
        UIButton *plus = nativeButton(webview.superview, @"Add");
        NSCAssert(plus && fabs(plus.bounds.size.width - expectedSize) < 1, @"Two trailing controls preserve the workspace size");
        CGRect backFrame = [back convertRect:back.bounds toView:webview];
        CGRect plusFrame = [plus convertRect:plus.bounds toView:webview];
        printf("HEADER GEOMETRY left=%.1f right=%.1f width=%.1f viewport=%.1f\n", CGRectGetMinX(backFrame), CGRectGetMaxX(plusFrame), backFrame.size.width, width); fflush(stdout);
        NSCAssert(fabs(CGRectGetMinX(backFrame)) <= 2 && fabs(CGRectGetMaxX(plusFrame) - width) <= 2, @"Header controls align with the host gutter");
        CGRect titleFrame = [title convertRect:title.bounds toView:webview];
        CGRect searchFrame = [searchButton convertRect:searchButton.bounds toView:webview];
        printf("HEADER VERTICAL title=%.1f button=%.1f bar=%s\n", CGRectGetMidY(titleFrame), CGRectGetMidY(backFrame), NSStringFromCGRect(navigationBar(webview.superview).frame).UTF8String); fflush(stdout);
        NSCAssert(fabs(CGRectGetMidY(titleFrame) - CGRectGetMidY(backFrame)) <= 1.5, @"Title and header controls share a vertical center");
        NSCAssert(CGRectGetMinX(titleFrame) >= CGRectGetMaxX(backFrame) && CGRectGetMaxX(titleFrame) <= CGRectGetMinX(searchFrame), @"Title stays clear of both control groups");
        CGPoint searchPoint = [searchButton convertPoint:CGPointMake(CGRectGetMidX(searchButton.bounds), CGRectGetMidY(searchButton.bounds)) toView:webview.superview];
        UIView *searchHit = [webview.superview hitTest:searchPoint withEvent:nil];
        NSCAssert(searchHit == searchButton || [searchHit isDescendantOfView:searchButton], @"Search accepts a touch at its actual native position");
        [searchButton sendActionsForControlEvents:UIControlEventTouchUpInside];
        UITextField *field = searchField(webview.superview); NSCAssert(field && field.isFirstResponder && [field.text isEqual:@"retained"], @"Search retains and focuses editor");
        header[@"edgeSwipeEpoch"] = @"route-2"; call(webview,@"set",header); NSCAssert(searchField(webview.superview) == field && field.isFirstResponder && [field.text isEqual:@"retained"], @"Epoch updates retain active editor");
        NSCAssert(nativeButton(webview.superview, @"Board") == title && nativeButton(webview.superview, @"Back") == back, @"Unchanged header controls retain identity");
        NSMutableArray *headerItems = [header[@"items"] mutableCopy]; [headerItems removeObjectAtIndex:2]; header[@"items"] = headerItems;
        call(webview,@"set",header); NSCAssert(!field.isFirstResponder && ![field isDescendantOfView:webview.superview], @"Removing search releases active editor");
    }
    NSCAssert([call(webview, @"focusControl", @{@"id":@"semantic-header",@"itemId":@"search"}) containsString:@"error"], @"Removed search cannot receive focus");
    NSMutableArray *items = [NSMutableArray array];
    for (int i = 0; i < 12; i++) [items addObject:@{@"id":[NSString stringWithFormat:@"filter-%d",i],@"title":[NSString stringWithFormat:@"Filter %d",i],@"symbol":@"line.3.horizontal.decrease",@"badge":@(i == 0 ? 1 : 0),@"selected":@(i == 1),@"titleAlignment":NSNull.null}];
    NSMutableDictionary *rail = [@{@"id":@"semantic-rail",@"presentation":@"filterRail",@"header":NSNull.null,@"frame":@{@"x":@0,@"y":@140,@"width":@(width),@"height":@40},@"viewport":viewport,@"visible":@YES,@"generation":@1,@"selectedTint":@0x7c3fe1,@"items":items} mutableCopy];
    NSCAssert(![call(webview,@"set",rail) containsString:@"error"], @"Rail accepted");
    UIButton *filter = nativeButton(webview.superview, @"Filter 0, 1");
    NSCAssert(filter && [filter.superview isKindOfClass:UIScrollView.class], @"Rail owns native buttons");
    UIColor *brand = [UIColor colorWithRed:0x7c/255.0 green:0x3f/255.0 blue:0xe1/255.0 alpha:1];
    UIButton *selectedFilter = nativeButton(webview.superview, @"Filter 1");
    UIButton *inactiveFilter = nativeButton(webview.superview, @"Filter 2");
    NSCAssert(selectedFilter && !selectedFilter.selected && (selectedFilter.accessibilityTraits & UIAccessibilityTraitSelected),
        @"Active filter is a momentary button with a selected accessibility state");
    for (UIButton *active in @[selectedFilter, filter]) {
        assertSameColor(active.configuration.baseBackgroundColor, brand, active.traitCollection);
        assertSameColor(active.configuration.baseForegroundColor, UIColor.whiteColor, active.traitCollection);
        assertSameColor(titleColor(active), UIColor.whiteColor, active.traitCollection);
    }
    NSCAssert(![inactiveFilter.configuration.baseBackgroundColor isEqual:brand], @"Inactive filter keeps neutral glass");
    __block UIImage *badgeImage = nil;
    [filter.configuration.attributedTitle enumerateAttribute:NSAttachmentAttributeName inRange:NSMakeRange(0, filter.configuration.attributedTitle.length) options:0 usingBlock:^(id value, NSRange range, BOOL *stop) { (void)range; (void)stop; if (value) badgeImage = ((NSTextAttachment *)value).image; }];
    NSCAssert(badgeImage, @"Filter badge is present");
    assertAttachmentColor(badgeImage, UIColor.whiteColor, filter.traitCollection);
    UIScrollView *scroll = (UIScrollView *)filter.superview;
    CGPoint expandedPoint = CGPointMake(CGRectGetMidX(filter.frame), CGRectGetMinY(filter.frame) - 5);
    NSCAssert([scroll hitTest:expandedPoint withEvent:nil] == filter, @"Rail pill has a 44 point touch target");
    NSCAssert(scroll.contentSize.width > scroll.bounds.size.width && filter.bounds.size.height == (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPad ? 40 : 32), @"Rail scrolls with platform pills");
    [scroll setContentOffset:CGPointMake(100,0) animated:NO];
    rail[@"dark"] = @YES; call(webview,@"set",rail);
    assertSameColor(titleColor(selectedFilter), UIColor.whiteColor, selectedFilter.traitCollection);
    NSCAssert(fabs(scroll.contentOffset.x - 100) < 0.1, @"Rail offset survives updates");
    BOOL besideNeighbours = UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPad && scroll.layer.cornerRadius > 0;
    NSCAssert(scroll.clipsToBounds && (besideNeighbours || CGRectGetHeight(scroll.bounds) > CGRectGetHeight(scroll.superview.bounds)), @"Rail clips scrolled pills along its length and leaves room for a pressed pill");
    before = actions; [filter sendActionsForControlEvents:UIControlEventTouchUpInside]; NSCAssert(actions == before + 1, @"Rail action delivered");
    NSMutableDictionary *segmented = [@{@"id":@"semantic-segments",@"presentation":@"segmented",@"frame":@{@"x":@0,@"y":@190,@"width":@(width),@"height":@52},@"viewport":viewport,@"visible":@YES,@"generation":@1,@"items":@[
        @{@"id":@"logs",@"title":@"Logs",@"symbol":@"doc.text",@"badgeText":@"0",@"selected":@YES},
        @{@"id":@"errors",@"title":@"Errors",@"symbol":@"exclamationmark.triangle",@"badgeText":@"12",@"selected":NSNull.null},
        @{@"id":@"settings",@"title":@"Settings",@"symbol":@"gear",@"placement":@"trailing"}]} mutableCopy];
    NSCAssert(![call(webview,@"set",segmented) containsString:@"error"], @"Segmented surface accepted");
    [webview.superview layoutIfNeeded];
    NSCAssert(![call(webview,@"set",segmented) containsString:@"error"], @"SwiftUI segmented surface survives updates");
    call(webview,@"remove",@{@"id":@"semantic-segments"});
    printf("SEMANTIC SURFACES PASS\n"); fflush(stdout); exit(0);
}

static void checkHeaderSearch(WKWebView *webview, NSDictionary *viewport) {
    NSObject<NGSmokeSearchSurface> *surface = [NSClassFromString(@"NGSurface") new];
    [surface setValue:webview forKey:@"webview"];
    UIView *host = [surface valueForKey:@"host"];
    [webview.superview addSubview:[surface valueForKey:@"clip"]];
    CGFloat width = webview.bounds.size.width;
    NSDictionary *circle = @{@"x":@(width-112),@"y":@100,@"width":@44,@"height":@44};
    NSMutableDictionary *model = [@{@"id":@"header-search", @"presentation":@"search", @"searchInHeader":@YES,
        @"frame":circle, @"viewport":viewport, @"visible":@YES,
        @"items":@[@{@"id":@"field",@"title":@"Search",@"search":@{@"value":@"retained"}}]} mutableCopy];
    [surface apply:model];
    NSObject *search = [surface valueForKey:@"search"];
    UIView *glass = [search valueForKey:@"editingView"];
    UITextField *field = searchField(host);
    CGRect rest = host.frame;
    NSCAssert(!glass.hidden, @"Collapsed header search keeps its glass material alive");
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 100 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        [search setValue:@YES forKey:@"hasFocus"];
        model[@"frame"] = @{@"x":@64,@"y":@100,@"width":@(width-80),@"height":@44};
        [surface apply:model];
        UIViewPropertyAnimator *opening = [surface valueForKey:@"searchHeaderAnimator"];
        NSCAssert(opening.state == UIViewAnimatingStateActive, @"Header expansion is a native animation");
        [surface apply:model];
        NSCAssert([surface valueForKey:@"searchHeaderAnimator"] == opening, @"Unchanged web updates do not restart the animation");
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 70 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            CALayer *presentation = host.layer.presentationLayer;
            NSCAssert(presentation && presentation.bounds.size.width > rest.size.width && presentation.bounds.size.width < host.bounds.size.width, @"UIKit renders intermediate geometry instead of jumping to the destination");
            NSCAssert([search valueForKey:@"editingView"] == glass && !glass.hidden && searchField(host) == field, @"Opening preserves material and editor identity");
            translateHeaderSearch(surface, model, 28, 17);
            [search setValue:@NO forKey:@"hasFocus"];
            model[@"frame"] = circle;
            [surface apply:model];
            NSCAssert(!glass.hidden && ((UIViewPropertyAnimator *)[surface valueForKey:@"searchHeaderAnimator"]).state == UIViewAnimatingStateActive, @"Closing reverses the current transition without replacing the glass");
            translateHeaderSearch(surface, model, -12, 9);
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 350 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
                NSCAssert(CGRectEqualToRect(host.frame, CGRectOffset(rest, -12, 9)) && !glass.hidden, @"Closing returns the same glass to the translated circle");
                NSCAssert(CGAffineTransformIsIdentity(host.transform), @"Completed morph folds translation into its settled frame");
                NSCAssert(!((UIView *)[search valueForKey:@"collapsedButton"]).hidden && [field.text isEqualToString:@"retained"], @"The collapsed hit target returns without losing the query");
                NSCAssert([surface valueForKey:@"searchHeaderAnimator"] == nil, @"Finished transition releases its animator");
                [surface dispose];
                printf("HEADER SEARCH PASS: persistent glass, native intermediate frames, translated opening and closing, interruption, retained query\n"); fflush(stdout);
                exit(0);
            });
        });
    });
}

/** A chat composer's field between two round buttons, to type into by hand. */
static void demoTextArea(WKWebView *webview, NSDictionary *viewport) {
    CGFloat width = webview.bounds.size.width, height = webview.bounds.size.height, bottom = height - 40;
    call(webview, @"set", @{@"id":@"field", @"presentation":@"textArea", @"keyboardGap":@8, @"viewport":viewport, @"visible":@YES,
        @"frame":@{@"x":@62,@"y":@(bottom-40),@"width":@(width-124),@"height":@40},
        @"items":@[@{@"id":@"text",@"title":@"Message",@"symbol":@"",@"textArea":@{@"value":@"",@"revision":@0,
            @"placeholder":@"Message",@"minHeight":@40,@"maxHeight":@220,@"accessorySymbol":@"mic",@"acceptsFiles":@YES}}]});
    call(webview, @"set", @{@"id":@"plus", @"presentation":@"buttons", @"keyboardGap":@8, @"viewport":viewport, @"visible":@YES, @"compact":@YES,
        @"frame":@{@"x":@16,@"y":@(bottom-40),@"width":@40,@"height":@40},
        @"items":@[@{@"id":@"add",@"title":@"Add",@"symbol":@"plus",@"frame":@{@"x":@0,@"y":@0,@"width":@40,@"height":@40}}]});
}

static void checkSearchDismissal(WKWebView *webview, NSDictionary *viewport) {
    NSObject<NGSmokeSearchSurface> *surface = [NSClassFromString(@"NGSurface") new];
    [surface setValue:webview forKey:@"webview"];
    UIView *host = [surface valueForKey:@"host"];
    [webview.superview addSubview:[surface valueForKey:@"clip"]];
    CGFloat width = webview.bounds.size.width, height = webview.bounds.size.height;
    NSMutableDictionary *model = [@{@"id":@"search-dismissal", @"presentation":@"search",
        @"frame":@{@"x":@(width-72),@"y":@(height-80),@"width":@56,@"height":@56},
        @"viewport":viewport, @"visible":@YES,
        @"items":@[@{@"id":@"field",@"title":@"Search",@"search":@{@"value":@"retained query"}}]} mutableCopy];
    [surface apply:model];
    CGRect rest = host.frame;
    NSObject *search = [surface valueForKey:@"search"];
    void (^focusChanged)(BOOL) = [search valueForKey:@"focused"];
    [search setValue:@YES forKey:@"hasFocus"];
    focusChanged(YES);
    NSCAssert(CGRectEqualToRect([[surface valueForKey:@"searchRestFrame"] CGRectValue], rest), @"Focus captures the circle before React expands it");
    // Reproduce the delayed web measurement: it still describes the expanded field above
    // the keyboard when native starts closing. Native must keep control until it settles.
    model[@"frame"] = @{@"x":@16,@"y":@(height/2),@"width":@(width-32),@"height":@48};
    [surface apply:model];
    NSCAssert(CGRectEqualToRect(host.frame, rest), @"Focus holds the circle for the keyboard morph");
    // The keyboard raised the field: closing starts from the expanded frame.
    host.frame = CGRectMake(16, height / 2, width - 32, 48);
    [search setValue:@NO forKey:@"hasFocus"];
    focusChanged(NO);
    [surface setValue:@YES forKey:@"searchKeyboardDriven"];
    CGRect end = [webview.superview convertRect:CGRectMake(0,height,width,300) toCoordinateSpace:webview.window.screen.coordinateSpace];
    NSDictionary *(^info)(NSTimeInterval) = ^NSDictionary *(NSTimeInterval duration) {
        return @{UIKeyboardFrameEndUserInfoKey:[NSValue valueWithCGRect:end],
            UIKeyboardAnimationDurationUserInfoKey:@(duration), UIKeyboardAnimationCurveUserInfoKey:@7};
    };
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 100 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
        [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillChangeFrameNotification object:nil userInfo:info(0.3)];
        [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillHideNotification object:nil userInfo:info(0.3)];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 60 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
            NSCAssert([[surface valueForKey:@"searchKeyboardDriven"] boolValue], @"Duplicate hide notification must not release native geometry early");
            NSCAssert(CGRectEqualToRect(host.frame, rest), @"Closing must not jump back to the stale expanded web frame");
            // Interrupt an in-flight close with a new keyboard frame. The old completion
            // must not finalize the replacement transition either.
            CGRect shifted = CGRectOffset(rest, 0, -20);
            [surface setValue:[NSValue valueWithCGRect:shifted] forKey:@"searchRestFrame"];
            [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillChangeFrameNotification object:nil userInfo:info(0.35)];
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 60 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
                NSCAssert([[surface valueForKey:@"searchKeyboardDriven"] boolValue], @"Interrupted completion cannot release the current transition");
                NSCAssert(CGRectEqualToRect(host.frame, shifted), @"Interrupted close keeps its latest native destination");
                // Keep the expanded web model stale beyond the native animation completion.
                dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 450 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
                    NSCAssert(![[surface valueForKey:@"searchKeyboardDriven"] boolValue], @"Completed close returns ownership to web layout");
                    NSCAssert(CGRectEqualToRect(host.frame, shifted), @"Settled search ignores the stale expanded web model");
                    [surface apply:model];
                    [surface move:model];
                    NSCAssert(CGRectEqualToRect(host.frame, shifted), @"Late apply and move cannot reopen a dismissed search");
                    model[@"frame"] = @{@"x":@(width-72),@"y":@(height-110),@"width":@56,@"height":@56};
                    [surface apply:model];
                    NSCAssert(CGRectEqualToRect(host.frame, CGRectOffset(rest, 0, -30)), @"Fresh collapsed geometry takes ownership after dismissal");
                    NSCAssert([searchField(host).text isEqualToString:@"retained query"], @"Closing preserves the search query");
                    // On the next focus, UIKit may notify keyboard geometry before the field
                    // delegate reports focus. The previous session's resting frame is obsolete.
                    CGRect nextRest = host.frame;
                    UITextField *field = searchField(host);
                    id<UITextFieldDelegate> delegate = field.delegate;
                    field.delegate = nil;
                    [field becomeFirstResponder];
                    CGRect raised = [webview.superview convertRect:CGRectMake(0,height/2,width,height/2) toCoordinateSpace:webview.window.screen.coordinateSpace];
                    NSMutableDictionary *raisedInfo = [info(0) mutableCopy];
                    raisedInfo[UIKeyboardFrameEndUserInfoKey] = [NSValue valueWithCGRect:raised];
                    [NSNotificationCenter.defaultCenter postNotificationName:UIKeyboardWillChangeFrameNotification object:nil userInfo:raisedInfo];
                    NSCAssert(CGRectEqualToRect([[surface valueForKey:@"searchRestFrame"] CGRectValue], nextRest), @"Keyboard before focus captures the current circle, not the previous session");
                    field.delegate = delegate;
                    [search setValue:@YES forKey:@"hasFocus"];
                    focusChanged(YES);
                    NSCAssert(CGRectEqualToRect([[surface valueForKey:@"searchRestFrame"] CGRectValue], nextRest), @"Late focus preserves the keyboard's resting capture");
                    [surface dispose];
                    printf("SEARCH DISMISSAL PASS: duplicate notifications, interrupted close, geometry handoff, retained query\n"); fflush(stdout);
                    exit(0);
                });
            });
        });
    });
}

@interface NGSmokeMenuAnimator : NSObject <UIContextMenuInteractionAnimating>
@property(nonatomic, copy) void (^animations)(void);
@property(nonatomic, copy) void (^completion)(void);
@end
@implementation NGSmokeMenuAnimator
- (void)addAnimations:(void (^)(void))animations { self.animations = animations; }
- (void)addCompletion:(void (^)(void))completion { self.completion = completion; }
@end

static void checkMenuPreview(WKWebView *webview) {
    NSObject<UIContextMenuInteractionDelegate> *owner = [NSClassFromString(@"NGMenuInteraction") new];
    [owner setValue:webview forKey:@"webview"];
    UIContextMenuInteraction *interaction = [[UIContextMenuInteraction alloc] initWithDelegate:owner];
    __block NSInteger answers = 0;
    UIImage *image = [UIImage systemImageNamed:@"bubble.left"];
    for (NSInteger index = 1; index <= 3; index++) {
        NSObject *gesture = [NSClassFromString(@"NGMenuGesture") new];
        [gesture setValue:@(index) forKey:@"identifier"];
        [gesture setValue:[NSValue valueWithCGRect:CGRectMake(16, 200, 300, 72)] forKey:@"source"];
        [gesture setValue:image forKey:@"image"];
        [gesture setValue:[UIMenu menuWithTitle:@"" children:@[]] forKey:@"menu"];
        [gesture setValue:[^(NSDictionary *answer) {
            NSCAssert(answer[@"actionId"] == NSNull.null, @"Cancellation does not select an action");
            answers++;
        } copy] forKey:@"answer"];
        [owner setValue:gesture forKey:@"pending"];
        UIContextMenuConfiguration *config = [owner contextMenuInteraction:interaction configurationForMenuAtLocation:CGPointMake(30, 220)];
        NSCAssert(config != nil, @"The same row can be long pressed again");
        UITargetedPreview *highlight = [owner contextMenuInteraction:interaction previewForHighlightingMenuWithConfiguration:config];
        NGSmokeMenuAnimator *animator = [NGSmokeMenuAnimator new];
        [owner contextMenuInteraction:interaction willEndForConfiguration:config animator:animator];
        UITargetedPreview *dismissal = [owner contextMenuInteraction:interaction previewForDismissingMenuWithConfiguration:config];
        NSCAssert(highlight.view == dismissal.view, @"Highlight and dismissal must share one live preview");
        if (@available(iOS 16.0, *)) {
            UITargetedPreview *modern = [owner contextMenuInteraction:interaction configuration:config dismissalPreviewForItemWithIdentifier:config.identifier];
            NSCAssert(modern.view == highlight.view, @"All UIKit preview callbacks share the same view");
        }
        NSCAssert(highlight.view.alpha == 1, @"A fresh press has a visible preview");
        animator.animations();
        NSCAssert(highlight.view.alpha == 0, @"The fixed snapshot fades during UIKit dismissal before scrolling resumes");
        animator.completion();
        NSCAssert(((UIImageView *)highlight.view).image == nil, @"UIKit cannot retain stale row pixels after dismissal");
        NSCAssert([owner valueForKey:@"active"] == nil && [owner valueForKey:@"dismissing"] == nil, @"Dismissal releases the gesture");
        NSCAssert(answers == index, @"Each cancelled gesture completes exactly once");
    }
    printf("MENU PREVIEW PASS: shared live preview, synchronized fade, released image, repeat cancellation\n"); fflush(stdout);
    exit(0);
}

@interface NGSmokeEdgePan : UIPanGestureRecognizer
@property(nonatomic) UIGestureRecognizerState testState;
@property(nonatomic) NSUInteger touchCount;
@property(nonatomic) CGPoint distance;
@end
@implementation NGSmokeEdgePan
- (UIGestureRecognizerState)state { return self.testState; }
- (NSUInteger)numberOfTouches { return self.touchCount; }
- (CGPoint)translationInView:(UIView *)view { (void)view; return self.distance; }
@end
@interface NGSmokeTouch : UITouch
@property(nonatomic, strong) UIView *target;
@end
@implementation NGSmokeTouch
- (UIView *)view { return self.target; }
- (CGPoint)locationInView:(UIView *)view { return [self.target convertPoint:CGPointZero toView:view]; }
@end
@protocol NGEdgeTest <UIGestureRecognizerDelegate>
- (void)changed:(UIPanGestureRecognizer *)recognizer;
@end
static void checkEdgeAdapter(WKWebView *webview, NSDictionary *viewport) {
    NSMutableDictionary *model = [@{
        @"id": @"edge-test", @"generation": @1, @"edgeSwipeEpoch": @"route-one", @"presentation": @"buttons",
        @"frame": @{@"x":@16, @"y":@100, @"width":@44, @"height":@44}, @"viewport": viewport,
        @"visible": @YES, @"interactive": @YES, @"compact": @YES,
        @"items": @[@{@"id":@"action", @"title":@"Navigation", @"symbol":@"sidebar.left", @"frame":@{@"x":@0,@"y":@0,@"width":@44,@"height":@44}}]
    } mutableCopy];
    edgeEvents = [NSMutableArray new];
    call(webview, @"set", model);
    UIPanGestureRecognizer *installed = nil;
    for (UIGestureRecognizer *gesture in webview.superview.gestureRecognizers)
        if ([NSStringFromClass(gesture.delegate.class) isEqualToString:@"NGEdgeAdapter"]) installed = (id)gesture;
    NSCAssert(installed && installed.cancelsTouchesInView, @"A single native edge adapter cancels a recognized button tap");
    id<NGEdgeTest> adapter = (id)installed.delegate;
    NGSmokeEdgePan *pan = [NGSmokeEdgePan new]; pan.distance = CGPointMake(80, 0);
    NGSmokeTouch *touch = [NGSmokeTouch new]; touch.target = webview;
    NSCAssert(![adapter gestureRecognizer:pan shouldReceiveTouch:touch], @"DOM touches stay with scrolling owners");
    UIButton *button = nativeButton(webview.superview, @"Navigation"); touch.target = button;
    NSCAssert([adapter gestureRecognizer:pan shouldReceiveTouch:touch], @"Only the opted-in leading native host receives edge navigation");
    NSCAssert([adapter gestureRecognizerShouldBegin:pan], @"Horizontal intent is accepted");
    pan.testState = UIGestureRecognizerStateBegan; [adapter changed:pan];
    pan.touchCount = 1; touch.target = webview;
    NSCAssert(![adapter gestureRecognizer:pan shouldReceiveTouch:touch], @"A second finger cannot replace the active native gesture");
    model[@"interactive"] = @NO; call(webview, @"set", model);
    pan.testState = UIGestureRecognizerStateChanged; [adapter changed:pan];
    NSCAssert([edgeEvents.lastObject[@"phase"] isEqualToString:@"changed"], @"Opening navigation keeps its claimed gesture alive");
    call(webview, @"remove", @{@"id": @"edge-test"});
    NSCAssert([edgeEvents.lastObject[@"phase"] isEqualToString:@"cancelled"], @"Disposal delivers a terminal cancel before releasing the callback");
    NSUInteger count = edgeEvents.count;
    pan.testState = UIGestureRecognizerStateEnded; [adapter changed:pan];
    NSCAssert(edgeEvents.count == count, @"Disposed gestures never deliver a second terminal event");
    model[@"interactive"] = @YES; model[@"generation"] = @2; call(webview, @"set", model);
    pan.touchCount = 0; pan.distance = CGPointMake(1, 40); touch.target = nativeButton(webview.superview, @"Navigation");
    NSCAssert([adapter gestureRecognizer:pan shouldReceiveTouch:touch] && ![adapter gestureRecognizerShouldBegin:pan], @"Vertical movement preserves the native button interaction");
    count = edgeEvents.count;
    native_glass_reset((__bridge void *)webview);
    NSCAssert(edgeEvents.count == count, @"A declined vertical sequence never emits navigation phases");
    printf("EDGE_ADAPTER_PASS\n"); fflush(stdout);
}
static UITabBar *nativeTabBar(UIView *view) {
    if ([view isKindOfClass:UITabBar.class]) return (UITabBar *)view;
    for (UIView *child in view.subviews) { UITabBar *bar = nativeTabBar(child); if (bar) return bar; }
    return nil;
}
static void checkTabBarRecovery(WKWebView *webview, NSMutableDictionary *model) {
    NSMutableDictionary *item = [model[@"items"][0] mutableCopy];
    item[@"image"] = @"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
    model[@"items"] = @[item]; model[@"compact"] = @YES; model[@"visible"] = @NO;
    UIView *detachedParent = [[UIView alloc] initWithFrame:webview.bounds];
    WKWebView *detached = [[WKWebView alloc] initWithFrame:detachedParent.bounds];
    [detachedParent addSubview:detached];
    NSCAssert(![call(detached, @"set", model) containsString:@"error"], @"A hidden tab bar can await its first window layout without destroying the surface");
    native_glass_reset((__bridge void *)detached);
    model[@"visible"] = @YES;
    NSCAssert(![call(webview, @"set", model) containsString:@"error"], @"Visible tab bar configures");
    UITabBar *bar = nativeTabBar(webview.superview);
    UITabBarItem *tab = bar.items.firstObject;
    NSCAssert(tab && !tab.title.length && [tab.accessibilityLabel isEqualToString:item[@"title"]], @"Compact tabs hide visual labels but preserve VoiceOver labels");
    NSCAssert(tab.image && !tab.image.isSymbolImage && tab.image.renderingMode == UIImageRenderingModeAlwaysTemplate, @"Original application artwork takes precedence over the SF fallback");
    model[@"visible"] = @NO;
    NSCAssert(![call(webview, @"set", model) containsString:@"error"], @"Modal hiding preserves the tab surface");
    model[@"visible"] = @YES;
    NSCAssert(![call(webview, @"set", model) containsString:@"error"], @"Closing a modal restores the tab surface");
    NSCAssert(nativeTabBar(webview.superview) == bar && bar.items.firstObject == tab && !bar.superview.hidden, @"Restoration retains native tab identity and artwork");
    CGFloat inset = [[NSJSONSerialization JSONObjectWithData:[call(webview, @"set", model) dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil][@"bottomInset"] doubleValue];
    CGPoint bottom = CGPointMake(CGRectGetMidX(bar.bounds), CGRectGetMaxY(bar.bounds) - bar.superview.safeAreaInsets.bottom);
    CGPoint expandedBottom = [bar convertPoint:bottom toView:bar.superview];
    model[@"minimized"] = @YES;
    NSDictionary *shrunk = [NSJSONSerialization JSONObjectWithData:[call(webview, @"set", model) dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
    CGPoint minimizedBottom = [bar convertPoint:bottom toView:bar.superview];
    NSCAssert(fabs(bar.transform.a - 0.78) < 0.001 && bar.transform.d >= 0.78 && bar.transform.d <= 1 && fabs(minimizedBottom.y - expandedBottom.y) < 0.5, @"Minimization narrows the bar independently while preserving the visible safe-area bottom edge");
    NSCAssert(fabs([shrunk[@"bottomInset"] doubleValue] - inset) < 0.5, @"Minimization never shrinks the content's reserved inset");
    NSCAssert((bar.bounds.size.height - bar.superview.safeAreaInsets.bottom) * bar.transform.d >= 44, @"Minimized tabs retain the minimum touch height");
    model[@"minimized"] = @NO;
    call(webview, @"set", model);
    NSCAssert(CGAffineTransformIsIdentity(bar.transform) && bar.items.firstObject == tab, @"A reverse transition restores geometry without replacing tab items");
    CGRect originalFrame = bar.superview.frame;
    model[@"interactive"] = @NO;
    for (NSNumber *x in @[@80, @160, @320, @160, @0]) {
        model[@"translation"] = @{@"x":x, @"y":@0};
        call(webview, @"set", model);
        NSCAssert(nativeTabBar(webview.superview) == bar && bar.items.firstObject == tab && !bar.superview.hidden, @"Navigation motion preserves the actual native bar and items");
        NSCAssert(fabs(CGRectGetMinX(bar.superview.frame) - CGRectGetMinX(originalFrame) - x.doubleValue) < 0.5, @"The full-width native host follows the workspace translation");
        NSCAssert(!bar.superview.userInteractionEnabled && bar.superview.accessibilityElementsHidden && tab.enabled, @"Revealed navigation disables background input without dimming native controls");
        CGPoint point = [bar convertPoint:CGPointMake(CGRectGetMidX(bar.bounds), CGRectGetMidY(bar.bounds)) toView:webview.superview];
        UIView *hit = [webview.superview hitTest:point withEvent:nil];
        NSCAssert(hit != bar && ![hit isDescendantOfView:bar], @"Background tabs do not intercept the navigation overlay");
    }
    model[@"interactive"] = @YES; call(webview, @"set", model);
    NSCAssert(bar.superview.userInteractionEnabled && !bar.superview.accessibilityElementsHidden && nativeTabBar(webview.superview) == bar, @"Closing navigation restores input on the original bar");
    printf("UIKIT BACKGROUND TRANSLATION PASS: native identity, translation, appearance and input isolation\n"); fflush(stdout);
    printf("UIKIT TAB RECOVERY PASS: hidden bootstrap, modal hide/show, original artwork and compact accessibility\n"); fflush(stdout);
}
#endif
#if TARGET_OS_OSX
static void showTitleBaselines(WKWebView *webview, NSDictionary *viewport) {
    NSImage *plus = [NSImage imageWithSize:NSMakeSize(24,24) flipped:NO drawingHandler:^BOOL(NSRect bounds) {
        (void)bounds; [NSColor.blackColor setStroke]; NSBezierPath *path = [NSBezierPath bezierPath];
        path.lineWidth=2; path.lineCapStyle=NSLineCapStyleRound;
        [path moveToPoint:NSMakePoint(12,5)]; [path lineToPoint:NSMakePoint(12,19)];
        [path moveToPoint:NSMakePoint(5,12)]; [path lineToPoint:NSMakePoint(19,12)]; [path stroke]; return YES;
    }];
    NSData *png = [[NSBitmapImageRep imageRepWithData:plus.TIFFRepresentation] representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    NSString *artwork = [@"data:image/png;base64," stringByAppendingString:[png base64EncodedStringWithOptions:0]];
    [webview evaluateJavaScript:@"document.body.innerHTML='<h1>AppKit title alignment</h1><p>Rows: 14, 16, 18 pt. Russian / English / badge + disclosure.</p>';document.body.style.cssText='margin:0;padding:16px;background:#f4f4f8;color:#222;font:16px system-ui;background-image:linear-gradient(#ccd2dd66 1px,transparent 1px),linear-gradient(90deg,#ccd2dd66 1px,transparent 1px);background-size:8px 8px'" completionHandler:nil];
    NSArray *titles = @[@"Создать проект", @"Create project", @"Status"];
    for (NSUInteger row=0; row<3; row++) {
        NSMutableArray *items = [NSMutableArray new];
        for (NSUInteger column=0; column<3; column++) {
            [items addObject:@{@"id":[NSString stringWithFormat:@"title-%lu",(unsigned long)column], @"title":titles[column], @"symbol":@"plus", @"image":artwork, @"iconSize":@20, @"fontSize":@(14+row*2), @"fontWeight":@600, @"prominent":@(column<2), @"badge":@(column==2 ? 7 : 0), @"disclosure":@(column==2), @"frame":@{@"x":@(column*256),@"y":@0,@"width":@244,@"height":@40}}];
        }
        NSDictionary *model = @{@"id":[NSString stringWithFormat:@"baseline-%lu",(unsigned long)row], @"presentation":@"buttons", @"frame":@{@"x":@16,@"y":@(120+row*80),@"width":@768,@"height":@40}, @"viewport":viewport, @"items":items, @"visible":@YES, @"compact":@NO, @"dark":@NO};
        call(webview,@"set",model);
    }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--title-baseline-reference"]) {
        NSMutableArray *views = [NSMutableArray arrayWithArray:webview.superview.subviews];
        for (NSUInteger index=0; index<views.count; index++) {
            NSView *view = views[index]; [views addObjectsFromArray:view.subviews];
            if ([view isKindOfClass:NSButton.class]) {
                NSButton *button = (NSButton *)view;
                NSMutableAttributedString *title = [button.attributedTitle mutableCopy];
                [title removeAttribute:NSBaselineOffsetAttributeName range:NSMakeRange(0,title.length)]; button.attributedTitle=title;
            }
        }
    }
    printf("TITLE BASELINE MATRIX window=%ld scale=%g\n", (long)webview.window.windowNumber, webview.window.backingScaleFactor); fflush(stdout);
}
#else
static void checkSearchRefresh(WKWebView *webview, UIView *root, NSDictionary *original) {
    UITextField *field = searchField(root);
    NSCAssert(field, @"A native search field exists before refresh");
    NSCAssert([field becomeFirstResponder], @"The native editor accepts focus before refresh");
    NSString *image = @"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
    for (NSNumber *width in @[@40, @280, @40]) {
        NSMutableDictionary *model = [original mutableCopy];
        NSMutableDictionary *frame = [model[@"frame"] mutableCopy]; frame[@"width"] = width; model[@"frame"] = frame;
        NSMutableDictionary *item = [model[@"items"][0] mutableCopy];
        item[@"image"] = image; item[@"iconSize"] = @16; item[@"frame"] = @{@"x":@0, @"y":@0, @"width":width, @"height":@40}; model[@"items"] = @[item];
        for (int update=0; update<3; update++) {
            NSCAssert(![call(webview, @"set", model) containsString:@"error"], @"Repeated search refresh succeeds");
            NSCAssert(searchField(root) == field, @"Search refresh preserves the editor identity");
            NSCAssert(field.isFirstResponder, @"Search refresh preserves keyboard focus");
            CGRect icon = field.leftView.frame;
            NSCAssert(fabs(CGRectGetMidY(icon) - CGRectGetMidY(field.bounds)) < 0.5, @"Same-size refresh keeps the icon vertically centered");
            if (width.doubleValue == 40) {
                NSCAssert(fabs(CGRectGetMidX(icon) - CGRectGetMidX(field.bounds)) < 0.5, @"Collapsed refresh keeps the icon horizontally centered");
            } else {
                NSCAssert(fabs(CGRectGetMinX(icon) - 6) < 0.5, @"Expanded search preserves its leading icon inset");
                NSCAssert(CGRectGetMinX([field editingRectForBounds:field.bounds]) - CGRectGetMaxX(icon) >= 8, @"Expanded text stays clear of the icon");
            }
        }
    }
    [field resignFirstResponder];
    UIButton *trigger = nativeButton(root, @"Native search");
    NSCAssert(trigger && !trigger.hidden && trigger.pointerInteractionEnabled, @"Collapsed search exposes a native glass button with system pointer interaction");
    field.text = @"Retained native query";
    [trigger sendActionsForControlEvents:UIControlEventTouchUpInside];
    NSCAssert(field.isFirstResponder && trigger.hidden && searchField(root) == field && [field.text isEqualToString:@"Retained native query"], @"Native button activation focuses the existing editor without losing its query");
    [field resignFirstResponder];
    NSCAssert(!trigger.hidden, @"Blur restores the same collapsed native button");
    NSCAssert(![call(webview, @"focusControl", @{@"id":@"search", @"itemId":@"field"}) containsString:@"error"] && field.isFirstResponder && trigger.hidden, @"Keyboard focus reveals the same native editor behind the collapsed button");
    [field resignFirstResponder];
    printf("UIKIT SEARCH REFRESH PASS: repeated collapsed/expanded updates preserve icon center and editor\n"); fflush(stdout);
}
static void checkButtonForeground(WKWebView *webview, UIView *root, NSDictionary *viewport, CGFloat top) {
    if (@available(iOS 26.0, *)) {
        NSMutableArray *cases = [NSMutableArray new];
        for (NSNumber *dark in @[@NO, @YES]) for (NSNumber *enabled in @[@YES, @NO]) for (NSNumber *prominent in @[@YES, @NO]) {
            NSString *identifier = [NSString stringWithFormat:@"foreground-%@-%@-%@", dark, enabled, prominent];
            NSString *title = prominent.boolValue ? @"Create item" : @"Regular action";
            CGFloat y = top + (enabled.boolValue ? 0 : 112) + (prominent.boolValue ? 0 : 56);
            NSDictionary *item = @{@"id":@"action", @"title":title, @"symbol":@"plus", @"prominent":prominent, @"disabled":@(!enabled.boolValue), @"badge":@7, @"disclosure":@YES, @"frame":@{@"x":@0,@"y":@0,@"width":@240,@"height":@44}};
            NSDictionary *model = @{@"id":identifier, @"presentation":@"buttons", @"frame":@{@"x":@(16 + dark.intValue*260),@"y":@(y),@"width":@240,@"height":@44}, @"viewport":viewport, @"items":@[item], @"visible":@YES, @"dark":dark};
            NSCAssert(![call(webview, @"set", model) containsString:@"error"], @"Foreground test button configures");
            UIButton *button = nativeButton(root, [title stringByAppendingString:@", 7"]);
            NSCAssert(button, @"The configured button is present");
            NSCAssert(button.pointerInteractionEnabled, @"Native buttons retain the built-in system pointer effect");
            BOOL bridgeHover = NO;
            for (UIGestureRecognizer *gesture in button.gestureRecognizers) {
                if ([gesture.name isEqualToString:@"native-glass-hover"]) {
                    bridgeHover = YES;
                    NSCAssert(!gesture.cancelsTouchesInView, @"Bridge hover must not cancel native button tracking");
                }
            }
            NSCAssert(bridgeHover, @"The native control retains its bridge hover listener");
            if (enabled.boolValue) {
                button.highlighted = YES; call(webview, @"set", model);
                NSCAssert(button.highlighted, @"Geometry refresh preserves the system press state");
                button.highlighted = NO;
            }
            button.accessibilityLabel = identifier;
            NSAttributedString *attributed = button.configuration.attributedTitle;
            __block NSUInteger attachments = 0;
            [attributed enumerateAttribute:NSAttachmentAttributeName inRange:NSMakeRange(0, attributed.length) options:0 usingBlock:^(id value, NSRange range, BOOL *stop) { (void)range; (void)stop; if (value) attachments++; }];
            NSCAssert(attachments == 2, @"Badge and disclosure survive foreground configuration");
            UIColor *expected;
            UIButton *reference = [UIButton buttonWithType:UIButtonTypeSystem];
            if (prominent.boolValue) {
                UIButtonConfiguration *referenceStyle = [UIButtonConfiguration prominentGlassButtonConfiguration];
                referenceStyle.title = title; reference.configuration = referenceStyle;
                reference.enabled = enabled.boolValue; reference.frame = CGRectMake(-300, 0, 240, 44);
                reference.overrideUserInterfaceStyle = dark.boolValue ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
                [root addSubview:reference];
                expected = UIColor.clearColor;
                NSCAssert(![attributed attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:nil], @"Prominent text delegates foreground to UIKit");
            } else expected = [(dark.boolValue ? UIColor.whiteColor : UIColor.blackColor) colorWithAlphaComponent:enabled.boolValue ? 1 : 0.35];
            [cases addObject:@{@"button":button, @"reference":reference, @"expected":expected, @"prominent":prominent}];
        }
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC / 5), dispatch_get_main_queue(), ^{
            for (NSDictionary *entry in cases) {
                UIButton *button = entry[@"button"], *reference = entry[@"reference"];
                UIColor *expected = [entry[@"prominent"] boolValue] ? titleColor(reference) : entry[@"expected"];
                printf("FOREGROUND STATE %s traits=%ld reference=%ld\n", button.accessibilityLabel.UTF8String, (long)button.traitCollection.userInterfaceStyle, (long)reference.traitCollection.userInterfaceStyle); fflush(stdout);
                assertSameColor(titleColor(button), expected, button.traitCollection);
                if ([entry[@"prominent"] boolValue]) {
                    NSAttributedString *rendered = button.titleLabel.attributedText;
                    [rendered enumerateAttribute:NSAttachmentAttributeName inRange:NSMakeRange(0, rendered.length) options:0 usingBlock:^(id value, NSRange range, BOOL *stop) {
                        (void)range; (void)stop;
                        NSTextAttachment *attachment = value;
                        if (attachment.image) {
                            // UIKit retains source attachments in titleLabel; its transformer supplies the rendered copies.
                            NSDictionary *attributes = button.configuration.titleTextAttributesTransformer(@{NSAttachmentAttributeName:attachment, NSForegroundColorAttributeName:expected});
                            NSTextAttachment *transformed = attributes[NSAttachmentAttributeName];
                            NSCAssert(CGRectEqualToRect(transformed.bounds, attachment.bounds), @"Semantic tint preserves attachment geometry");
                            assertAttachmentColor(transformed.image, expected, button.traitCollection);
                        }
                    }];
                }
                [reference removeFromSuperview];
            }
            printf("UIKIT FOREGROUND PASS: prominent matches system; regular palette, enabled/disabled, light/dark, badges/disclosure preserved\n"); fflush(stdout);
        });
    }
}
#endif
@interface Demo : NGController <WKNavigationDelegate>
@property(nonatomic, strong) WKWebView *webview;
@end
@implementation Demo
- (void)loadView {
#if TARGET_OS_OSX
    self.view = [[NSView alloc] initWithFrame:NSMakeRect(0,0,800,640)];
#else
    self.view = [[UIView alloc] initWithFrame:UIScreen.mainScreen.bounds];
#endif
    self.webview = [[WKWebView alloc] initWithFrame:self.view.bounds];
    self.webview.navigationDelegate = self;
    demoWebview = self.webview;
#if TARGET_OS_OSX
    self.webview.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
#else
    self.webview.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
#endif
    [self.view addSubview:self.webview];
    [self.webview loadHTMLString:@"<meta name='viewport' content='width=device-width,initial-scale=1'><style>body{font:16px system-ui;background:#12101c;color:white;margin:0;padding:110px 24px 30px}h1{font-size:28px}i{display:block;height:100px;border-radius:24px;margin:12px;background:linear-gradient(120deg,#713ce8,#19caa6)}i:nth-child(2n){background:linear-gradient(120deg,#ff7575,#ae4ceb)}.moving{position:fixed;top:0;left:0;right:0;height:100px;background:linear-gradient(90deg,#472287,#18b2bc,#cc4866);background-size:250% 100%;animation:slide 4s infinite alternate}@keyframes slide{to{background-position:100%}}</style><div class='moving'></div><h1>Native Liquid Glass</h1><p>Public AppKit/UIKit material samples live HTML. The labels and buttons above it are native.</p><p>Scroll the HTML; tap the native buttons.</p><p id='status'>Waiting for native action</p><i></i><i></i><i></i><i></i><i></i><input placeholder='Keyboard test'>" baseURL:nil];
}
- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    CGFloat width = webView.bounds.size.width;
    CGFloat height = webView.bounds.size.height;
    NSDictionary *viewport = @{ @"x":@0, @"y":@0, @"width":@(width), @"height":@(height) };
#if TARGET_OS_OSX
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-title-baselines"]) { showTitleBaselines(webView,viewport); return; }
#endif
#if !TARGET_OS_OSX
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-dock-focus-height"]) { checkDockFocusHeight(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-semantic-header-morph"]) { checkSemanticHeaderMorph(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-header-menu"]) { checkHeaderMenu(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-ipad-tab-bar"]) { checkTabletTabBar(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-header-search-swap"]) { checkHeaderSearchSwap(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-header-handoff"]) { checkHeaderHandoff(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-header-motion"] || [NSProcessInfo.processInfo.arguments containsObject:@"--preview-header-motion"]) { checkHeaderMotion(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-header-route-motion"]) { checkHeaderRouteMotion(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-header-search-handoff"]) { checkHeaderSearchHandoff(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-semantic-narrow"]) {
        CGRect frame = webView.frame; frame.size.width = 375; webView.frame = frame;
        checkSemanticSurfaces(webView, @{@"x":@0,@"y":@0,@"width":@375,@"height":@(height)}); return;
    }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-semantic-search-persistence"]) { checkSemanticSearchPersistence(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-native-sheet"]) { checkNativeSheet(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-semantic-surfaces"]) { checkSemanticSurfaces(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-header-search"]) { checkHeaderSearch(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-search-dismissal"]) { checkSearchDismissal(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--demo-text-area"]) { demoTextArea(webView, viewport); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-menu-preview"]) { checkMenuPreview(webView); return; }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-edge-adapter"]) { checkEdgeAdapter(webView, viewport); return; }
#endif
    NSMutableArray *items = [NSMutableArray new];
    NSArray *titles = @[@"Home", @"Projects", @"Tasks", @"Map"];
    NSArray *symbols = @[@"house", @"square.stack.3d.up", @"checklist", @"map"];
    for (int i=0; i<4; i++) [items addObject:@{@"id":[NSString stringWithFormat:@"item-%d",i], @"title":titles[i], @"symbol":symbols[i], @"badge":@(i == 1 ? 7 : 0), @"frame":@{@"x":@(i*(width-32)/4),@"y":@4,@"width":@((width-32)/4),@"height":@52}}];
#if TARGET_OS_OSX
    CGFloat top = 24;
#else
    CGFloat top = webView.safeAreaInsets.top + 12;
#endif
    NSDictionary *config = @{@"id":@"smoke",@"presentation":@"buttons",@"frame":@{@"x":@16,@"y":@(top),@"width":@(width-32),@"height":@60},@"viewport":viewport,@"items":items,@"selectedId":@"item-0",@"visible":@YES,@"compact":@NO,@"dark":@YES};
    NSCAssert(![call(webView,@"set",config) containsString:@"error"], @"Native setup must succeed");
    NSCAssert([call(webView,@"capabilities",@{}) containsString:@"liquid-glass"], @"The test device must use actual Liquid Glass");
    NSCAssert(released == 1, @"Configured context is owned; capabilities context released");
    [call(webView,@"remove",@{@"id":@"smoke"}) description];
    NSCAssert(released == 3, @"Removal releases both configured and request context");
    call(webView,@"set",config);
    NSDictionary *picker = @{@"title":@"People", @"multiple":@YES, @"searchable":@YES, @"searchPlaceholder":@"Find people", @"emptyText":@"No matches", @"items":@[
        @{@"id":@"alice", @"title":@"Alice", @"group":@"People", @"selected":@YES, @"image":@"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg=="},
        @{@"id":@"bob", @"title":@"Bob", @"group":@"People"},
        @{@"id":@"assistant", @"title":@"Assistant", @"group":@"Assistants"},
        @{@"id":@"disabled", @"title":@"Unavailable person", @"group":@"Assistants", @"disabled":@YES}]};
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-picker-sizing"]) {
        NSString *phrase = @"A long group heading that must wrap onto multiple lines without losing its final words inside the available native picker viewport. ";
        NSString *group = [phrase stringByAppendingString:[phrase stringByAppendingString:phrase]];
        picker = @{@"title":@"Sizing", @"multiple":@YES, @"items":@[
            @{@"id":@"long", @"group":group, @"title":group},
            @{@"id":@"short", @"group":group, @"title":@"Last complete row"}]};
    }
    BOOL checkActions = [NSProcessInfo.processInfo.arguments containsObject:@"--check-picker-actions"];
    BOOL checkButtonMenu = [NSProcessInfo.processInfo.arguments containsObject:@"--check-button-menu"];
    if (checkActions) {
        NSString *png = @"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
        picker = @{@"title":@"Create", @"items":@[
            @{@"id":@"project", @"title":@"Создать проект", @"image":png, @"selectionMode":@"action"},
            @{@"id":@"group", @"title":@"Новая группа", @"image":png, @"selectionMode":@"action"}]};
    }
    if (checkButtonMenu) {
        picker = @{@"title":@"Actions", @"dismissOnAction":@YES, @"items":@[
            @{@"id":@"rename", @"title":@"Rename", @"group":NSNull.null, @"selectionMode":@"action", @"selected":@YES},
            @{@"id":@"delete", @"title":@"Delete", @"selectionMode":@"action", @"separatorBefore":@YES, @"destructive":@YES, @"disabled":@YES}]};
    }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-picker-artwork"]) {
        NSString *png = @"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
        picker = @{@"title":@"View", @"multiple":@NO, @"items":@[
            @{@"id":@"list", @"title":@"Я исполнитель связанной задачи и ответственный за синхронизацию проекта", @"image":png, @"imageTemplate":@YES, @"selected":@YES},
            @{@"id":@"grid", @"title":@"Disabled template", @"image":png, @"imageTemplate":@YES, @"disabled":@YES},
            @{@"id":@"avatar", @"title":@"Original avatar", @"image":png}]};
    }
    NSMutableArray *pickerItems = [items mutableCopy];
    NSMutableDictionary *pickerButton = [pickerItems[1] mutableCopy]; pickerButton[@"picker"] = picker; pickerButton[@"disclosure"] = @YES; pickerItems[1] = pickerButton;
    if (checkButtonMenu) pickerButton[@"badge"] = @0;
    NSMutableDictionary *withPicker = [config mutableCopy]; withPicker[@"items"] = pickerItems;
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--light-picker"]) withPicker[@"dark"] = @NO;
    NSCAssert(![call(webView,@"set",withPicker) containsString:@"error"], @"Native picker model must configure");
#if !TARGET_OS_OSX
    if (checkButtonMenu) {
        UIButton *button = nativeButton(self.view, pickerButton[@"title"]);
        NSCAssert(button.menu && button.showsMenuAsPrimaryAction, @"Action lists use the real button's system menu");
        if (@available(iOS 16.0, *)) NSCAssert(button.preferredMenuElementOrder == UIContextMenuConfigurationElementOrderFixed, @"Action order stays fixed when the menu opens upward");
        NSCAssert(button.menu.children.count == 2, @"Explicit separators produce separate inline groups");
        UIAction *rename = (UIAction *)((UIMenu *)button.menu.children[0]).children[0];
        UIAction *remove = (UIAction *)((UIMenu *)button.menu.children[1]).children[0];
        NSCAssert(rename.state == UIMenuElementStateOn && [rename.title isEqual:@"Rename"], @"Selected state and action order survive conversion");
        NSCAssert((remove.attributes & UIMenuElementAttributesDisabled) && (remove.attributes & UIMenuElementAttributesDestructive), @"Disabled destructive actions retain both semantics");
        UIMenu *original = button.menu;
        call(webView, @"set", withPicker);
        NSCAssert(button.menu == original, @"Geometry refreshes preserve the existing system menu");
        NSMutableDictionary *choice = [picker mutableCopy];
        choice[@"multiple"] = @YES;
        pickerButton[@"picker"] = choice;
        call(webView, @"set", withPicker);
        NSCAssert(!button.menu && !button.showsMenuAsPrimaryAction, @"Selection pickers return to their existing presenter");
        pickerButton[@"picker"] = picker;
        call(webView, @"set", withPicker);
        NSMutableDictionary *unspecified = [picker mutableCopy];
        unspecified[@"items"] = @[@{@"id":@"choice", @"title":@"Choice", @"selectionMode":NSNull.null}];
        pickerButton[@"picker"] = unspecified;
        NSCAssert(![call(webView, @"set", withPicker) containsString:@"error"] && !button.menu, @"An omitted optional selection mode falls back without an NSNull exception");
        pickerButton[@"picker"] = picker;
        call(webView, @"set", withPicker);
        UIAction *current = (UIAction *)((UIMenu *)button.menu.children[0]).children[0];
        int before = actions;
        [button sendAction:current];
        NSCAssert(actions == before + 1, @"The current menu action reaches its live owner");
        before = actions;
        [button sendAction:(UIAction *)((UIMenu *)button.menu.children[1]).children[0]];
        NSCAssert(actions == before, @"Disabled menu actions cannot dispatch even through a delayed callback");
        pickerButton[@"disabled"] = @YES;
        call(webView, @"set", withPicker);
        [button sendAction:current];
        NSCAssert(actions == before, @"An already-open action cannot bypass a newly disabled button");
        pickerButton[@"disabled"] = @NO;
        NSMutableDictionary *removed = [picker mutableCopy];
        removed[@"items"] = @[((NSArray *)picker[@"items"])[1]];
        pickerButton[@"picker"] = removed;
        call(webView, @"set", withPicker);
        [button sendAction:current];
        NSCAssert(actions == before, @"A callback from a replaced menu cannot dispatch a removed option");
        pickerButton[@"picker"] = picker;
        call(webView, @"set", withPicker);
        UIAction *oldOwner = (UIAction *)((UIMenu *)button.menu.children[0]).children[0];
        UIMenu *oldMenu = button.menu;
        withPicker[@"generation"] = @1;
        call(webView, @"set", withPicker);
        NSCAssert(button.menu != oldMenu, @"A new owner rebuilds an otherwise identical button menu");
        [button sendAction:oldOwner];
        NSCAssert(actions == before, @"Old menu callbacks cannot borrow the successor generation");
        [button sendAction:(UIAction *)((UIMenu *)button.menu.children[0]).children[0]];
        NSCAssert(actions == before + 1, @"The rebuilt menu dispatches to its successor owner");
        before = actions;
        withPicker[@"generation"] = @2;
        [pickerButton removeObjectForKey:@"picker"];
        call(webView, @"set", withPicker);
        NSCAssert(!button.menu, @"A successor may reuse the control as a regular button");
        [button sendActionsForControlEvents:UIControlEventTouchUpInside];
        NSCAssert(actions == before + 1, @"Menu-to-button handoff restores ordinary tap delivery");
        pickerButton[@"picker"] = picker;
        call(webView, @"set", withPicker);
        printf("UIKIT BUTTON MENU PASS: order, groups, state, destructive, disabled, reuse, nullable modes and stale owner/option guards\n"); fflush(stdout);
    }
#endif
    CGFloat searchWidth = [NSProcessInfo.processInfo.arguments containsObject:@"--collapsed-search"] ? 40 : width - 32;
    NSDictionary *searchItem = @{@"id":@"field", @"title":@"Native search", @"symbol":@"", @"frame":@{@"x":@0,@"y":@0,@"width":@(searchWidth),@"height":@40}, @"search":@{@"value":@"", @"placeholder":@"Native search"}};
    NSDictionary *search = @{@"id":@"search", @"presentation":@"search", @"frame":@{@"x":@16,@"y":@(top+80),@"width":@(searchWidth),@"height":@40}, @"viewport":viewport, @"items":@[searchItem], @"visible":@YES, @"dark":@YES};
    NSCAssert(![call(webView,@"set",search) containsString:@"error"], @"Native search must configure");
#if !TARGET_OS_OSX
    if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) {
        NSMutableDictionary *tabs = [config mutableCopy]; tabs[@"id"] = @"phone-tabs"; tabs[@"presentation"] = @"tabBar";
        tabs[@"frame"] = @{@"x":@0,@"y":@(height-90),@"width":@(width),@"height":@90};
        if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-tab-recovery"]) checkTabBarRecovery(webView, tabs);
        else call(webView,@"set",tabs);
    }
#endif
#if !TARGET_OS_OSX
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-control-refresh"]) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            checkSearchRefresh(webView, self.view, search);
            checkButtonForeground(webView, self.view, viewport, top + 160);
        });
    }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--collapsed-search"]) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            UITextField *field = searchField(self.view);
            NSCAssert(field && ![field isKindOfClass:UISearchTextField.class] && field.borderStyle == UITextBorderStyleNone, @"The glass search has one native field without a second search-material shell");
            NSCAssert((field.accessibilityTraits & UIAccessibilityTraitSearchField) != 0, @"VoiceOver recognizes the native search field");
            NSCAssert([field pointInside:CGPointMake(-5, CGRectGetMidY(field.bounds)) withEvent:nil], @"The glass search's horizontal padding remains tappable");
            CGRect icon = [field convertRect:field.leftView.frame toView:field.superview];
            NSCAssert(fabs(CGRectGetMidX(icon) - CGRectGetMidX(field.frame)) < 0.5, @"The collapsed search icon is centered");
            NSCAssert([field becomeFirstResponder], @"The collapsed search retains its native focus owner");
            field.text = @"Preserved input";
            NSCAssert([field.text isEqualToString:@"Preserved input"], @"The same native field owns input while collapsed");
            [field resignFirstResponder];
            field.text = @"";
        });
    }
#endif
#if !TARGET_OS_OSX
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-search-layout"]) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            UITextField *field = searchField(self.view);
            CGRect icon = [field leftViewRectForBounds:field.bounds];
            CGRect text = [field editingRectForBounds:field.bounds];
            NSCAssert(CGRectGetMinX(text) - CGRectGetMaxX(icon) >= 8, @"Expanded search keeps native text clear of the search icon");
            NSCAssert(fabs(CGRectGetMidY(text) - CGRectGetMidY(field.bounds)) < 0.5, @"Search text stays vertically centered");
            NSCAssert(CGRectGetWidth(text) > 100, @"Expanded search retains useful editable width");
            NSCAssert([field becomeFirstResponder], @"The same native editor accepts focus");
            field.text = @"Search input";
            NSCAssert([field.text isEqualToString:@"Search input"], @"Native input remains editable");
            printf("UIKIT SEARCH LAYOUT PASS: gap=%.0f textWidth=%.0f\n", CGRectGetMinX(text) - CGRectGetMaxX(icon), CGRectGetWidth(text)); fflush(stdout);
        });
    }
#endif
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--focus-search"]) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            NSCAssert(![call(webView, @"focusControl", @{@"id": @"search", @"itemId": @"field"}) containsString:@"error"], @"The native search must accept focus before typing");
        });
    }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--open-picker"] || [NSProcessInfo.processInfo.arguments containsObject:@"--check-picker-artwork"] || [NSProcessInfo.processInfo.arguments containsObject:@"--check-picker-sizing"] || checkActions || checkButtonMenu) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            NSCAssert(![call(webView, @"openPicker", @{@"id": @"smoke", @"itemId": @"item-1"}) containsString:@"error"], @"The system picker must open from its native button");
        });
    }
#if !TARGET_OS_OSX
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-picker-artwork"]) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            UIViewController *controller = self.presentedViewController;
            UITableView *table = pickerTable(controller.view);
            NSCAssert(table && [table numberOfRowsInSection:0] == 3, @"Actual native picker contains template and original artwork");
            for (NSInteger row = 0; row < 3; row++) {
                UITableViewCell *cell = [table cellForRowAtIndexPath:[NSIndexPath indexPathForRow:row inSection:0]];
                UIListContentConfiguration *content = (UIListContentConfiguration *)cell.contentConfiguration;
                NSCAssert(content.image.renderingMode == (row < 2 ? UIImageRenderingModeAlwaysTemplate : UIImageRenderingModeAlwaysOriginal), @"Only explicit monochrome artwork uses native tint");
                for (NSNumber *dark in @[@NO, @YES]) {
                    UITraitCollection *traits = [UITraitCollection traitCollectionWithUserInterfaceStyle:dark.boolValue ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight];
                    assertSameColor(content.imageProperties.tintColor, row == 1 ? UIColor.tertiaryLabelColor : UIColor.labelColor, traits);
                }
            }
            CGFloat textWidth = [@"Я исполнитель связанной задачи и ответственный за синхронизацию проекта" sizeWithAttributes:@{NSFontAttributeName:[UIFont systemFontOfSize:16]}].width;
            CGFloat available = CGRectGetWidth(UIEdgeInsetsInsetRect(self.view.window.bounds, self.view.window.safeAreaInsets)) - 24;
            NSCAssert(controller.preferredContentSize.width >= MIN(ceil(textWidth + 92), available), @"Complete localized labels determine picker width within safe area");
            printf("UIKIT PICKER ARTWORK PASS: width=%.0f; template light/dark/disabled and original media preserved\n", controller.preferredContentSize.width); fflush(stdout);
        });
    }
    if ([NSProcessInfo.processInfo.arguments containsObject:@"--check-picker-sizing"] || checkActions) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            UIViewController *pickerController = self.presentedViewController;
            UITableView *table = pickerTable(pickerController.view);
            NSCAssert(table && [table numberOfRowsInSection:0] == (checkActions ? 2 : 3), @"The sizing picker contains its group and both options");
            NSCAssert(table.separatorStyle == UITableViewCellSeparatorStyleNone, @"Only explicit picker separators are drawn, including after the last option");
            CGFloat heading = [table rectForRowAtIndexPath:[NSIndexPath indexPathForRow:0 inSection:0]].size.height;
            CGFloat option = [table rectForRowAtIndexPath:[NSIndexPath indexPathForRow:1 inSection:0]].size.height;
            NSCAssert(checkActions || (heading > 42 && option > 44), @"UIKit self-sizing preserves complete multiline headings and options");
            NSCAssert(pickerController.preferredContentSize.height + 1 >= table.contentSize.height + 12, @"A short multiline picker includes all measured rows and outer padding");
            printf("UIKIT PICKER SIZING PASS: width=%.0f height=%.0f heading=%.0f option=%.0f content=%.0f\n", pickerController.preferredContentSize.width, pickerController.preferredContentSize.height, heading, option, table.contentSize.height); fflush(stdout);
        });
    }
#endif
    printf("SMOKE PASS: material, setup/remove/context lifetime; live navigation remains\n"); fflush(stdout);
}
@end

#if TARGET_OS_OSX
@interface Delegate : NSObject <NSApplicationDelegate>
@property(nonatomic, strong) NSWindow *window;
@end
@implementation Delegate
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    Demo *demo = [Demo new];
    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(100,100,800,640) styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];
    self.window.title = @"Native Glass Package Smoke"; self.window.contentViewController = demo;
    [self.window makeKeyAndOrderFront:nil]; [NSApp activateIgnoringOtherApps:YES];
}
@end
int main(int argc, const char *argv[]) { @autoreleasepool {
    NSApplication *app = NSApplication.sharedApplication; Delegate *delegate = [Delegate new];
    app.delegate=delegate; [app setActivationPolicy:NSApplicationActivationPolicyRegular]; [app run];
} return 0; }
#else
@interface Scene : UIResponder <UIWindowSceneDelegate>
@property(nonatomic, strong) UIWindow *window;
@end
@implementation Scene
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    self.window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene]; self.window.rootViewController = [Demo new]; [self.window makeKeyAndVisible];
}
@end
@interface Delegate : UIResponder <UIApplicationDelegate>
@end
@implementation Delegate
- (UISceneConfiguration *)application:(UIApplication *)application configurationForConnectingSceneSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    UISceneConfiguration *configuration = [[UISceneConfiguration alloc] initWithName:@"Demo" sessionRole:session.role]; configuration.delegateClass = Scene.class; return configuration;
}
@end
int main(int argc, char *argv[]) { @autoreleasepool { return UIApplicationMain(argc, argv, nil, NSStringFromClass(Delegate.class)); } }
#endif
