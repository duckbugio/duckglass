// System alerts and action sheets over the webview. Included by GlassBridge.m.
#if !TARGET_OS_OSX
typedef void (*NGSheetCallback)(void *, const char *);

/** Answers a presented sheet exactly once: an action, the cancel action, or its dismissal. */
@interface NGSheetAnswer : NSObject
@property(nonatomic, copy) void (^answer)(NSDictionary *value);
@end
@implementation NGSheetAnswer
- (void)dealloc { if (self.answer) self.answer(@{@"actionId": NSNull.null}); }
@end

static char NGMenuOwnerKey;

@interface NGMenuAnchor : UIControl
@property(nonatomic, strong) UIMenu *menu;
@property(nonatomic, copy) void (^onMenuEnd)(void);
@end
@implementation NGMenuAnchor
- (UIContextMenuConfiguration *)contextMenuInteraction:(UIContextMenuInteraction *)interaction configurationForMenuAtLocation:(CGPoint)location {
    (void)interaction; (void)location;
    UIMenu *menu = self.menu;
    UIContextMenuConfiguration *configuration = [UIContextMenuConfiguration configurationWithIdentifier:nil previewProvider:nil actionProvider:^UIMenu *(NSArray<UIMenuElement *> *suggested) {
        (void)suggested;
        return menu;
    }];
    if (@available(iOS 16.0, *)) configuration.preferredMenuElementOrder = UIContextMenuConfigurationElementOrderFixed;
    return configuration;
}
- (CGPoint)menuAttachmentPointForConfiguration:(UIContextMenuConfiguration *)configuration {
    (void)configuration;
    return CGPointMake(CGRectGetMidX(self.bounds), CGRectGetMidY(self.bounds));
}
- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction willEndForConfiguration:(UIContextMenuConfiguration *)configuration animator:(id<UIContextMenuInteractionAnimating>)animator {
    [super contextMenuInteraction:interaction willEndForConfiguration:configuration animator:animator];
    if (animator) [animator addCompletion:^{ if (self.onMenuEnd) self.onMenuEnd(); }];
    else if (self.onMenuEnd) self.onMenuEnd();
}
@end

@interface NGMenuOwner : NSObject
@property(nonatomic, copy) void (^answer)(NSDictionary *value);
@property(nonatomic, weak) WKWebView *webview;
@property(nonatomic, strong) NGMenuAnchor *anchor;
@property(nonatomic, copy) NSString *selectedID;
- (void)choose:(NSString *)identifier;
@end
@implementation NGMenuOwner
- (void)dealloc { if (self.answer) self.answer(@{@"actionId": NSNull.null}); }
- (void)choose:(NSString *)identifier {
    void (^reply)(NSDictionary *) = self.answer;
    self.answer = nil;
    self.anchor.onMenuEnd = nil;
    [self.anchor removeFromSuperview];
    if (objc_getAssociatedObject(self.webview, &NGMenuOwnerKey) == self)
        objc_setAssociatedObject(self.webview, &NGMenuOwnerKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    if (reply) reply(@{@"actionId": identifier ?: NSNull.null});
}
@end

static UIMenu *NGSheetMenu(NSDictionary *value, void (^select)(NSString *)) {
    // Actions of one group stand together; groups become inline sections, which the
    // system separates the way a web menu separates them.
    NSMutableArray<NSMutableArray<UIMenuElement *> *> *groups = [NSMutableArray array];
    id lastGroup = nil;
    for (NSDictionary *action in value[@"actions"]) {
        if (![action isKindOfClass:NSDictionary.class]) continue;
        NSString *identifier = action[@"id"];
        NSString *symbol = [action[@"symbol"] isKindOfClass:NSString.class] ? action[@"symbol"] : nil;
        UIImage *image = NGControlImage(action, 18) ?: (symbol ? [UIImage systemImageNamed:symbol] : nil);
        UIAction *item = [UIAction actionWithTitle:action[@"title"] image:image identifier:nil handler:^(__kindof UIAction *selected) {
            (void)selected;
            select(identifier);
        }];
        if ([action[@"destructive"] boolValue]) item.attributes |= UIMenuElementAttributesDestructive;
        if ([action[@"disabled"] boolValue]) item.attributes |= UIMenuElementAttributesDisabled;
        if (@available(iOS 15.0, *))
            if ([action[@"subtitle"] isKindOfClass:NSString.class]) item.subtitle = action[@"subtitle"];
        id group = action[@"group"] ?: NSNull.null;
        if (!groups.count || ![group isEqual:lastGroup]) [groups addObject:[NSMutableArray array]];
        lastGroup = group;
        [groups.lastObject addObject:item];
    }
    NSMutableArray<UIMenuElement *> *items = [NSMutableArray array];
    if (groups.count == 1) [items addObjectsFromArray:groups.firstObject];
    else
        for (NSArray<UIMenuElement *> *group in groups)
            [items addObject:[UIMenu menuWithTitle:@"" image:nil identifier:nil options:UIMenuOptionsDisplayInline children:group]];
    UIMenu *menu = [UIMenu menuWithTitle:@"" children:items];
    if (@available(iOS 16.0, *)) menu.preferredElementSize = UIMenuElementSizeLarge;
    return menu;
}

@interface NGMenuGesture : NGSheetAnswer
@property(nonatomic) unsigned long long identifier;
@property(nonatomic) CGRect source;
@property(nonatomic, copy) NSArray<NSNumber *> *radii;
@property(nonatomic, strong) UIImage *image;
@property(nonatomic, strong) UIImageView *preview;
@property(nonatomic, strong) UIMenu *menu;
@property(nonatomic, copy) NSString *selectedID;
@end
@implementation NGMenuGesture
@end

static char NGMenuInteractionKey;

// The source's own outline (a bubble has four different corners), else a card's.
static UIBezierPath *NGMenuPreviewPath(CGRect bounds, NSArray<NSNumber *> *radii) {
    if (radii.count != 4) return [UIBezierPath bezierPathWithRoundedRect:bounds cornerRadius:12];
    CGFloat limit = MIN(CGRectGetWidth(bounds), CGRectGetHeight(bounds)) / 2;
    CGFloat left = CGRectGetMinX(bounds), right = CGRectGetMaxX(bounds), top = CGRectGetMinY(bounds), bottom = CGRectGetMaxY(bounds);
    CGFloat topLeft = MIN(radii[0].doubleValue, limit), topRight = MIN(radii[1].doubleValue, limit);
    CGFloat bottomRight = MIN(radii[2].doubleValue, limit), bottomLeft = MIN(radii[3].doubleValue, limit);
    UIBezierPath *path = [UIBezierPath bezierPath];
    [path addArcWithCenter:CGPointMake(left + topLeft, top + topLeft) radius:topLeft startAngle:M_PI endAngle:3 * M_PI_2 clockwise:YES];
    [path addArcWithCenter:CGPointMake(right - topRight, top + topRight) radius:topRight startAngle:3 * M_PI_2 endAngle:2 * M_PI clockwise:YES];
    [path addArcWithCenter:CGPointMake(right - bottomRight, bottom - bottomRight) radius:bottomRight startAngle:0 endAngle:M_PI_2 clockwise:YES];
    [path addArcWithCenter:CGPointMake(left + bottomLeft, bottom - bottomLeft) radius:bottomLeft startAngle:M_PI_2 endAngle:M_PI clockwise:YES];
    [path closePath];
    return path;
}

@interface NGMenuInteraction : NSObject <UIContextMenuInteractionDelegate>
@property(nonatomic, weak) WKWebView *webview;
@property(nonatomic, strong) UIContextMenuInteraction *interaction;
@property(nonatomic, strong) NGMenuGesture *pending;
@property(nonatomic, strong) NGMenuGesture *active;
@property(nonatomic, strong) NGMenuGesture *dismissing;
@property(nonatomic) unsigned long long lastCancelled;
@end

@implementation NGMenuInteraction
- (void)setSourceLifted:(BOOL)lifted gesture:(NGMenuGesture *)gesture {
    // UIKit moves the snapshot, so the DOM source must not remain visible underneath it.
    NSString *script = [NSString stringWithFormat:@"window.dispatchEvent(new CustomEvent('native-glass:menu-preview',{detail:{gestureId:%llu,lifted:%@}}))", gesture.identifier, lifted ? @"true" : @"false"];
    [self.webview evaluateJavaScript:script completionHandler:nil];
}
- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction willDisplayMenuForConfiguration:(UIContextMenuConfiguration *)configuration animator:(id<UIContextMenuInteractionAnimating>)animator {
    (void)interaction; (void)animator;
    if ([@(self.active.identifier) isEqual:configuration.identifier]) [self setSourceLifted:YES gesture:self.active];
}
- (UIContextMenuConfiguration *)contextMenuInteraction:(UIContextMenuInteraction *)interaction configurationForMenuAtLocation:(CGPoint)location {
    (void)interaction;
    NGMenuGesture *gesture = self.pending;
    if (self.active || !gesture.image || !CGRectContainsPoint(gesture.source, location)) return nil;
    self.active = gesture;
    self.pending = nil;
    UIContextMenuConfiguration *configuration = [UIContextMenuConfiguration configurationWithIdentifier:@(gesture.identifier) previewProvider:nil actionProvider:^UIMenu *(NSArray<UIMenuElement *> *suggested) {
        (void)suggested;
        return gesture.menu;
    }];
    if (@available(iOS 16.0, *)) configuration.preferredMenuElementOrder = UIContextMenuConfigurationElementOrderFixed;
    return configuration;
}

- (UITargetedPreview *)previewForConfiguration:(UIContextMenuConfiguration *)configuration {
    NGMenuGesture *gesture = self.active;
    if (![@(gesture.identifier) isEqual:configuration.identifier]) gesture = self.dismissing;
    WKWebView *webview = self.webview;
    if (!webview.window || ![@(gesture.identifier) isEqual:configuration.identifier]) return nil;
    if (!gesture.preview) {
        gesture.preview = [[UIImageView alloc] initWithImage:gesture.image];
        gesture.preview.frame = (CGRect){CGPointZero, gesture.source.size};
    }
    UIImageView *preview = gesture.preview;
    UIPreviewParameters *parameters = [UIPreviewParameters new];
    parameters.backgroundColor = UIColor.clearColor;
    parameters.visiblePath = NGMenuPreviewPath(preview.bounds, gesture.radii);
    UIPreviewTarget *target = [[UIPreviewTarget alloc] initWithContainer:webview center:CGPointMake(CGRectGetMidX(gesture.source), CGRectGetMidY(gesture.source))];
    return [[UITargetedPreview alloc] initWithView:preview parameters:parameters target:target];
}

- (UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction configuration:(UIContextMenuConfiguration *)configuration highlightPreviewForItemWithIdentifier:(id<NSCopying>)identifier {
    (void)interaction; (void)identifier;
    return [self previewForConfiguration:configuration];
}
- (UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction configuration:(UIContextMenuConfiguration *)configuration dismissalPreviewForItemWithIdentifier:(id<NSCopying>)identifier {
    (void)interaction; (void)identifier;
    return [self previewForConfiguration:configuration];
}
- (UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction previewForHighlightingMenuWithConfiguration:(UIContextMenuConfiguration *)configuration {
    (void)interaction;
    return [self previewForConfiguration:configuration];
}
- (UITargetedPreview *)contextMenuInteraction:(UIContextMenuInteraction *)interaction previewForDismissingMenuWithConfiguration:(UIContextMenuConfiguration *)configuration {
    (void)interaction;
    return [self previewForConfiguration:configuration];
}
- (void)contextMenuInteraction:(UIContextMenuInteraction *)interaction willEndForConfiguration:(UIContextMenuConfiguration *)configuration animator:(id<UIContextMenuInteractionAnimating>)animator {
    (void)interaction;
    NGMenuGesture *gesture = self.active;
    if (![@(gesture.identifier) isEqual:configuration.identifier]) return;
    // Keep the dismissal preview available while UIKit starts recognizing the next press.
    self.dismissing = gesture;
    self.active = nil;
    [self setSourceLifted:NO gesture:gesture];
    // The source is a web snapshot, not a live cell. Hand it back to the scrolling DOM
    // during UIKit's dismissal instead of leaving a fixed copy over the next swipe.
    void (^fade)(void) = ^{ gesture.preview.alpha = 0; };
    void (^finish)(void) = ^{
        gesture.preview.image = nil;
        gesture.image = nil;
        if (self.dismissing == gesture) self.dismissing = nil;
        void (^reply)(NSDictionary *) = gesture.answer;
        gesture.answer = nil;
        NSString *selection = objc_getAssociatedObject(self.webview, &NGMenuInteractionKey) == self ? gesture.selectedID : nil;
        if (reply) reply(@{@"actionId": selection ?: NSNull.null});
    };
    if (animator) {
        [animator addAnimations:fade];
        [animator addCompletion:finish];
    } else {
        fade();
        finish();
    }
}
@end

static NGMenuInteraction *NGInstallMenuInteraction(WKWebView *webview) {
    NGMenuInteraction *owner = objc_getAssociatedObject(webview, &NGMenuInteractionKey);
    if (!owner) {
        owner = [NGMenuInteraction new];
        owner.webview = webview;
        owner.interaction = [[UIContextMenuInteraction alloc] initWithDelegate:owner];
        objc_setAssociatedObject(webview, &NGMenuInteractionKey, owner, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
        [webview addInteraction:owner.interaction];
    }
    return owner;
}

static void NGResetMenuInteraction(WKWebView *webview) {
    NGMenuOwner *menu = objc_getAssociatedObject(webview, &NGMenuOwnerKey);
    [menu.anchor.contextMenuInteraction dismissMenu];
    [menu choose:nil];
    NGMenuInteraction *owner = objc_getAssociatedObject(webview, &NGMenuInteractionKey);
    if (!owner) return;
    owner.active = nil;
    owner.dismissing = nil;
    [owner.interaction dismissMenu];
    [webview removeInteraction:owner.interaction];
    objc_setAssociatedObject(webview, &NGMenuInteractionKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
}

static void NGCancelMenuGesture(WKWebView *webview, unsigned long long identifier) {
    NGMenuInteraction *owner = objc_getAssociatedObject(webview, &NGMenuInteractionKey);
    owner.lastCancelled = MAX(owner.lastCancelled, identifier);
    // UIKit cancels the web touch as it takes over a recognized long press.
    if (owner.pending.identifier <= owner.lastCancelled) owner.pending = nil;
}

static void NGPrepareMenuGesture(WKWebView *webview, NSDictionary *value, CGRect source, void (^answer)(NSDictionary *)) {
    NGMenuInteraction *owner = NGInstallMenuInteraction(webview);
    unsigned long long identifier = [value[@"gestureId"] unsignedLongLongValue];
    source = CGRectIntersection(source, webview.bounds);
    if (owner.active || identifier <= MAX(owner.lastCancelled, owner.pending.identifier) || CGRectIsEmpty(source)) {
        answer(@{@"actionId": NSNull.null});
        return;
    }
    NGMenuGesture *gesture = [NGMenuGesture new];
    gesture.identifier = identifier;
    gesture.source = source;
    gesture.radii = [value[@"previewRadii"] isKindOfClass:NSArray.class] ? value[@"previewRadii"] : nil;
    gesture.answer = answer;
    __weak NGMenuGesture *weakGesture = gesture;
    gesture.menu = NGSheetMenu(value, ^(NSString *selection) { weakGesture.selectedID = selection; });
    owner.pending = gesture;
    WKSnapshotConfiguration *snapshot = [WKSnapshotConfiguration new];
    snapshot.rect = source;
    snapshot.afterScreenUpdates = NO;
    [webview takeSnapshotWithConfiguration:snapshot completionHandler:^(UIImage *image, NSError *error) {
        (void)error;
        NGMenuGesture *current = weakGesture;
        if (!current || owner.pending != current) return;
        if (image) current.image = image;
        else owner.pending = nil;
    }];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        NGMenuGesture *current = weakGesture;
        if (current && owner.pending == current) owner.pending = nil;
    });
}

static void NGPresentMenu(WKWebView *webview, UIViewController *presenter, NSDictionary *value, CGRect anchor, void (^answer)(NSDictionary *)) API_AVAILABLE(ios(17.4));
static void NGPresentMenu(WKWebView *webview, UIViewController *presenter, NSDictionary *value, CGRect anchor, void (^answer)(NSDictionary *)) {
    NGMenuOwner *previous = objc_getAssociatedObject(webview, &NGMenuOwnerKey);
    [previous.anchor.contextMenuInteraction dismissMenu];
    [previous choose:nil];
    CGRect source = [webview convertRect:anchor toView:presenter.view];
    NGMenuOwner *owner = [NGMenuOwner new];
    owner.answer = answer;
    owner.webview = webview;
    NGMenuAnchor *menuAnchor = [[NGMenuAnchor alloc] initWithFrame:CGRectMake(CGRectGetMidX(source) - 22, CGRectGetMidY(source) - 22, 44, 44)];
    menuAnchor.accessibilityElementsHidden = YES;
    owner.anchor = menuAnchor;
    __weak NGMenuOwner *weakOwner = owner;
    menuAnchor.onMenuEnd = ^{ NGMenuOwner *current = weakOwner; [current choose:current.selectedID]; };
    menuAnchor.menu = NGSheetMenu(value, ^(NSString *selection) { weakOwner.selectedID = selection; });
    menuAnchor.contextMenuInteractionEnabled = YES;
    menuAnchor.showsMenuAsPrimaryAction = YES;
    objc_setAssociatedObject(webview, &NGMenuOwnerKey, owner, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    [presenter.view addSubview:menuAnchor];
    [presenter.view layoutIfNeeded];
    dispatch_async(dispatch_get_main_queue(), ^{ if (weakOwner.answer) [menuAnchor performPrimaryAction]; });
}

static UIViewController *NGSheetPresenter(WKWebView *webview) {
    UIResponder *responder = webview;
    while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
    UIViewController *presenter = (UIViewController *)responder;
    // A sheet over another presentation (a picker, a share sheet) would be refused by UIKit.
    for (UIViewController *owner = presenter; owner; owner = owner.parentViewController)
        if (owner.presentedViewController) return nil;
    return presenter;
}

/**
 * Presents a system action sheet anchored to a web control (as a menu on iOS 26, a popover on
 * iPad) or a centered alert, and calls `done` once with `{actionId}` (null when cancelled) or
 * `{error}`. The callback owns `context`.
 */
void native_glass_present_sheet(void *view, const char *request, void *context, NGSheetCallback done) {
    @autoreleasepool {
        __block BOOL answered = NO;
        void (^answer)(NSDictionary *) = ^(NSDictionary *value) {
            if (answered) return;
            answered = YES;
            char *json = NGJSON(value);
            done(context, json);
            free(json);
        };
        @try {
            WKWebView *webview = (__bridge WKWebView *)view;
            NSDictionary *value = request ? [NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:request] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
            if ([value isKindOfClass:NSDictionary.class]) webview = NGPresentationWebView(webview, value[@"presentationId"]);
            UIViewController *presenter = NGSheetPresenter(webview);
            if (![value isKindOfClass:NSDictionary.class] || !presenter || !webview.window) { answer(@{@"error": @"Native sheet has nothing to present from"}); return; }
            BOOL alert = [value[@"style"] isEqual:@"alert"];
            NSString *title = [value[@"title"] isKindOfClass:NSString.class] ? value[@"title"] : nil;
            NSString *message = [value[@"message"] isKindOfClass:NSString.class] ? value[@"message"] : nil;
            CGRect viewport = NGRect(value[@"viewport"]);
            CGFloat scale = viewport.size.width > 0 ? webview.bounds.size.width / viewport.size.width : 1;
            CGRect anchor = [value[@"anchor"] isKindOfClass:NSDictionary.class] ? NGScaleRect(NGRect(value[@"anchor"]), scale, scale) : CGRectMake(CGRectGetMidX(webview.bounds), CGRectGetMaxY(webview.bounds), 0, 0);
            anchor.origin.x -= viewport.origin.x * scale; anchor.origin.y -= viewport.origin.y * scale;
            if ([value[@"style"] isEqual:@"menu"]) {
                if ([value[@"gestureId"] isKindOfClass:NSNumber.class]) { NGPrepareMenuGesture(webview, value, anchor, answer); return; }
                if (@available(iOS 17.4, *)) { NGPresentMenu(webview, presenter, value, anchor, answer); return; }
            }
            UIAlertController *sheet = [UIAlertController alertControllerWithTitle:title message:message preferredStyle:alert ? UIAlertControllerStyleAlert : UIAlertControllerStyleActionSheet];
            // The answer lives as long as the sheet: a dismissal without an action still answers.
            NGSheetAnswer *owner = [NGSheetAnswer new];
            owner.answer = answer;
            objc_setAssociatedObject(sheet, (__bridge const void *)owner, owner, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
            __weak NGSheetAnswer *weakOwner = owner;
            void (^choose)(id) = ^(id identifier) {
                NGSheetAnswer *current = weakOwner;
                void (^reply)(NSDictionary *) = current.answer;
                current.answer = nil;
                if (reply) reply(@{@"actionId": identifier ?: NSNull.null});
            };
            for (NSDictionary *action in value[@"actions"]) {
                if (![action isKindOfClass:NSDictionary.class]) continue;
                NSString *identifier = action[@"id"];
                UIAlertAction *item = [UIAlertAction actionWithTitle:action[@"title"] style:[action[@"destructive"] boolValue] ? UIAlertActionStyleDestructive : UIAlertActionStyleDefault handler:^(UIAlertAction *chosen) { (void)chosen; choose(identifier); }];
                item.enabled = ![action[@"disabled"] boolValue];
                [sheet addAction:item];
                if ([action[@"preferred"] boolValue] && alert) sheet.preferredAction = item;
            }
            [sheet addAction:[UIAlertAction actionWithTitle:value[@"cancelTitle"] style:UIAlertActionStyleCancel handler:^(UIAlertAction *chosen) { (void)chosen; choose(nil); }]];
            if (!alert) {
                // Anchored to the control that opened it, in the webview's CSS coordinates.
                sheet.popoverPresentationController.sourceView = webview;
                sheet.popoverPresentationController.sourceRect = anchor;
            }
            sheet.overrideUserInterfaceStyle = webview.traitCollection.userInterfaceStyle;
            [presenter presentViewController:sheet animated:YES completion:nil];
        } @catch (NSException *exception) {
            (void)exception;
            answer(@{@"error": @"Native sheet could not be presented"});
        }
    }
}
#endif
