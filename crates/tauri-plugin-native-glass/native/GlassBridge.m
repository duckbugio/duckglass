#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#import <TargetConditionals.h>
#if TARGET_OS_OSX
#import <AppKit/AppKit.h>
#define NGView NSView
#define NGButton NSButton
#define NGImage NSImage
#define NGFontWeight(name) NSFontWeight##name
#else
#import <UIKit/UIKit.h>
#define NGView UIView
#define NGButton UIButton
#define NGImage UIImage
#define NGFontWeight(name) UIFontWeight##name
#endif

extern void *ng_segments_create(void *context, void (*callback)(void *, const char *));
extern void *ng_segments_view(void *host);
extern void *ng_segments_controller(void *host);
extern void ng_segments_update(void *host, const char *json, const void *images);
extern void ng_segments_position(void *host, double position);
extern void ng_segments_follow(void *host, void *webview);
extern void ng_segments_release(void *host);
extern void ng_segments_invalidate(void *host);

@class NGTabIconAnimation;
typedef void (*NGActionCallback)(void *, const char *);
typedef void (*NGReleaseCallback)(void *);
static char registryKey;

@interface NGHost : NGView
@property(nonatomic) BOOL allowsInteraction;
@property(nonatomic, weak) NGView *segmentsView;
#if !TARGET_OS_OSX
@property(nonatomic, weak) UITabBar *tabBar;
// A controller whose bar UIKit may lay out in the vertical strip, beyond this view's bounds.
@property(nonatomic, weak) UIView *barView;
@property(nonatomic, weak) UINavigationBar *integratedNavigationBar;
@property(nonatomic, copy) void (^onLayout)(void);
#endif
@end
@implementation NGHost
#if TARGET_OS_OSX
- (BOOL)isFlipped { return YES; }
- (BOOL)isOpaque { return NO; }
- (void)viewDidMoveToSuperview {
    [super viewDidMoveToSuperview];
    // Keep the native host at the web viewport's top while its resize IPC is in flight.
    self.autoresizingMask = NSViewMaxXMargin | (self.superview.isFlipped ? NSViewMaxYMargin : NSViewMinYMargin);
}
- (NSView *)hitTest:(NSPoint)point {
    if (!self.allowsInteraction) return nil;
    NSView *hit = [super hitTest:point];
    if (self.segmentsView && hit && (hit == self.segmentsView || [hit isDescendantOf:self.segmentsView])) return hit;
    for (NSView *node = hit; node && node != self; node = node.superview) {
        if ([node isKindOfClass:NSSearchField.class] || [node isKindOfClass:NSScrollView.class]) return hit;
        if ([node isKindOfClass:NSButton.class]) return node;
    }
    return nil;
}
#else
- (void)layoutSubviews { [super layoutSubviews]; if (self.onLayout) self.onLayout(); }
- (void)safeAreaInsetsDidChange { [super safeAreaInsetsDidChange]; if (self.onLayout) self.onLayout(); }
- (BOOL)pointInside:(CGPoint)point withEvent:(UIEvent *)event {
    return [super pointInside:point withEvent:event] || (self.barView && CGRectContainsPoint(self.barView.frame, point));
}
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event {
    UIView *hit = [super hitTest:point withEvent:event];
    // A 32pt pill in a 44pt rail takes touches over the rail's whole height.
    if ([hit isKindOfClass:UIScrollView.class] && CGRectGetHeight(self.bounds) <= 48) {
        UIView *middle = [super hitTest:CGPointMake(point.x, CGRectGetMidY(self.bounds)) withEvent:event];
        for (UIView *node = middle; node && node != hit; node = node.superview)
            if ([node isKindOfClass:UIButton.class]) return node;
    }
    if (self.barView && hit && [hit isDescendantOfView:self.barView]) {
        for (UIView *node = hit; node && node != self.barView; node = node.superview)
            if ([node isKindOfClass:UIControl.class]) return hit;
    }
    if (self.segmentsView && hit && (hit == self.segmentsView || [hit isDescendantOfView:self.segmentsView])) return hit;
    if (self.tabBar && hit && (hit == self.tabBar || [hit isDescendantOfView:self.tabBar])) return hit;
    for (UIView *node = hit; node && node != self; node = node.superview) {
        if ([node isKindOfClass:UITextField.class] || [node isKindOfClass:UIScrollView.class]) return hit;
        if ([node isKindOfClass:UIButton.class]) return node;
        if (self.integratedNavigationBar && [node isKindOfClass:UIControl.class] &&
            [node isDescendantOfView:self.integratedNavigationBar]) return hit;
    }
    return nil;
}
#endif
@end

/**
 * A surface's clip region (`data-native-clip`). The host keeps the superview's coordinates
 * inside it, since its bounds origin follows its frame, and only what lies within the region shows
 * or takes touches. Clipping bounds, unlike a layer mask on an ancestor, keeps glass sampling live.
 */
@interface NGClip : NGView
@end
@implementation NGClip
#if TARGET_OS_OSX
- (BOOL)isFlipped { return self.superview.isFlipped; }
- (BOOL)isOpaque { return NO; }
- (void)viewDidMoveToSuperview {
    [super viewDidMoveToSuperview];
    self.autoresizingMask = NSViewMaxXMargin | (self.superview.isFlipped ? NSViewMaxYMargin : NSViewMinYMargin);
}
- (NSView *)hitTest:(NSPoint)point {
    NSView *hit = [super hitTest:point];
    return hit == self ? nil : hit;
}
#else
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event {
    UIView *hit = [super hitTest:point withEvent:event];
    return hit == self ? nil : hit;
}
#endif
@end

// Passive native children keep status visible above the webview without taking input.
@interface NGIndicator : NGView
@end
@implementation NGIndicator
#if TARGET_OS_OSX
- (NSView *)hitTest:(NSPoint)point { (void)point; return nil; }
#else
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event { (void)point; (void)event; return nil; }
#endif
@end
static char indicatorKey;
static void NGUpdateIndicators(NGButton *button, NSArray *kinds) {
    NSMutableArray<NGIndicator *> *dots = objc_getAssociatedObject(button, &indicatorKey);
    if (!dots) {
        if (!kinds.count) return;
        dots = [NSMutableArray new]; objc_setAssociatedObject(button, &indicatorKey, dots, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
    NSUInteger count = MIN(kinds.count, 2);
    while (dots.count > count) { [dots.lastObject removeFromSuperview]; [dots removeLastObject]; }
    for (NSUInteger index = 0; index < count; index++) {
        NGIndicator *dot;
        if (index < dots.count) dot = dots[index];
        else {
            dot = [NGIndicator new];
#if TARGET_OS_OSX
            dot.wantsLayer = YES; dot.accessibilityElement = NO;
#else
            dot.userInteractionEnabled = NO; dot.isAccessibilityElement = NO;
#endif
            [button addSubview:dot]; [dots addObject:dot];
        }
        CGFloat diameter = MIN(8, MIN(button.bounds.size.width, button.bounds.size.height) / 5);
        CGFloat y = 3;
#if TARGET_OS_OSX
        if (!button.isFlipped) y = button.bounds.size.height - diameter - 3;
#endif
        dot.frame = CGRectMake(button.bounds.size.width - diameter - 3 - index * (diameter + 2), y, diameter, diameter);
        dot.layer.cornerRadius = diameter / 2; dot.layer.borderWidth = 1.5; dot.layer.zPosition = 10;
        dot.layer.opacity = button.enabled ? 1 : 0.35;
#if TARGET_OS_OSX
        [button.effectiveAppearance performAsCurrentDrawingAppearance:^{
            dot.layer.backgroundColor = ([kinds[index] isEqualToString:@"attention"] ? NSColor.systemRedColor : [NSColor colorWithSRGBRed:0x88 / 255.0 green:0x39 / 255.0 blue:0xed / 255.0 alpha:1.0]).CGColor;
            dot.layer.borderColor = NSColor.whiteColor.CGColor;
        }];
#else
        [button.traitCollection performAsCurrentTraitCollection:^{
            dot.layer.backgroundColor = ([kinds[index] isEqualToString:@"attention"] ? UIColor.systemRedColor : button.tintColor).CGColor;
            dot.layer.borderColor = UIColor.whiteColor.CGColor;
        }];
#endif
    }
}

#if !TARGET_OS_OSX
@interface NGFilterButton : UIButton
@end
@implementation NGFilterButton
- (BOOL)pointInside:(CGPoint)point withEvent:(UIEvent *)event {
    (void)event;
    CGFloat inset = MAX(0, (44 - self.bounds.size.height) / 2);
    return CGRectContainsPoint(CGRectInset(self.bounds, 0, -inset), point);
}
@end
#endif

#if !TARGET_OS_OSX
@interface NGHeaderLabel : UILabel
@end
@implementation NGHeaderLabel
- (void)layoutSubviews {
    [super layoutSubviews];
    CGFloat width = [self.text sizeWithAttributes:@{NSFontAttributeName:self.font}].width;
    if (width <= self.bounds.size.width + 1 || self.bounds.size.width <= 0) { self.layer.mask = nil; return; }
    CAGradientLayer *mask = [CAGradientLayer layer]; mask.frame = self.bounds;
    BOOL rtl = self.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
    mask.startPoint = CGPointMake(rtl ? 1 : 0, 0.5); mask.endPoint = CGPointMake(rtl ? 0 : 1, 0.5);
    mask.colors = @[(id)UIColor.blackColor.CGColor, (id)UIColor.blackColor.CGColor, (id)UIColor.clearColor.CGColor];
    mask.locations = @[@0, @(MAX(0, 1 - 20 / self.bounds.size.width)), @1]; self.layer.mask = mask;
}
@end

static const NSTimeInterval NGHeaderMaterialDuration = 0.24;
static const UIViewAnimationOptions NGHeaderAnimationOptions = UIViewAnimationOptionBeginFromCurrentState |
    UIViewAnimationOptionAllowUserInteraction | UIViewAnimationOptionCurveEaseInOut;

static CGRect NGHeaderCircleFrame(CGRect frame) {
    CGFloat width = MIN(frame.size.width, frame.size.height);
    return CGRectMake(CGRectGetMaxX(frame) - width, frame.origin.y, width, frame.size.height);
}

static CGRect NGHeaderControlInside(CGRect control, CGRect material) {
    if (CGRectIsEmpty(material)) return control;
    CGFloat halfWidth = MIN(CGRectGetWidth(control), CGRectGetWidth(material)) / 2;
    CGFloat center = MAX(CGRectGetMinX(material) + halfWidth,
        MIN(CGRectGetMaxX(material) - halfWidth, CGRectGetMidX(control)));
    control.origin.x = center - CGRectGetWidth(control) / 2;
    control.origin.y = CGRectGetMidY(material) - CGRectGetHeight(control) / 2;
    return control;
}

static CGRect NGHeaderMaterialEntrance(UIView *material, UIView *host, CGRect destination) {
    if (!material) return NGHeaderCircleFrame(destination);
    CALayer *presentation = material.layer.presentationLayer;
    CALayer *parent = host.layer.presentationLayer;
    return presentation && parent ? [presentation convertRect:presentation.bounds toLayer:parent] : material.frame;
}

static void NGPlaceHeaderControl(UIButton *button, CGRect frame, CGRect entrance, BOOL animated, BOOL fresh) {
    if (!fresh && CGRectEqualToRect(button.frame, frame)) return;
    if (!animated || button.hidden) { button.frame = frame; return; }
    if (fresh) {
        [UIView performWithoutAnimation:^{
            button.frame = NGHeaderControlInside(frame, entrance);
            button.alpha = 0;
        }];
        [UIView animateWithDuration:0.16 delay:0.06 options:NGHeaderAnimationOptions animations:^{
            button.alpha = 1;
        } completion:nil];
    }
    [UIView animateWithDuration:NGHeaderMaterialDuration delay:0 options:NGHeaderAnimationOptions animations:^{
        button.frame = frame;
    } completion:nil];
}

static void NGRetireHeaderControl(UIButton *button, NSValue *destination) {
    [button cancelTrackingWithEvent:nil];
    [button removeTarget:nil action:NULL forControlEvents:UIControlEventAllEvents];
    [button.contextMenuInteraction dismissMenu];
    button.userInteractionEnabled = NO;
    button.accessibilityElementsHidden = YES;
    button.isAccessibilityElement = NO;
    button.accessibilityLabel = nil;
    if (destination)
        NGPlaceHeaderControl(button, NGHeaderControlInside(button.frame, destination.CGRectValue), CGRectNull, YES, NO);
    [UIView animateWithDuration:0.12 delay:0 options:NGHeaderAnimationOptions animations:^{
        button.alpha = 0;
    } completion:^(__unused BOOL finished) { [button removeFromSuperview]; }];
}

@interface NGHeaderTitleView : UIButton
@property(nonatomic, strong) UIStackView *titleContent;
@property(nonatomic, strong) NSLayoutConstraint *preferredTitleWidth;
- (void)replaceTitleContent:(UIStackView *)content animated:(BOOL)animated;
- (void)replaceTitleContent:(UIStackView *)content animated:(BOOL)animated motion:(NSString *)motion;
@end
@implementation NGHeaderTitleView
- (CGSize)intrinsicContentSize {
    return [self.titleContent systemLayoutSizeFittingSize:UILayoutFittingCompressedSize];
}
- (CGSize)sizeThatFits:(CGSize)size {
    (void)size;
    return self.intrinsicContentSize;
}
- (void)layoutSubviews {
    [super layoutSubviews];
    self.titleContent.frame = self.bounds;
}
- (void)replaceTitleContent:(UIStackView *)content animated:(BOOL)animated {
    [self replaceTitleContent:content animated:animated motion:nil];
}
- (void)replaceTitleContent:(UIStackView *)content animated:(BOOL)animated motion:(NSString *)motion {
    UIStackView *previous = self.titleContent;
    self.titleContent = content;
    content.frame = self.bounds;
    content.userInteractionEnabled = NO;
    [self addSubview:content];
    // The navigation bar can retain an older fitting width when the title view is reused.
    CGFloat width = ceil(self.intrinsicContentSize.width);
    if (!self.preferredTitleWidth) {
        self.preferredTitleWidth = [self.widthAnchor constraintEqualToConstant:width];
        self.preferredTitleWidth.priority = UILayoutPriorityRequired - 1;
        self.preferredTitleWidth.active = YES;
    } else {
        self.preferredTitleWidth.constant = width;
    }
    [self invalidateIntrinsicContentSize];
    [self setNeedsLayout];
    if (!previous || !animated) {
        for (UIView *child in self.subviews)
            if (child != content && [child isKindOfClass:UIStackView.class]) [child removeFromSuperview];
        return;
    }
    previous.autoresizingMask = UIViewAutoresizingFlexibleLeftMargin | UIViewAutoresizingFlexibleRightMargin |
        UIViewAutoresizingFlexibleTopMargin | UIViewAutoresizingFlexibleBottomMargin;
    previous.accessibilityElementsHidden = YES;
    content.alpha = 0;
    // A push or a Back slides the titles as UIKit's navigation bar does: the next title from the
    // edge its screen comes from, the one left toward the other edge, both fading on the screen's
    // spring.
    CGFloat direction = [motion isEqualToString:@"push"] ? 1 : [motion isEqualToString:@"pop"] ? -1 : 0;
    if (direction != 0) {
        CGFloat distance = MIN(96, CGRectGetWidth(self.superview.bounds) / 4);
        content.transform = CGAffineTransformMakeTranslation(direction * distance, 0);
        [UIView animateWithDuration:0.5 delay:0 usingSpringWithDamping:1 initialSpringVelocity:0
                            options:NGHeaderAnimationOptions animations:^{
            content.transform = CGAffineTransformIdentity;
            previous.transform = CGAffineTransformMakeTranslation(-direction * distance, 0);
        } completion:^(__unused BOOL finished) {
            [previous removeFromSuperview];
        }];
        [UIView animateWithDuration:0.16 delay:0 options:NGHeaderAnimationOptions animations:^{
            previous.alpha = 0;
        } completion:nil];
        [UIView animateWithDuration:0.24 delay:0.08 options:NGHeaderAnimationOptions animations:^{
            content.alpha = 1;
        } completion:nil];
        return;
    }
    [UIView animateWithDuration:0.18 delay:0 options:NGHeaderAnimationOptions animations:^{
        previous.alpha = 0;
        content.alpha = 1;
    } completion:^(__unused BOOL finished) {
        [previous removeFromSuperview];
    }];
}
@end
#endif

@class NGSurface;
@class NGSearch, NGPicker, NGTextArea;
@interface NGTarget : NSObject
@property(nonatomic, weak) NGSurface *surface;
@property(nonatomic, copy) NSString *itemID;
- (void)activate:(id)sender;
- (void)hover:(id)sender;
- (void)hoverEntered:(BOOL)entered;
@end

#if TARGET_OS_OSX
@interface NGGlassButton : NSButton
@property(nonatomic, weak) NGTarget *hoverTarget;
@property(nonatomic, strong) NSTrackingArea *nativeTracking;
@end
@implementation NGGlassButton
- (void)updateTrackingAreas {
    [super updateTrackingAreas];
    if (self.nativeTracking) [self removeTrackingArea:self.nativeTracking];
    self.nativeTracking = [[NSTrackingArea alloc] initWithRect:NSZeroRect options:NSTrackingMouseEnteredAndExited | NSTrackingActiveInActiveApp | NSTrackingInVisibleRect owner:self userInfo:nil];
    [self addTrackingArea:self.nativeTracking];
}
- (void)mouseEntered:(NSEvent *)event { [super mouseEntered:event]; [self.hoverTarget hoverEntered:YES]; }
- (void)mouseExited:(NSEvent *)event { [super mouseExited:event]; [self.hoverTarget hoverEntered:NO]; }
@end
#endif

@interface NGSurface : NSObject
#if !TARGET_OS_OSX
<UITabBarDelegate, UITabBarControllerDelegate>
#endif
@property(nonatomic, weak) WKWebView *webview;
@property(nonatomic, strong) NGHost *host;
@property(nonatomic, weak) WKWebView *registryWebview;
@property(nonatomic, strong) NGView *clip;
@property(nonatomic, strong) NSMutableDictionary<NSString *, NGButton *> *buttons;
@property(nonatomic, strong) NSMutableDictionary<NSString *, NGTarget *> *targets;
@property(nonatomic, strong) NSMutableDictionary<NSString *, NSDictionary *> *buttonModels;
@property(nonatomic, strong) NSMutableDictionary<NSString *, NGView *> *actionGroups;
@property(nonatomic, copy) NSDictionary *configuration;
@property(nonatomic, strong) NSMutableArray *observers;
@property(nonatomic, strong) NGSearch *search;
#if !TARGET_OS_OSX
@property(nonatomic, strong) NGTextArea *textArea;
/** A composer's control stands on the keyboard before the page has heard of it. */
@property(nonatomic) BOOL ridesKeyboard;
@property(nonatomic) CGFloat rideBottom;
/** How far the keyboard lifted the field that leads the ride. */
@property(nonatomic) CGFloat rideLift;
@property(nonatomic) NSUInteger rideSession;
#endif
@property(nonatomic, copy) NSString *headerSearchID;
@property(nonatomic) void *segmentsHost;
@property(nonatomic, strong) NGView *segmentsView;
@property(nonatomic, strong) NGPicker *picker;
@property(nonatomic, copy) NSString *pickerItemID;
@property(nonatomic, copy) NSDictionary *pickerModel;
#if TARGET_OS_OSX
@property(nonatomic, strong) id keyMonitor;
- (BOOL)handleFindEvent:(NSEvent *)event;
#else
@property(nonatomic, strong) UINavigationBar *navigationBar;
@property(nonatomic, strong) UINavigationController *headerNavigationController;
@property(nonatomic, strong) NSMutableDictionary<NSString *, UIBarButtonItem *> *headerItems;
@property(nonatomic, copy) NSArray<NSArray<UIBarButtonItem *> *> *headerLeadingItems;
@property(nonatomic, copy) NSArray<NSArray<UIBarButtonItem *> *> *headerTrailingItems;
@property(nonatomic, copy) NSDictionary *headerModel;
@property(nonatomic, strong) NSLayoutConstraint *headerTitleWidth;
@property(nonatomic, strong) NGTarget *headerTitleTarget;
@property(nonatomic, strong) UIScrollView *filterRail;
@property(nonatomic, strong) UITabBar *tabBar;
@property(nonatomic, strong) UITabBarController *tabController;
@property(nonatomic, strong) NSMutableDictionary<NSString *, UITabBarItem *> *tabItems;
@property(nonatomic, strong) NSMutableDictionary<NSString *, NSDictionary *> *tabModels;
@property(nonatomic, strong) UIViewPropertyAnimator *tabAnimator;
@property(nonatomic, strong) NGTabIconAnimation *iconAnimation;
@property(nonatomic) BOOL tabMinimized;
@property(nonatomic) CGFloat verticalScale;
@property(nonatomic, strong) NSLayoutConstraint *tabTrailing;
@property(nonatomic, strong) NSLayoutConstraint *tabLeading;
@property(nonatomic) CGFloat tabSearchRoom;
// While its field edits, a search rides the keyboard: native owns its frame, not the web.
@property(nonatomic) BOOL searchKeyboardDriven;
@property(nonatomic) CGRect searchRestFrame;
/** Counts keyboard geometry the dock search followed: focus waits for the first one. */
@property(nonatomic) NSUInteger searchKeyboardChanges;
/** The keyboard the dock search last followed stood raised. */
@property(nonatomic) BOOL searchKeyboardRaised;
/** Counts dock search focus sessions: a later focus re-arms the wait for the keyboard. */
@property(nonatomic) NSUInteger searchFocusSessions;
/** Grows the field to its web anchor when no software keyboard rose after focus. */
@property(nonatomic, strong) UIViewPropertyAnimator *searchReleaseAnimator;
@property(nonatomic, strong) UIViewPropertyAnimator *searchHeaderAnimator;
@property(nonatomic) CGRect semanticSearchRestFrame;
@property(nonatomic) CGRect semanticSearchExpandedFrame;
@property(nonatomic) CGRect semanticSearchTarget;
@property(nonatomic) BOOL semanticSearchHidingChrome;
@property(nonatomic, copy) NSString *semanticSearchGroup;
- (void)placeHeaderSearch:(CGRect)frame;
- (void)releaseUnraisedSearch:(CGRect)held changes:(NSUInteger)changes session:(NSUInteger)session;
- (void)updateTabBarMinimizedAnimated:(BOOL)animated;
- (void)followKeyboard:(NSNotification *)note;
- (void)fadeTabBarForKeyboard:(NSNotification *)note;
#endif
@property(nonatomic) BOOL keyboardVisible;
@property(nonatomic) CGFloat bottomInset;
@property(nonatomic) CGFloat platterHeight;
@property(nonatomic) CGFloat platterBottom;
@property(nonatomic) CGFloat platterLeft;
@property(nonatomic) CGFloat platterWidth;
@property(nonatomic) void *context;
@property(nonatomic) NGActionCallback action;
@property(nonatomic) NGReleaseCallback releaseContext;
@property(nonatomic) unsigned long long sequence;
@property(nonatomic, copy) NSDictionary *latestMove;
- (void)apply:(NSDictionary *)configuration;
- (void)move:(NSDictionary *)position;
- (void)activate:(NSString *)itemID;
- (void)hover:(NSString *)itemID entered:(BOOL)entered;
- (void)dispose;
- (void)emitInput:(NSString *)type item:(NSString *)itemID values:(NSDictionary *)values;
@end

#if !TARGET_OS_OSX
static CGRect NGRect(NSDictionary *rect);
static BOOL NGHasVerticalBar(UITraitCollection *traits);
static NSHashTable<NGSurface *> *NGTabSurfaces(void);
static void NGRehostVerticalTabs(NGSurface *leaving);

static void NGStopScrollDeceleration(UIView *view) API_AVAILABLE(ios(17.4)) {
    if ([view isKindOfClass:UIScrollView.class]) {
        UIScrollView *scrollView = (UIScrollView *)view;
        if (scrollView.decelerating) [scrollView stopScrollingAndZooming];
    }
    for (UIView *child in view.subviews) NGStopScrollDeceleration(child);
}

// The document viewport stays at zero while workspace lists scroll inside it. Give
// UIKit a scroll-to-top recipient that relays the system gesture to the workspace.
@interface NGStatusBarScroll : UIScrollView <UIScrollViewDelegate>
@property(nonatomic, weak) WKWebView *webview;
@end
@implementation NGStatusBarScroll
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event {
    (void)point; (void)event;
    return nil;
}
- (void)layoutSubviews {
    [super layoutSubviews];
    CGSize size = CGSizeMake(self.bounds.size.width, self.bounds.size.height + 1);
    if (!CGSizeEqualToSize(self.contentSize, size)) self.contentSize = size;
    if (self.contentOffset.y != 1) self.contentOffset = CGPointMake(0, 1);
}
- (BOOL)scrollViewShouldScrollToTop:(UIScrollView *)scrollView {
    (void)scrollView;
    [self.webview evaluateJavaScript:@"window.dispatchEvent(new Event('native-glass:scroll-to-top'))" completionHandler:nil];
    return NO;
}
@end

#if !TARGET_OS_OSX
// A navigation bar title grows with Dynamic Type only up to the largest standard size.
static UIFont *NGHeaderFont(UIFontTextStyle style) {
    UIContentSizeCategory current = UIApplication.sharedApplication.preferredContentSizeCategory;
    UIContentSizeCategory largest = UIContentSizeCategoryExtraExtraLarge;
    UIContentSizeCategory category = UIContentSizeCategoryCompareToCategory(current, largest) == NSOrderedDescending ? largest : current;
    return [UIFont preferredFontForTextStyle:style compatibleWithTraitCollection:[UITraitCollection traitCollectionWithPreferredContentSizeCategory:category]];
}
#endif

// The canvas under the page: the app's LaunchBackground colour set (light and dark, written by
// `glass native`), so the window seen through the status bar's scroll-edge fade, a rubber-band
// overscroll or a sheet's gap follows the appearance. tauri.conf.json can hold only one static
// colour, the light one.
void native_glass_paint_canvas(void *view) {
    WKWebView *webview = (__bridge WKWebView *)view;
    UIColor *canvas = [UIColor colorNamed:@"LaunchBackground"];
    if (!canvas) return;
    webview.backgroundColor = canvas;
    webview.scrollView.backgroundColor = canvas;
    webview.superview.backgroundColor = canvas;
    webview.window.backgroundColor = canvas;
}

// iOS drops the launch screen at the app's first frame, about a second before a web view paints
// its page, and the gap shows an empty window. The same launch screen stands over the web view
// from its creation until the page has painted. Once per launch: a later reload has no cover.
static UIView *NGLaunchCover;
static void NGDropLaunchCover(void) {
    UIView *cover = NGLaunchCover;
    if (!cover) return;
    NGLaunchCover = nil;
    [UIView animateWithDuration:0.15 animations:^{ cover.alpha = 0; } completion:^(BOOL finished) {
        (void)finished;
        [cover removeFromSuperview];
    }];
}
// iOS keeps its picture of the launch screen across app updates, so a changed launch screen would
// show the old one for good. The first launch of a new version drops it; the next draws it anew.
static void NGRefreshLaunchSnapshots(void) {
    NSString *key = @"native-glass.launch-version";
    NSString *version = [NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleVersion"];
    NSUserDefaults *defaults = NSUserDefaults.standardUserDefaults;
    if (!version || [version isEqual:[defaults stringForKey:key]]) return;
    [defaults setObject:version forKey:key];
    NSURL *library = [NSFileManager.defaultManager URLsForDirectory:NSLibraryDirectory inDomains:NSUserDomainMask].firstObject;
    [NSFileManager.defaultManager removeItemAtURL:[library URLByAppendingPathComponent:@"SplashBoard"] error:nil];
}
void native_glass_cover_launch(void *view) {
    static BOOL covered;
    WKWebView *webview = (__bridge WKWebView *)view;
    NSString *name = [NSBundle.mainBundle objectForInfoDictionaryKey:@"UILaunchStoryboardName"];
    if (covered || !webview.superview || !name.length) return;
    covered = YES;
    NGRefreshLaunchSnapshots();
    if (![NSBundle.mainBundle URLForResource:name withExtension:@"storyboardc"]) return;
    UIView *cover = [[UIStoryboard storyboardWithName:name bundle:nil] instantiateInitialViewController].view;
    if (!cover) return;
    cover.userInteractionEnabled = NO;
    cover.accessibilityElementsHidden = YES;
    cover.frame = webview.superview.bounds;
    cover.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    // Above the native controls too, which join the same parent later.
    cover.layer.zPosition = 10000;
    [webview.superview addSubview:cover];
    NGLaunchCover = cover;
    // A page that never finishes loading still shows what it has.
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 6 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ NGDropLaunchCover(); });
}
/** The page has loaded: the cover goes once two frames of it are drawn. */
void native_glass_uncover_launch(void *view) {
    if (!NGLaunchCover) return;
    WKWebView *webview = (__bridge WKWebView *)view;
    [webview callAsyncJavaScript:@"await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))"
                       arguments:nil inFrame:nil inContentWorld:WKContentWorld.pageWorld
               completionHandler:^(id result, NSError *error) { (void)result; (void)error; NGDropLaunchCover(); }];
}

void native_glass_install_status_bar_scroll(void *view) {
    static char statusBarScrollKey;
    WKWebView *webview = (__bridge WKWebView *)view;
    if (!webview.superview) return;
    NGStatusBarScroll *relay = objc_getAssociatedObject(webview, &statusBarScrollKey);
    if (!relay) {
        relay = [[NGStatusBarScroll alloc] initWithFrame:webview.frame];
        relay.webview = webview;
        relay.delegate = relay;
        relay.accessibilityElementsHidden = YES;
        relay.showsVerticalScrollIndicator = NO;
        relay.showsHorizontalScrollIndicator = NO;
        relay.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
        relay.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
        objc_setAssociatedObject(webview, &statusBarScrollKey, relay, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
    webview.scrollView.scrollsToTop = NO;
    if (relay.superview != webview.superview) {
        relay.frame = webview.frame;
        [webview.superview insertSubview:relay belowSubview:webview];
    }
}

static char edgeAdapterKey;
// Only an explicitly opted-in leading control needs native interception. DOM scroll owners
// retain their own gestures because touches originating in WKWebView are never accepted here.
@interface NGEdgeAdapter : NSObject <UIGestureRecognizerDelegate>
@property(nonatomic, weak) WKWebView *webview;
@property(nonatomic, strong) UIPanGestureRecognizer *recognizer;
@property(nonatomic, weak) NGSurface *surface;
@property(nonatomic, copy) NSString *epoch;
@property(nonatomic, copy) NSString *gestureID;
@property(nonatomic, strong) NSNumber *generation;
@property(nonatomic) CGPoint origin;
@property(nonatomic) CGFloat scale;
@property(nonatomic) CFTimeInterval started;
@property(nonatomic) BOOL recognized;
// A surface that opted into dragging (`dragEpoch`) is moved from any point of it, in any
// direction; the edge navigation is a horizontal swipe from the leading edge only.
@property(nonatomic) BOOL drag;
- (void)cancelSurface:(NGSurface *)surface;
@end
@implementation NGEdgeAdapter
- (NSString *)inputType { return self.drag ? @"drag" : @"edgeSwipe"; }
- (NSString *)epochKey { return self.drag ? @"dragEpoch" : @"edgeSwipeEpoch"; }
- (void)cancelSurface:(NGSurface *)surface {
    if (self.surface != surface) return;
    self.surface = nil;
    BOOL recognized = self.recognized; self.recognized = NO;
    if (recognized) [surface emitInput:[self inputType] item:surface.configuration[@"items"][0][@"id"] values:@{
        @"epoch": self.epoch, @"gestureId": self.gestureID, @"phase": @"cancelled",
        @"x": @(self.origin.x), @"y": @(self.origin.y), @"time": @((CACurrentMediaTime() - self.started) * 1000)
    }];
    self.recognizer.enabled = NO; self.recognizer.enabled = YES;
}
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)recognizer shouldReceiveTouch:(UITouch *)touch {
    if (recognizer.numberOfTouches > 0) return NO;
    NSDictionary *registry = objc_getAssociatedObject(self.webview, &registryKey);
    self.surface = nil;
    for (NGSurface *surface in registry.allValues) {
        BOOL drag = [surface.configuration[@"dragEpoch"] isKindOfClass:NSString.class];
        if ((!drag && ![surface.configuration[@"edgeSwipeEpoch"] isKindOfClass:NSString.class]) ||
            surface.host.hidden || !surface.host.allowsInteraction || !surface.host.userInteractionEnabled ||
            ![touch.view isDescendantOfView:surface.host]) continue;
        CGRect viewport = NGRect(surface.configuration[@"viewport"]);
        CGFloat scale = viewport.size.width / MAX(1, self.webview.bounds.size.width);
        CGPoint point = [touch locationInView:self.webview];
        CGPoint origin = CGPointMake(point.x * scale + viewport.origin.x, point.y * scale + viewport.origin.y);
        if (!drag && origin.x > 24) continue;
        self.drag = drag;
        self.surface = surface;
        self.epoch = surface.configuration[[self epochKey]];
        self.generation = surface.configuration[@"generation"];
        self.scale = scale; self.origin = origin; self.recognized = NO;
        self.started = CACurrentMediaTime();
        self.gestureID = NSUUID.UUID.UUIDString;
        return YES;
    }
    return NO;
}
- (BOOL)gestureRecognizerShouldBegin:(UIGestureRecognizer *)recognizer {
    CGPoint distance = [(UIPanGestureRecognizer *)recognizer translationInView:self.webview];
    if (self.drag) return self.surface != nil;
    return self.surface && distance.x > fabs(distance.y) * 1.5;
}
- (void)changed:(UIPanGestureRecognizer *)recognizer {
    NGSurface *surface = self.surface;
    if (!surface || ![surface.configuration[@"generation"] isEqual:self.generation] ||
        ![surface.configuration[[self epochKey]] isEqual:self.epoch]) return;
    NSString *phase;
    switch (recognizer.state) {
        case UIGestureRecognizerStateBegan: phase = @"began"; break;
        case UIGestureRecognizerStateChanged: phase = @"changed"; break;
        case UIGestureRecognizerStateEnded: phase = @"ended"; break;
        default: phase = @"cancelled"; break;
    }
    CGPoint distance = [recognizer translationInView:self.webview];
    NSString *itemID = surface.configuration[@"items"][0][@"id"];
    if (recognizer.state == UIGestureRecognizerStateBegan) {
        self.recognized = YES;
        [surface emitInput:[self inputType] item:itemID values:@{
            @"epoch": self.epoch, @"gestureId": self.gestureID, @"phase": @"began",
            @"x": @(self.origin.x), @"y": @(self.origin.y), @"time": @0
        }];
        phase = @"changed";
    }
    [surface emitInput:[self inputType] item:itemID values:@{
        @"epoch": self.epoch, @"gestureId": self.gestureID, @"phase": phase,
        @"x": @(self.origin.x + distance.x * self.scale), @"y": @(self.origin.y + distance.y * self.scale),
        @"time": @((CACurrentMediaTime() - self.started) * 1000)
    }];
    if (recognizer.state == UIGestureRecognizerStateEnded || recognizer.state == UIGestureRecognizerStateCancelled || recognizer.state == UIGestureRecognizerStateFailed) { self.surface = nil; self.recognized = NO; }
}
@end
static void NGInstallEdgeAdapter(WKWebView *webview) {
    NGEdgeAdapter *adapter = objc_getAssociatedObject(webview, &edgeAdapterKey);
    if (!adapter) {
        adapter = [NGEdgeAdapter new]; adapter.webview = webview;
        adapter.recognizer = [[UIPanGestureRecognizer alloc] initWithTarget:adapter action:@selector(changed:)];
        adapter.recognizer.maximumNumberOfTouches = 1;
        adapter.recognizer.delegate = adapter;
        adapter.recognizer.cancelsTouchesInView = YES;
        adapter.recognizer.delaysTouchesBegan = NO;
        objc_setAssociatedObject(webview, &edgeAdapterKey, adapter, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
    if (adapter.recognizer.view != webview.superview) [webview.superview addGestureRecognizer:adapter.recognizer];
}
#endif

static BOOL NGReducedTransparency(void) {
#if TARGET_OS_OSX
    return NSWorkspace.sharedWorkspace.accessibilityDisplayShouldReduceTransparency;
#else
    return UIAccessibilityIsReduceTransparencyEnabled();
#endif
}
static BOOL NGAvailable(void) {
#if TARGET_OS_OSX
    if (@available(macOS 26.0, *)) return YES;
#else
    if (@available(iOS 26.0, *)) return YES;
#endif
    return NO;
}
static NSDictionary *NGCapabilities(void) {
    BOOL available = NGAvailable();
    BOOL reduced = NGReducedTransparency();
    return @{@"available": @(available), @"liquidGlass": [NSNumber numberWithBool:available && !reduced],
             @"reduceTransparency": @(reduced), @"engine": !available ? @"unsupported" : reduced ? @"opaque" : @"liquid-glass",
             @"moves": @YES, @"presentations": @YES, @"share": @YES, @"capture": @YES, @"datePicker": @YES,
#if TARGET_OS_OSX
             @"platform": @"macos", @"phone": @NO, @"header": @NO, @"filterRail": @NO, @"segmented": @(available)
#else
             @"platform": @"ios", @"phone": @(UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone),
             @"sheets": @YES, @"nativeSheets": @(available), @"header": @(available), @"filterRail": @(available), @"segmented": @(available), @"textInput": @(available), @"textArea": @(available)
#endif
    };
}
static CGRect NGRect(NSDictionary *rect) {
    return CGRectMake([rect[@"x"] doubleValue], [rect[@"y"] doubleValue], [rect[@"width"] doubleValue], [rect[@"height"] doubleValue]);
}
static CGRect NGScaleRect(CGRect rect, CGFloat sx, CGFloat sy) {
    return CGRectMake(rect.origin.x * sx, rect.origin.y * sy, rect.size.width * sx, rect.size.height * sy);
}
// Convert CSS layout-viewport coordinates into the owning WKWebView's local space.
static CGRect NGWebViewRect(WKWebView *webview, CGRect rect, CGRect viewport) {
    CGFloat scale = viewport.size.width > 0 ? webview.bounds.size.width / viewport.size.width : 1;
    CGRect frame = NGScaleRect(rect, scale, scale);
    frame.origin.x -= viewport.origin.x * scale; frame.origin.y -= viewport.origin.y * scale;
#if TARGET_OS_OSX
    if (webview.isFlipped) frame.origin.y += NSMinY(webview.bounds);
    else frame.origin.y = NSMaxY(webview.bounds) - CGRectGetMaxY(frame);
#endif
    return frame;
}
static char *NGJSON(NSDictionary *value) {
    NSData *data = [NSJSONSerialization dataWithJSONObject:value options:0 error:nil];
    return strdup([[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding].UTF8String);
}
// The app accent (setTint in the guest SDK). AppKit and UIKit would otherwise paint prominent
// buttons and counters with the system accent; without an app tint the plugin keeps the kit's
// default accent (DEFAULT_ACCENT in glass-config, --dg-accent of glass-ui).
static const NSUInteger NGDefaultTintRGB = 0x2f6fed;
static NSUInteger NGTintRGB = NGDefaultTintRGB;
// The dark-appearance accent of the window tint; NSNotFound uses the light one.
static NSUInteger NGTintDarkRGB = NSNotFound;
static BOOL NGWindowTintSet = NO;
static void NGApplyTint(id value) {
    if ([value isKindOfClass:NSNumber.class] && [value unsignedIntegerValue] <= 0xffffff) NGTintRGB = [value unsignedIntegerValue];
}
#if !TARGET_OS_OSX
static UIColor *NGColorRGB(NSUInteger rgb) {
    return [UIColor colorWithRed:((rgb >> 16) & 0xff) / 255.0 green:((rgb >> 8) & 0xff) / 255.0 blue:(rgb & 0xff) / 255.0 alpha:1.0];
}
static UIColor *NGBrandColor(void) {
    return NGColorRGB(NGTintRGB);
}
// The app accent as every window's tint, so system sheets, pickers, menu checkmarks, alerts and
// the caret follow the app instead of the system blue. Light and dark are resolved per trait.
static UIColor *NGWindowTint(void) {
    if (!NGWindowTintSet) return nil;
    NSUInteger light = NGTintRGB, dark = NGTintDarkRGB == NSNotFound ? NGTintRGB : NGTintDarkRGB;
    if (light == dark) return NGColorRGB(light);
    return [UIColor colorWithDynamicProvider:^UIColor *(UITraitCollection *traits) {
        return NGColorRGB(traits.userInterfaceStyle == UIUserInterfaceStyleDark ? dark : light);
    }];
}
static void NGTintWindows(void) {
    UIColor *tint = NGWindowTint();
    for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
        if (![scene isKindOfClass:UIWindowScene.class]) continue;
        for (UIWindow *window in ((UIWindowScene *)scene).windows) window.tintColor = tint;
    }
    // A window that appears later (another scene, an alert) takes the same tint.
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        [NSNotificationCenter.defaultCenter addObserverForName:UIWindowDidBecomeVisibleNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
            if (NGWindowTintSet && [note.object isKindOfClass:UIWindow.class]) ((UIWindow *)note.object).tintColor = NGWindowTint();
        }];
    });
}
#else
static NSColor *NGBrandColor(void) {
    return [NSColor colorWithSRGBRed:((NGTintRGB >> 16) & 0xff) / 255.0 green:((NGTintRGB >> 8) & 0xff) / 255.0 blue:(NGTintRGB & 0xff) / 255.0 alpha:1.0];
}
#endif

static CGFloat NGWeight(id value) {
    NSInteger weight = [value isKindOfClass:NSNumber.class] ? [value integerValue] : 400;
    if (weight >= 900) return NGFontWeight(Black);
    if (weight >= 800) return NGFontWeight(Heavy);
    if (weight >= 700) return NGFontWeight(Bold);
    if (weight >= 600) return NGFontWeight(Semibold);
    if (weight >= 500) return NGFontWeight(Medium);
    if (weight >= 400) return NGFontWeight(Regular);
    if (weight >= 300) return NGFontWeight(Light);
    if (weight >= 200) return NGFontWeight(Thin);
    return NGFontWeight(UltraLight);
}
// The count belongs to the native title, not a separately synchronized overlay view.
static NSTextAttachment *NGBadgeAttachment(NSUInteger count, CGFloat fontSize, CGFloat capHeight, BOOL enabled, BOOL dark, id accent, BOOL filled) {
    static NSCache *images; static dispatch_once_t once;
    dispatch_once(&once, ^{ images = [NSCache new]; images.countLimit = 128; });
#if TARGET_OS_OSX
    NSColor *ink = accent ?: NGBrandColor();
#else
    // An untinted count is the app's solid counter: white figures on the brand colour.
    BOOL solid = ![accent isKindOfClass:UIColor.class];
    UIColor *ink = [solid ? NGBrandColor() : accent resolvedColorWithTraitCollection:[UITraitCollection traitCollectionWithUserInterfaceStyle:dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight]];
#endif
#if TARGET_OS_OSX
    BOOL solid = NO;
#endif
    NSString *key = [NSString stringWithFormat:@"%lu/%g/%d/%d/%d/%d/%@", (unsigned long)count, fontSize, enabled, dark, filled, solid, ink];
    NGImage *image = [images objectForKey:key];
    if (!image) {
#if TARGET_OS_OSX
        NSFont *font = [NSFont systemFontOfSize:fontSize * 11 / 14 weight:NSFontWeightSemibold];
#else
        UIFont *font = [UIFont systemFontOfSize:fontSize * 11 / 14 weight:UIFontWeightSemibold];
#endif
        NSString *text = [NSString stringWithFormat:@"%lu", (unsigned long)count];
#if TARGET_OS_OSX
        NSColor *figures = [ink colorWithAlphaComponent:enabled ? (filled ? 1 : 0.85) : 0.35];
#else
        UIColor *figures = solid ? [UIColor.whiteColor colorWithAlphaComponent:enabled ? 1 : 0.6] : [ink colorWithAlphaComponent:enabled ? (filled ? 1 : 0.85) : 0.35];
#endif
        NSDictionary *attributes = @{NSFontAttributeName:font, NSForegroundColorAttributeName:figures};
        CGSize textSize = [text sizeWithAttributes:attributes];
        CGFloat height = ceil(fontSize * 18 / 14);
        CGSize size = CGSizeMake(MAX(height, ceil(textSize.width) + 8), height);
        void (^draw)(void) = ^{
            [[ink colorWithAlphaComponent:solid ? (enabled ? 1 : 0.35) : (enabled ? 0.16 : 0.06)] setFill];
#if TARGET_OS_OSX
            [[NSBezierPath bezierPathWithRoundedRect:(CGRect){CGPointZero, size} xRadius:height / 2 yRadius:height / 2] fill];
#else
            if (filled) [UIColor.whiteColor setFill];
            [[UIBezierPath bezierPathWithRoundedRect:(CGRect){CGPointZero, size} cornerRadius:height / 2] fill];
#endif
            [text drawAtPoint:CGPointMake((size.width - textSize.width) / 2, (size.height - textSize.height) / 2) withAttributes:attributes];
        };
#if TARGET_OS_OSX
        image = [NSImage imageWithSize:size flipped:YES drawingHandler:^BOOL(NSRect bounds) { (void)bounds; draw(); return YES; }];
#else
        image = [[[UIGraphicsImageRenderer alloc] initWithSize:size] imageWithActions:^(UIGraphicsImageRendererContext *context) { (void)context; draw(); }];
#endif
        [images setObject:image forKey:key];
    }
    NSTextAttachment *attachment = [NSTextAttachment new]; attachment.image = image;
    CGSize size = [image size];
    attachment.bounds = CGRectMake(0, (capHeight - size.height) / 2, size.width, size.height);
    return attachment;
}
#if TARGET_OS_OSX
static NSAttributedString *NGButtonTitle(NSString *title, NSFont *font, BOOL enabled, BOOL disclosure, NSUInteger badge, BOOL dark, BOOL leading, NSColor *accent) API_AVAILABLE(macos(12.0));
static NSAttributedString *NGButtonTitle(NSString *title, NSFont *font, BOOL enabled, BOOL disclosure, NSUInteger badge, BOOL dark, BOOL leading, NSColor *accent) {
    NSColor *color = accent ? [accent colorWithAlphaComponent:enabled ? 1 : 0.35] : (enabled ? NSColor.controlTextColor : NSColor.disabledControlTextColor);
    NSMutableParagraphStyle *paragraph = [NSMutableParagraphStyle new];
    paragraph.alignment = leading ? NSTextAlignmentLeft : NSTextAlignmentCenter;
    // Keep the trailing disclosure visible when a long title is shortened by AppKit.
    paragraph.lineBreakMode = badge || disclosure ? NSLineBreakByTruncatingMiddle : NSLineBreakByTruncatingTail;
    NSMutableAttributedString *label = [[NSMutableAttributedString alloc] initWithString:title attributes:@{NSFontAttributeName:font, NSForegroundColorAttributeName:color, NSParagraphStyleAttributeName:paragraph}];
    if (badge) {
        if (label.length) [label appendAttributedString:[[NSAttributedString alloc] initWithString:@" "]];
        [label appendAttributedString:[NSAttributedString attributedStringWithAttachment:NGBadgeAttachment(badge, font.pointSize, font.capHeight, enabled, dark, accent, NO)]];
    }
    if (disclosure) {
        [label appendAttributedString:[[NSAttributedString alloc] initWithString:@" "]];
        NSImageSymbolConfiguration *size = [NSImageSymbolConfiguration configurationWithPointSize:font.pointSize weight:NSFontWeightMedium scale:NSImageSymbolScaleSmall];
        NSImageSymbolConfiguration *palette = [NSImageSymbolConfiguration configurationWithPaletteColors:@[color]];
        NSImage *chevron = [[NSImage imageWithSystemSymbolName:@"chevron.down" accessibilityDescription:nil] imageWithSymbolConfiguration:[size configurationByApplyingConfiguration:palette]];
        NSTextAttachment *attachment = [NSTextAttachment new];
        attachment.image = chevron;
        attachment.bounds = CGRectMake(0, (font.capHeight - chevron.size.height) / 2, chevron.size.width, chevron.size.height);
        [label appendAttributedString:[NSAttributedString attributedStringWithAttachment:attachment]];
    }
    [label addAttributes:@{NSFontAttributeName:font, NSParagraphStyleAttributeName:paragraph} range:NSMakeRange(0, label.length)];
    return label;
}
#else
static NSAttributedString *NGButtonTitle(NSString *title, UIFont *font, BOOL enabled, BOOL disclosure, NSUInteger badge, BOOL dark, BOOL leading, UIColor *foreground, UIColor *badgeTint) {
    UIColor *ink = [(foreground ?: (dark ? UIColor.whiteColor : UIColor.blackColor)) colorWithAlphaComponent:enabled ? 1 : 0.35];
    NSMutableParagraphStyle *paragraph = [NSMutableParagraphStyle new];
    paragraph.alignment = leading ? NSTextAlignmentLeft : NSTextAlignmentCenter;
    paragraph.lineBreakMode = badge || disclosure ? NSLineBreakByTruncatingMiddle : NSLineBreakByTruncatingTail;
    NSMutableAttributedString *label = [[NSMutableAttributedString alloc] initWithString:title attributes:@{NSFontAttributeName:font, NSForegroundColorAttributeName:ink, NSParagraphStyleAttributeName:paragraph}];
    if (badge) {
        if (label.length) [label appendAttributedString:[[NSAttributedString alloc] initWithString:@" "]];
        [label appendAttributedString:[NSAttributedString attributedStringWithAttachment:NGBadgeAttachment(badge, font.pointSize, font.capHeight, enabled, dark, badgeTint, badgeTint != nil)]];
    }
    if (disclosure) {
        UIImageSymbolConfiguration *configuration = [UIImageSymbolConfiguration configurationWithPointSize:font.pointSize weight:UIImageSymbolWeightMedium scale:UIImageSymbolScaleSmall];
        UIImage *chevron = [[UIImage systemImageNamed:@"chevron.down" withConfiguration:configuration] imageWithTintColor:ink renderingMode:UIImageRenderingModeAlwaysOriginal];
        NSTextAttachment *attachment = [NSTextAttachment new]; attachment.image = chevron;
        attachment.bounds = CGRectMake(0, (font.capHeight - chevron.size.height) / 2, chevron.size.width, chevron.size.height);
        [label appendAttributedString:[[NSAttributedString alloc] initWithString:@" "]];
        [label appendAttributedString:[NSAttributedString attributedStringWithAttachment:attachment]];
    }
    [label addAttributes:@{NSFontAttributeName:font, NSParagraphStyleAttributeName:paragraph} range:NSMakeRange(0, label.length)];
    return label;
}
#endif
#include "GlassInputs.m"
#include "GlassTextArea.m"

static NGImage *NGControlImage(NSDictionary *item, CGFloat size) {
    if (![item[@"image"] isKindOfClass:NSString.class]) return nil;
    static NSCache *images; static dispatch_once_t once;
    dispatch_once(&once, ^{ images = [NSCache new]; images.countLimit = 128; });
    BOOL isTemplate = ![item[@"imageTemplate"] isEqual:@NO];
    NSString *key = [NSString stringWithFormat:@"%g/%d/%@", size, isTemplate, item[@"image"]];
    NGImage *image = [images objectForKey:key];
    if (!image) {
        NSData *data = NGPickerImageData(item[@"image"]);
        if (!data) return nil;
#if TARGET_OS_OSX
        image = [[NSImage alloc] initWithData:data];
        image.size = NSMakeSize(size, size); image.template = isTemplate;
#else
        UIImage *source = [UIImage imageWithData:data];
        if (!source) return nil;
        image = [[[[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(size, size)] imageWithActions:^(UIGraphicsImageRendererContext *context) {
            (void)context; [source drawInRect:CGRectMake(0, 0, size, size)];
        }] imageWithRenderingMode:isTemplate ? UIImageRenderingModeAlwaysTemplate : UIImageRenderingModeAlwaysOriginal];
#endif
        if (image) [images setObject:image forKey:key];
    }
    return image;
}
#if TARGET_OS_OSX
// A tinted glass bezel draws template images white, so the ink and the gap before a title
// belong to the image itself.
static NSImage *NGCaptionImage(NSImage *source, NSColor *ink, CGFloat gap) {
    if (!source.template || (!ink && gap == 0)) return source;
    NSSize size = source.size;
    NSImage *image = [NSImage imageWithSize:NSMakeSize(size.width + gap, size.height) flipped:NO drawingHandler:^BOOL(NSRect bounds) {
        NSRect frame = NSMakeRect(0, 0, size.width, bounds.size.height);
        [source drawInRect:frame];
        if (ink) { [ink set]; NSRectFillUsingOperation(frame, NSCompositingOperationSourceIn); }
        return YES;
    }];
    image.template = ink == nil;
    return image;
}
#endif

#include "GlassTabAnimation.m"

#if !TARGET_OS_OSX
static char NGButtonMenuModelKey;

// Action menus belong to the button; searchable and selection pickers keep their own presenter.
static UIMenu *NGButtonMenu(NSDictionary *picker, void (^choose)(NSString *)) {
    if (![picker[@"dismissOnAction"] boolValue] || [picker[@"searchable"] boolValue] ||
        [picker[@"multiple"] boolValue] || [picker[@"loading"] boolValue] || ![picker[@"items"] count]) return nil;
    for (NSDictionary *item in picker[@"items"])
        if (![item[@"selectionMode"] isKindOfClass:NSString.class] || ![item[@"selectionMode"] isEqualToString:@"action"]) return nil;
    NSMutableArray<UIMenuElement *> *sections = [NSMutableArray array];
    NSMutableArray<UIMenuElement *> *actions = [NSMutableArray array];
    NSString *group = @"";
    for (NSDictionary *item in picker[@"items"]) {
        NSString *nextGroup = [item[@"group"] isKindOfClass:NSString.class] ? item[@"group"] : @"";
        if (actions.count && ([item[@"separatorBefore"] boolValue] || ![group isEqual:nextGroup])) {
            [sections addObject:[UIMenu menuWithTitle:group image:nil identifier:nil options:UIMenuOptionsDisplayInline children:actions]];
            actions = [NSMutableArray array];
        }
        group = nextGroup;
        NSString *identifier = item[@"id"];
        UIAction *action = [UIAction actionWithTitle:item[@"title"] image:NGControlImage(item, 20) identifier:nil handler:^(__kindof UIAction *sender) {
            (void)sender; choose(identifier);
        }];
        if ([item[@"subtitle"] isKindOfClass:NSString.class]) action.subtitle = item[@"subtitle"];
        if ([item[@"disabled"] boolValue]) action.attributes |= UIMenuElementAttributesDisabled;
        if ([item[@"destructive"] boolValue]) action.attributes |= UIMenuElementAttributesDestructive;
        action.state = [item[@"selected"] boolValue] ? UIMenuElementStateOn : UIMenuElementStateOff;
        [actions addObject:action];
    }
    [sections addObject:[UIMenu menuWithTitle:group image:nil identifier:nil options:UIMenuOptionsDisplayInline children:actions]];
    return [UIMenu menuWithTitle:@"" children:sections];
}
#endif

@implementation NGTarget
- (void)activate:(id)sender { [self.surface activate:self.itemID]; }
- (void)hoverEntered:(BOOL)entered { [self.surface hover:self.itemID entered:entered]; }
- (void)hover:(id)sender {
#if !TARGET_OS_OSX
    UIHoverGestureRecognizer *gesture = sender;
    if (gesture.state == UIGestureRecognizerStateBegan) [self hoverEntered:YES];
    if (gesture.state == UIGestureRecognizerStateEnded) [self hoverEntered:NO];
#else
    (void)sender;
#endif
}
@end

static void NGSegmentAction(void *context, const char *itemID) {
    NGSurface *surface = (__bridge NGSurface *)context;
    if (itemID && !surface.host.hidden && surface.host.allowsInteraction) [surface activate:[NSString stringWithUTF8String:itemID]];
}

@implementation NGSurface
- (instancetype)init {
    if (!(self = [super init])) return nil;
    _host = [[NGHost alloc] initWithFrame:CGRectZero];
    _host.allowsInteraction = YES;
    _buttons = [NSMutableDictionary new];
    _targets = [NSMutableDictionary new];
    _buttonModels = [NSMutableDictionary new];
    _actionGroups = [NSMutableDictionary new];
    _observers = [NSMutableArray new];
    _clip = [[NGClip alloc] initWithFrame:CGRectZero];
    _clip.clipsToBounds = YES;
    [_clip addSubview:_host];
#if !TARGET_OS_OSX
    _tabItems = [NSMutableDictionary new]; _tabModels = [NSMutableDictionary new];
#endif
    __weak NGSurface *weakSelf = self;
#if TARGET_OS_OSX
    _host.wantsLayer = YES;
    _keyMonitor = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskKeyDown handler:^NSEvent *(NSEvent *event) {
        return [weakSelf handleFindEvent:event] ? nil : event;
    }];
    [_observers addObject:[NSWorkspace.sharedWorkspace.notificationCenter addObserverForName:NSWorkspaceAccessibilityDisplayOptionsDidChangeNotification object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
        (void)note;
        NGSurface *surface = weakSelf;
        [surface.buttonModels removeAllObjects];
        if (surface.configuration) [surface apply:surface.configuration];
    }]];
#else
    for (NSNotificationName name in @[UIAccessibilityReduceTransparencyStatusDidChangeNotification, UIAccessibilityReduceMotionStatusDidChangeNotification, UIContentSizeCategoryDidChangeNotification, UIKeyboardWillShowNotification, UIKeyboardWillHideNotification, UIKeyboardWillChangeFrameNotification, UIApplicationWillResignActiveNotification]) {
        [_observers addObject:[NSNotificationCenter.defaultCenter addObserverForName:name object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note) {
            NGSurface *surface = weakSelf;
            if ([note.name isEqualToString:UIApplicationWillResignActiveNotification]) { [surface.iconAnimation stop]; return; }
            BOOL frameChange = [note.name isEqualToString:UIKeyboardWillChangeFrameNotification];
            BOOL keyboard = [note.name isEqualToString:UIKeyboardWillShowNotification] || [note.name isEqualToString:UIKeyboardWillHideNotification];
            NSString *presentation = surface.configuration[@"presentation"];
            // The web learns the keyboard height only once it has finished rising, so an editing
            // search follows it natively, on the keyboard's own curve, instead of jumping after it.
            // WillChangeFrame covers both opening and closing. WillShow/WillHide describe the
            // same transition; starting it twice interrupts the first animation.
            if ([presentation isEqualToString:@"search"] && frameChange) [surface followKeyboard:note];
            if (frameChange) [surface rideKeyboard:note];
            if (frameChange) return;
            if (keyboard) {
                BOOL visible = [note.name isEqualToString:UIKeyboardWillShowNotification];
                BOOL changed = surface.keyboardVisible != visible;
                surface.keyboardVisible = visible;
                // Only the phone tab bar yields to the keyboard; rebuilding every button surface
                // here would run at the first frame of the keyboard transition.
                if (!changed || ![presentation isEqualToString:@"tabBar"]) return;
                if (surface.configuration) [surface fadeTabBarForKeyboard:note];
                return;
            }
            [surface.buttonModels removeAllObjects];
            if ([note.name isEqualToString:UIContentSizeCategoryDidChangeNotification]) surface.headerModel = nil;
            // Keyboard notifications arrive inside the system animation; controls must not inherit it.
            if (surface.configuration) [UIView performWithoutAnimation:^{ [surface apply:surface.configuration]; }];
        }]];
    }
    // A foldable moves its bars into a vertical strip as it closes and out of it as it opens.
    // The traits can settle after the web's last update, so the tab bar is hosted again for
    // the edge it now has.
    if (@available(iOS 27.1, *)) {
        [_host registerForTraitChanges:UITraitCollection.systemTraitsAffectingVerticalBarEdge withHandler:^(__unused id<UITraitEnvironment> environment, __unused UITraitCollection *previous) {
            NGSurface *surface = weakSelf;
            if (![surface.configuration[@"presentation"] isEqualToString:@"tabBar"]) return;
            if ([surface showsVerticalTabs] == (surface.tabController != nil)) return;
            [UIView performWithoutAnimation:^{ [surface apply:surface.configuration]; }];
        }];
    }
#endif
    return self;
}
- (void)dispose {
#if !TARGET_OS_OSX
    NGEdgeAdapter *adapter = objc_getAssociatedObject(self.registryWebview ?: self.webview, &edgeAdapterKey);
    [adapter cancelSurface:self];
    [self.iconAnimation stop]; self.iconAnimation = nil;
#endif
#if TARGET_OS_OSX
    if (self.keyMonitor) { [NSEvent removeMonitor:self.keyMonitor]; self.keyMonitor = nil; }
#endif
    [self.picker close]; self.picker.closed = nil; self.picker = nil;
    self.search.changed = nil; self.search.focused = nil; [self.search blur];
#if !TARGET_OS_OSX
    self.textArea.changed = nil; self.textArea.selected = nil; self.textArea.pasted = nil; self.textArea.heightChanged = nil; self.textArea.ghostTapped = nil;
    self.textArea.focused = nil; [self.textArea blur];
#endif
    if (self.segmentsHost) ng_segments_invalidate(self.segmentsHost);
#if !TARGET_OS_OSX
    UIViewController *segmentsController = self.segmentsHost ? (__bridge UIViewController *)ng_segments_controller(self.segmentsHost) : nil;
    if (segmentsController.parentViewController) [segmentsController willMoveToParentViewController:nil];
#endif
    [self.segmentsView removeFromSuperview]; self.segmentsView = nil; self.host.segmentsView = nil;
#if !TARGET_OS_OSX
    [segmentsController removeFromParentViewController];
    [self.headerNavigationController willMoveToParentViewController:nil];
    [self.headerNavigationController.view removeFromSuperview];
    [self.headerNavigationController removeFromParentViewController];
    if (self.headerNavigationController && NGHasVerticalBar(self.host.traitCollection)) NGRehostVerticalTabs(self);
    self.headerNavigationController = nil;
#endif
    if (self.segmentsHost) { ng_segments_release(self.segmentsHost); self.segmentsHost = NULL; }
    [self.host removeFromSuperview];
    [self.clip removeFromSuperview];
    for (id observer in self.observers) {
#if TARGET_OS_OSX
        [NSWorkspace.sharedWorkspace.notificationCenter removeObserver:observer];
#else
        [NSNotificationCenter.defaultCenter removeObserver:observer];
#endif
    }
    [self.observers removeAllObjects];
    if (self.context && self.releaseContext) self.releaseContext(self.context);
    self.context = NULL;
    self.action = NULL;
#if !TARGET_OS_OSX
    if (self.tabAnimator.state == UIViewAnimatingStateActive) [self.tabAnimator stopAnimation:YES];
    self.tabAnimator = nil;
    if (self.tabController) [self releaseTabHosting];
    [NGTabSurfaces() removeObject:self];
    if (self.searchHeaderAnimator.state == UIViewAnimatingStateActive) [self.searchHeaderAnimator stopAnimation:YES];
    self.searchHeaderAnimator = nil;
    self.host.onLayout = nil;
#endif
}
- (void)dealloc { [self dispose]; }
#if TARGET_OS_OSX
- (BOOL)handleFindEvent:(NSEvent *)event {
    NSEventModifierFlags flags = event.modifierFlags;
    if (event.type != NSEventTypeKeyDown || self.host.hidden || !self.host.allowsInteraction || !self.webview.window ||
        !(flags & (NSEventModifierFlagCommand | NSEventModifierFlagControl)) ||
        (flags & (NSEventModifierFlagOption | NSEventModifierFlagShift)) ||
        (event.keyCode != 3 && ![event.charactersIgnoringModifiers.lowercaseString isEqualToString:@"f"])) return NO;
    NSResponder *responder = event.window.firstResponder;
    BOOL ownSearch = event.window == self.webview.window && ((self.search.field.currentEditor && self.search.field.currentEditor == responder) || (self.search.collapsedButton && self.search.collapsedButton == responder));
    BOOL ownControl = event.window == self.webview.window && [responder isKindOfClass:NSView.class] && [(NSView *)responder isDescendantOf:self.host];
    BOOL ownPicker = self.picker.popover.shown && event.window == self.picker.view.window;
    if (!ownSearch && !ownControl && !ownPicker) return NO;
    if ([responder isKindOfClass:NSTextView.class] && [(NSTextView *)responder hasMarkedText]) return NO;
    [self.picker close];
    NSString *script = [NSString stringWithFormat:@"window.dispatchEvent(new KeyboardEvent('keydown',{key:'f',code:'KeyF',metaKey:%@,ctrlKey:%@,bubbles:true,cancelable:true}))",
        flags & NSEventModifierFlagCommand ? @"true" : @"false", flags & NSEventModifierFlagControl ? @"true" : @"false"];
    [self.webview evaluateJavaScript:script completionHandler:nil];
    return YES;
}
#endif
- (void)activate:(NSString *)itemID {
    if (!self.context || !self.action || self.host.hidden || !self.host.allowsInteraction) return;
#if !TARGET_OS_OSX
    UIButton *button = self.buttons[itemID];
    if (@available(iOS 17.4, *)) {
        if (button.menu) { [button performPrimaryAction]; return; }
    }
#endif
    for (NSDictionary *item in self.configuration[@"items"]) {
        if (![item[@"id"] isEqualToString:itemID] || ![item[@"picker"] isKindOfClass:NSDictionary.class]) continue;
        if (self.picker) { [self.picker close]; return; }
        NGPicker *picker = [NGPicker new]; self.picker = picker; self.pickerItemID = itemID; self.pickerModel = item[@"picker"];
        __weak NGSurface *weakSelf = self;
        picker.changed = ^(NSString *optionID, BOOL selected) { [weakSelf emitInput:@"pickerChange" item:itemID values:@{@"optionId": optionID, @"selected": @(selected)}]; };
        picker.queryChanged = ^(NSString *query) { [weakSelf emitInput:@"pickerQuery" item:itemID values:@{@"query": query}]; };
        picker.closed = ^{
            NGSurface *surface = weakSelf;
            surface.picker = nil; surface.pickerItemID = nil; surface.pickerModel = nil;
            [surface emitInput:@"pickerOpenChange" item:itemID values:@{@"open": @NO}];
        };
        [picker apply:item[@"picker"]];
        if ([picker showFrom:self.buttons[itemID]]) [self emitInput:@"pickerOpenChange" item:itemID values:@{@"open": @YES}];
        else { picker.closed = nil; self.picker = nil; self.pickerItemID = nil; }
        return;
    }
#if TARGET_OS_OSX
    if (![self.configuration[@"presentation"] isEqual:@"segmented"]) [self.webview.window makeFirstResponder:self.webview];
#else
    if (@available(iOS 17.4, *)) {
        // UIScrollView can keep the main run loop in tracking mode throughout momentum.
        // End the background scroll at its current offset before delivering the filter action.
        if ([self.configuration[@"presentation"] isEqual:@"filterRail"])
            NGStopScrollDeceleration(self.webview.scrollView);
    }
#endif
    NSMutableDictionary *payload = [@{@"surfaceId": self.configuration[@"id"], @"generation": self.configuration[@"generation"] ?: @0, @"itemId": itemID} mutableCopy];
#if TARGET_OS_OSX
    NSEventModifierFlags flags = NSApp.currentEvent.modifierFlags;
    payload[@"modifiers"] = @{@"meta": @((flags & NSEventModifierFlagCommand) != 0), @"control": @((flags & NSEventModifierFlagControl) != 0), @"shift": @((flags & NSEventModifierFlagShift) != 0), @"alt": @((flags & NSEventModifierFlagOption) != 0)};
#endif
    char *json = NGJSON(payload); self.action(self.context, json); free(json);
}
- (void)emitInput:(NSString *)type item:(NSString *)itemID values:(NSDictionary *)values {
    if (!self.context || !self.action) return;
    NSMutableDictionary *payload = [values mutableCopy]; payload[@"type"] = type;
    payload[@"surfaceId"] = self.configuration[@"id"]; payload[@"itemId"] = itemID;
    payload[@"generation"] = self.configuration[@"generation"] ?: @0;
    char *json = NGJSON(payload); self.action(self.context, json); free(json);
}
- (void)hover:(NSString *)itemID entered:(BOOL)entered {
    if (!self.context || !self.action || self.host.hidden || !self.host.allowsInteraction) return;
    char *json = NGJSON(@{@"type": @"hover", @"surfaceId": self.configuration[@"id"], @"generation": self.configuration[@"generation"] ?: @0, @"itemId": itemID, @"entered": @(entered)});
    self.action(self.context, json); free(json);
}
#if !TARGET_OS_OSX
/**
 * Another tab's screen replaces this one over a few commits: its title, segments and filters
 * register one after another. The screen above the tab bar is held as it was and fades into the
 * next one, so none of those in-between frames shows; the tab bar keeps its own selection motion.
 */
/**
 * A tab change as Telegram makes it: the next screen rises from a dip of a few points to its size
 * while the screen left fades over it. The screen left is held as it was, unscaled: the next tab's
 * title, segments and filters register over a few frames, and a held screen that dipped would
 * show the old page twice at two sizes until they do.
 */
/** When a tab change began: the next title to land in a header within a moment rises with it. */
static CFTimeInterval NGTabChangedAt = 0;

/** The rise of a tab change on one layer: a spring from `scale` to full size and a fade from 0.6. */
static void NGRiseLayer(CALayer *layer, CGFloat scale) {
    CASpringAnimation *rise = [CASpringAnimation animationWithKeyPath:@"transform.scale"];
    rise.fromValue = @(scale);
    rise.toValue = @1;
    rise.mass = 1;
    rise.stiffness = 380;
    rise.damping = 2 * sqrt(rise.stiffness * rise.mass);
    rise.duration = MIN(0.45, rise.settlingDuration);
    CABasicAnimation *fade = [CABasicAnimation animationWithKeyPath:@"opacity"];
    fade.fromValue = @0.6;
    fade.toValue = @1;
    fade.duration = 0.22;
    fade.timingFunction = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseOut];
    [layer addAnimation:rise forKey:@"ngTabRise"];
    [layer addAnimation:fade forKey:@"ngTabFade"];
}

static void NGRiseScreen(UIView *tabHost, UIView *tabBar, UIView *screen) {
    (void)tabBar;
    if (!tabHost.window || !screen || !UIView.areAnimationsEnabled || UIAccessibilityIsReduceMotionEnabled()) return;
    // The next tab rises in place on the layer alone: no picture of the old screen is laid over the
    // web view, since taking one stalls WebKit and drops the touch that lands next.
    CGFloat height = MAX(1, CGRectGetHeight(screen.bounds));
    NGRiseLayer(screen.layer, (height - 3) / height);
    // The header is the screen's too: its title rises as well, when the next tab's title lands.
    NGTabChangedAt = CACurrentMediaTime();
}
- (void)tabBar:(UITabBar *)tabBar didSelectItem:(UITabBarItem *)item {
    NSArray *items = self.configuration[@"items"];
    if (item.tag >= 0 && item.tag < (NSInteger)items.count) {
        NSDictionary *model = items[item.tag];
        if (self.tabItems[model[@"id"]] != item || self.host.hidden || !self.host.allowsInteraction) return;
        NSString *selectedID = [self.configuration[@"selectedId"] isKindOfClass:NSString.class] ? self.configuration[@"selectedId"] : nil;
        if (selectedID && ![selectedID isEqualToString:model[@"id"]]) NGRiseScreen(self.host, tabBar, self.webview);
        NSDictionary *animation = NGTabAnimationAsset(model, self.webview);
        if (!self.iconAnimation) self.iconAnimation = [NGTabIconAnimation new];
        // A tab without frames of its own bounces its icon, as Telegram's tabs answer a tap.
        NSArray *frames = animation[@"frames"] ?: NGTabBounceFrames(item.selectedImage ?: item.image);
        CFTimeInterval duration = animation ? [animation[@"duration"] doubleValue] : 0.42;
        [self.iconAnimation start:item frames:frames duration:duration];
        [self activate:model[@"id"]];
    }
}
static const void *NGVeilKey = &NGVeilKey;
/** A web sheet's dim over a native control: a veil of the same tint, in the control's shape. */
static void NGSetVeil(UIView *view, CGFloat alpha, BOOL animated) {
    UIView *veil = objc_getAssociatedObject(view, NGVeilKey);
    if (!veil) {
        if (alpha <= 0) return;
        veil = [UIView new];
        veil.userInteractionEnabled = NO;
        veil.backgroundColor = [UIColor colorWithWhite:0 alpha:0.32];
        veil.alpha = 0;
        veil.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
        objc_setAssociatedObject(view, NGVeilKey, veil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
    if (veil.superview != view) [view addSubview:veil];
    [view bringSubviewToFront:veil];
    veil.frame = view.bounds;
    veil.layer.cornerRadius = MIN(CGRectGetWidth(view.bounds), CGRectGetHeight(view.bounds)) / 2;
    if (!animated) {
        if (veil.layer.animationKeys.count > 0) [veil.layer removeAllAnimations];
        if (veil.alpha != alpha) veil.alpha = alpha;
        return;
    }
    if (veil.alpha == alpha) return;
    [UIView animateWithDuration:UIAccessibilityIsReduceMotionEnabled() ? 0 : 0.18 delay:0
        options:UIViewAnimationOptionBeginFromCurrentState animations:^{ veil.alpha = alpha; } completion:nil];
}
// The keyboard's own curve and duration, so native controls move as one with it.
static void NGAlongKeyboard(NSNotification *note, void (^animations)(void), void (^completion)(void)) {
    NSTimeInterval duration = [note.userInfo[UIKeyboardAnimationDurationUserInfoKey] doubleValue];
    UIViewAnimationOptions curve = [note.userInfo[UIKeyboardAnimationCurveUserInfoKey] unsignedIntegerValue] << 16;
    if (UIAccessibilityIsReduceMotionEnabled() || duration <= 0) {
        [UIView performWithoutAnimation:animations];
        if (completion) completion();
        return;
    }
    [UIView animateWithDuration:duration delay:0 options:curve | UIViewAnimationOptionBeginFromCurrentState animations:animations completion:^(BOOL finished) {
        // An interrupted keyboard transition still owns its geometry. Only the animation
        // that reaches its destination may hand it back to web layout.
        if (finished && completion) completion();
    }];
}
static const CGFloat NGRaisedSearchHeight = 48;
static CGRect NGFocusedDockFrame(CGRect frame) {
    // A resting circle stays a circle: the keyboard grows it into the raised field. Clamping only
    // its height turned a dock-sized circle into a pill that showed the placeholder inside it.
    if (CGRectGetWidth(frame) <= CGRectGetHeight(frame)) return frame;
    CGFloat height = MIN(frame.size.height, NGRaisedSearchHeight);
    frame.origin.y += frame.size.height - height; frame.size.height = height;
    return frame;
}
/**
 * An editing search opens as the iOS search tab does: the circle grows into a field that rises
 * with the keyboard, then shrinks back to its place as the keyboard leaves. Until it is back the
 * web's geometry, which trails the keyboard, does not move it.
 */
- (void)followKeyboard:(NSNotification *)note {
    if (UIDevice.currentDevice.userInterfaceIdiom != UIUserInterfaceIdiomPhone) return;
    // The clip container shares these coordinates; its bounds may be a narrower region.
    UIView *container = self.webview.superview;
    if (!self.search || !container.window || [self.configuration[@"searchInHeader"] boolValue]) return;
    CGRect end = [note.userInfo[UIKeyboardFrameEndUserInfoKey] CGRectValue];
    CGRect keyboard = [container convertRect:end fromCoordinateSpace:container.window.screen.coordinateSpace];
    BOOL raised = ![note.name isEqualToString:UIKeyboardWillHideNotification] && !CGRectIsEmpty(keyboard) &&
        CGRectGetMinY(keyboard) < CGRectGetMaxY(container.bounds);
    CGRect target;
    if (raised && self.search.field.isFirstResponder) {
        if (!self.searchKeyboardDriven) {
            // Focus may already have expanded the web anchor before the keyboard arrives.
            if (!self.search.hasFocus || CGRectIsEmpty(self.searchRestFrame)) self.searchRestFrame = self.host.frame;
            self.searchKeyboardDriven = YES;
        }
        CGRect rest = self.searchRestFrame;
        // The field spans the bar's width: the circle's trailing margin on both sides. It takes
        // the height of the system's floating field above the keyboard (Safari's, 48pt), not the
        // resting circle's, which matches the taller tab bar platter beside it.
        CGFloat margin = MAX(8, CGRectGetMaxX(container.bounds) - CGRectGetMaxX(rest));
        CGFloat height = MIN(CGRectGetHeight(rest), NGRaisedSearchHeight);
        target = CGRectMake(margin, CGRectGetMinY(keyboard) - 8 - height,
            CGRectGetWidth(container.bounds) - margin * 2, height);
    } else if (self.searchKeyboardDriven) {
        target = self.search.field.isFirstResponder ? NGFocusedDockFrame([self hostFrame:self.configuration]) : self.searchRestFrame;
    } else return;
    self.searchKeyboardChanges += 1;
    self.searchKeyboardRaised = raised;
    if (self.searchReleaseAnimator.state == UIViewAnimatingStateActive) [self.searchReleaseAnimator stopAnimation:YES];
    BOOL returning = !raised;
    NGSearch *search = self.search;
    NGAlongKeyboard(note, ^{
        self.host.frame = target;
        [search morphInFrame:self.host.bounds];
    }, ^{
        if (returning && CGRectEqualToRect(self.host.frame, target)) self.searchKeyboardDriven = NO;
        [search layoutInFrame:self.host.bounds];
        // The web may have moved the resting control while the field was open.
        if (returning && !self.searchKeyboardDriven && self.configuration) {
            CGRect web = [self hostFrame:self.configuration];
            if (self.search.field.isFirstResponder) web = NGFocusedDockFrame(web);
            if (!CGRectEqualToRect(web, self.host.frame)) { self.host.frame = web; [search layoutInFrame:self.host.bounds]; }
        }
    });
}
/**
 * No software keyboard rose after focus (a hardware keyboard, or the field lost focus at once):
 * focus gives the frame back to the web and grows the field to its anchor without a snap.
 */
- (void)releaseUnraisedSearch:(CGRect)held changes:(NSUInteger)changes session:(NSUInteger)session {
    if (self.searchFocusSessions != session || self.searchKeyboardChanges != changes || !self.searchKeyboardDriven || self.searchKeyboardRaised) return;
    // Ownership always returns; whether the field grows depends on where it still stands.
    self.searchKeyboardDriven = NO;
    if (!self.configuration || !self.search || !CGRectEqualToRect(self.host.frame, held)) return;
    CGRect target = [self hostFrame:self.configuration];
    if (self.search.field.isFirstResponder) target = NGFocusedDockFrame(target);
    if (CGRectEqualToRect(target, self.host.frame)) return;
    NGSearch *search = self.search;
    if (UIAccessibilityIsReduceMotionEnabled()) {
        self.host.frame = target; [search layoutInFrame:self.host.bounds];
        return;
    }
    if (self.searchReleaseAnimator.state == UIViewAnimatingStateActive) [self.searchReleaseAnimator stopAnimation:YES];
    UIViewPropertyAnimator *animator = [[UIViewPropertyAnimator alloc] initWithDuration:0.32 dampingRatio:1 animations:^{
        self.host.frame = target;
        [search morphInFrame:self.host.bounds];
    }];
    __weak NGSurface *weakSelf = self;
    [animator addCompletion:^(UIViewAnimatingPosition position) { [search layoutInFrame:weakSelf.host.bounds]; }];
    self.searchReleaseAnimator = animator;
    [animator startAnimation];
}
/** Header layout measures the destination once; UIKit owns every intermediate frame. */
- (void)placeHeaderSearch:(CGRect)frame {
    if (CGRectEqualToRect(self.host.frame, frame)) return;
    BOOL running = self.searchHeaderAnimator.state == UIViewAnimatingStateActive;
    if (running && CGSizeEqualToSize(self.host.bounds.size, frame.size)) {
        // Page movement translates the in-flight morph without restarting its clock.
        CGPoint delta = CGPointMake(frame.origin.x - self.host.frame.origin.x, frame.origin.y - self.host.frame.origin.y);
        [UIView performWithoutAnimation:^{
            self.host.transform = CGAffineTransformTranslate(self.host.transform, delta.x, delta.y);
        }];
        return;
    }
    BOOL expanded = CGRectGetWidth(frame) > CGRectGetHeight(frame);
    BOOL wasExpanded = CGRectGetWidth(self.host.bounds) > CGRectGetHeight(self.host.bounds);
    if (running) {
        [self.searchHeaderAnimator stopAnimation:NO];
        [self.searchHeaderAnimator finishAnimationAtPosition:UIViewAnimatingPositionCurrent];
    }
    self.searchHeaderAnimator = nil;
    CGRect current = self.host.frame;
    [UIView performWithoutAnimation:^{ self.host.transform = CGAffineTransformIdentity; self.host.frame = current; }];
    if ((!running && expanded == wasExpanded) || self.host.hidden || !self.host.window || UIAccessibilityIsReduceMotionEnabled()) {
        self.host.frame = frame;
        [self.search layoutInFrame:self.host.bounds];
        return;
    }
    NGSearch *search = self.search;
    UICubicTimingParameters *timing = [[UICubicTimingParameters alloc] initWithControlPoint1:CGPointMake(0.32, 0.72) controlPoint2:CGPointMake(0, 1)];
    UIViewPropertyAnimator *animator = [[UIViewPropertyAnimator alloc] initWithDuration:0.24 timingParameters:timing];
    self.searchHeaderAnimator = animator;
    [animator addAnimations:^{
        self.host.frame = frame;
        [search morphInFrame:self.host.bounds];
    }];
    [animator addCompletion:^(UIViewAnimatingPosition position) {
        if (position == UIViewAnimatingPositionEnd) {
            self.searchHeaderAnimator = nil;
            CGRect settled = self.host.frame;
            [UIView performWithoutAnimation:^{ self.host.transform = CGAffineTransformIdentity; self.host.frame = settled; }];
            [search layoutInFrame:self.host.bounds];
        }
    }];
    [animator startAnimation];
}
/** The phone tab bar fades with the keyboard rather than vanishing on its first frame. */
- (void)fadeTabBarForKeyboard:(NSNotification *)note {
    if (self.keyboardVisible) {
        NGAlongKeyboard(note, ^{ self.host.alpha = 0; }, ^{
            [UIView performWithoutAnimation:^{ [self apply:self.configuration]; }];
            self.host.alpha = 1;
        });
        return;
    }
    [UIView performWithoutAnimation:^{ self.host.alpha = 0; [self apply:self.configuration]; }];
    NGAlongKeyboard(note, ^{ self.host.alpha = 1; }, nil);
}
/**
 * The glass platter UIKit floats the items on, in the bar's own (untransformed) coordinates: the
 * largest visible view inset from the bar's leading edge and shorter than the bar. CGRectNull
 * when the bar has none (an opaque, full-width bar).
 */
- (CGRect)tabPlatterFrame {
    CGRect best = CGRectNull;
    NSMutableArray<UIView *> *queue = [self.tabBar.subviews mutableCopy];
    for (NSUInteger index = 0; index < queue.count && index < 64; index++) {
        UIView *view = queue[index];
        if (view.hidden || view.alpha < 0.01) continue;
        CGRect frame = [self.tabBar convertRect:view.bounds fromView:view];
        BOOL platter = CGRectGetMinX(frame) >= 1 && CGRectGetHeight(frame) >= 30 &&
            CGRectGetHeight(frame) < CGRectGetHeight(self.tabBar.bounds) - 1;
        if (platter && (CGRectIsNull(best) || frame.size.width * frame.size.height > best.size.width * best.size.height)) best = frame;
        if (view.superview == self.tabBar || [view.superview.superview isEqual:self.tabBar]) [queue addObjectsFromArray:view.subviews];
    }
    return best;
}
/** Moves the whole bar towards the leading edge; its width, and so its platter, stays the same. */
- (void)placeTabBarShifted:(CGFloat)shift {
    if (fabs(self.tabLeading.constant + shift) >= 0.5) self.tabLeading.constant = -shift;
    CGFloat trailing = -self.tabSearchRoom - shift;
    if (fabs(self.tabTrailing.constant - trailing) >= 0.5) self.tabTrailing.constant = trailing;
}
// The margin UIKit keeps beside a full platter.
static const CGFloat NGTabPlatterMargin = 21;
- (void)measureTabBar {
    if (self.tabController || NGHasVerticalBar(self.host.traitCollection)) {
        // The strip is a side inset of the page; only the home indicator takes room at the bottom.
        // The tab bar controller consumes the host's own safe area, so the window is asked.
        self.bottomInset = MAX(1, self.host.window.safeAreaInsets.bottom / MAX(self.verticalScale, 0.01));
        return;
    }
    if (!self.tabBar.window || self.tabBar.bounds.size.height <= 0 || self.verticalScale <= 0) return;
    // UIView.frame includes its transform; reserve the unscaled layout height throughout motion.
    CGFloat top = self.tabBar.center.y - self.tabBar.bounds.size.height / 2;
    CGFloat inset = MAX(0, CGRectGetMaxY(self.host.bounds) - top) / self.verticalScale;
    // The search docked beside the bar takes the platter's height and bottom edge.
    CGRect platter = [self tabPlatterFrame];
    CGFloat platterHeight = CGRectIsNull(platter) ? 0 : CGRectGetHeight(platter) / self.verticalScale;
    CGFloat platterBottom = CGRectIsNull(platter) ? 0 : MAX(0, CGRectGetHeight(self.tabBar.bounds) - CGRectGetMaxY(platter)) / self.verticalScale;
    // Beside a docked search the tabs stand at the leading edge, as the system's own bar with a
    // search tab; a plain UITabBar centres a short row in the room that is left.
    CGFloat shift = self.tabSearchRoom > 0 && !CGRectIsNull(platter)
        ? MAX(0, CGRectGetMinX(platter) - self.host.safeAreaInsets.left - NGTabPlatterMargin) : 0;
    [self placeTabBarShifted:shift];
    CGFloat platterLeft = CGRectIsNull(platter) ? 0 : (CGRectGetMinX(platter) - shift) / self.verticalScale;
    CGFloat platterWidth = CGRectIsNull(platter) ? 0 : CGRectGetWidth(platter) / self.verticalScale;
    if (fabs(inset - self.bottomInset) < 0.5 && fabs(platterHeight - self.platterHeight) < 0.5 &&
        fabs(platterBottom - self.platterBottom) < 0.5 && fabs(platterLeft - self.platterLeft) < 0.5 &&
        fabs(platterWidth - self.platterWidth) < 0.5) return;
    self.bottomInset = inset; self.platterHeight = platterHeight; self.platterBottom = platterBottom;
    self.platterLeft = platterLeft; self.platterWidth = platterWidth;
    NSLog(@"[native-glass] tab bar inset %.1f, platter %.1f high, %.1f from the bottom", inset, platterHeight, platterBottom);
    if (self.context && self.action) {
        char *json = NGJSON(@{@"type": @"layout", @"surfaceId": self.configuration[@"id"], @"generation": self.configuration[@"generation"] ?: @0,
            @"bottomInset": @(inset), @"platterHeight": @(platterHeight), @"platterBottom": @(platterBottom),
            @"platterLeft": @(platterLeft), @"platterWidth": @(platterWidth)});
        self.action(self.context, json); free(json);
    }
}
- (void)updateTabBarMinimizedAnimated:(BOOL)animated {
    UITabBar *bar = self.tabBar;
    if (self.tabController || !bar || bar.bounds.size.height <= 0) return;
    CGFloat safeBottom = self.host.safeAreaInsets.bottom;
    CGFloat contentHeight = MAX(1, bar.bounds.size.height - safeBottom);
    // Keep the standard 44pt minimum touch height even on a compact native tab bar.
    CGFloat widthScale = self.tabMinimized ? 0.78 : 1;
    CGFloat heightScale = self.tabMinimized ? MAX(0.78, MIN(1, 44 / contentHeight)) : 1;
    CGFloat offset = (1 - heightScale) * (bar.bounds.size.height / 2 - safeBottom);
    CGAffineTransform target = CGAffineTransformMake(widthScale, 0, 0, heightScale, 0, offset);
    BOOL reduceMotion = UIAccessibilityIsReduceMotionEnabled();
    BOOL running = self.tabAnimator.state == UIViewAnimatingStateActive;
    if (CGAffineTransformEqualToTransform(bar.transform, target) && !(running && reduceMotion)) return;
    if (running) {
        [self.tabAnimator stopAnimation:NO];
        [self.tabAnimator finishAnimationAtPosition:UIViewAnimatingPositionCurrent];
    }
    self.tabAnimator = nil;
    if (!animated || reduceMotion || self.host.hidden || !bar.window) {
        bar.transform = target;
        return;
    }
    UICubicTimingParameters *timing = [[UICubicTimingParameters alloc] initWithControlPoint1:CGPointMake(0.32, 0.72) controlPoint2:CGPointMake(0, 1)];
    self.tabAnimator = [[UIViewPropertyAnimator alloc] initWithDuration:0.28 timingParameters:timing];
    [self.tabAnimator addAnimations:^{ bar.transform = target; }];
    [self.tabAnimator startAnimation];
}
static BOOL NGHasVerticalBar(UITraitCollection *traits) {
    if (@available(iOS 27.1, *)) return traits.verticalBarEdge != UIVerticalBarEdgeUnspecified;
    return NO;
}
// Room above and below a filter rail for a pressed pill and its shadow.
static const CGFloat NGRailOverhang = 32;
/** Scrolled pills dissolve before a foldable's bar instead of ending in a cut. */
static void NGFadeTowardVerticalBar(UIView *view) {
    BOOL leading = NO, fades = NO;
    if (@available(iOS 27.1, *)) {
        UIVerticalBarEdge edge = view.traitCollection.verticalBarEdge;
        fades = edge != UIVerticalBarEdgeUnspecified && CGRectGetWidth(view.bounds) > 48;
        leading = edge == UIVerticalBarEdgeLeading;
    }
    if (!fades) { view.layer.mask = nil; return; }
    // Taller than the rail, so the pills keep their shadows.
    CGRect frame = CGRectInset(view.bounds, 0, -NGRailOverhang);
    CAGradientLayer *mask = [view.layer.mask isKindOfClass:CAGradientLayer.class] ? (CAGradientLayer *)view.layer.mask : [CAGradientLayer layer];
    [CATransaction begin]; [CATransaction setDisableActions:YES];
    mask.frame = frame;
    mask.startPoint = CGPointMake(leading ? 1 : 0, 0.5);
    mask.endPoint = CGPointMake(leading ? 0 : 1, 0.5);
    // The system's own clock backdrop starts a few points inside the rail, so the fade ends first.
    mask.colors = @[(id)UIColor.blackColor.CGColor, (id)UIColor.blackColor.CGColor, (id)UIColor.clearColor.CGColor, (id)UIColor.clearColor.CGColor];
    mask.locations = @[@0, @(1 - 36 / CGRectGetWidth(frame)), @(1 - 10 / CGRectGetWidth(frame)), @1];
    view.layer.mask = mask;
    [CATransaction commit];
}
// A page under a web layer (the phone's menu) lets its controls go with the layer's progress.
// UIKit lays the vertical bar out against the window: a page sliding aside fades it in place.
- (void)fadeHost:(NSDictionary *)configuration {
    BOOL bar = [configuration[@"presentation"] isEqual:@"tabBar"] || self.headerNavigationController;
    BOOL vertical = bar && NGHasVerticalBar(self.host.traitCollection);
    CGFloat alpha = vertical ? 1 - MIN(1, fabs([configuration[@"translation"][@"x"] doubleValue]) / 80) : 1;
    alpha *= 1 - [configuration[@"fade"] doubleValue];
    if (self.host.alpha != alpha) self.host.alpha = alpha;
}
// UIKit gives a foldable's strip to a tab bar controller as it lays it out, and lays out an
// unseen one (a page's bar faded out under the next page) at the bottom, where it stays when
// it shows again. Only a shown bar holds a controller; it is made as the bar shows.
- (BOOL)showsVerticalTabs {
    return NGHasVerticalBar(self.host.traitCollection) && !self.host.hidden && self.host.alpha > 0.01;
}
// The phone tab bar host spans the webview and follows only the accumulated CSS translation.
- (void)placeTabHost:(NSDictionary *)configuration {
    CGFloat scale = self.verticalScale > 0 ? self.verticalScale : 1;
    CGRect frame = [self.webview.superview convertRect:self.webview.bounds fromView:self.webview];
    CGFloat x = [configuration[@"translation"][@"x"] doubleValue] * scale;
    if (!NGHasVerticalBar(self.host.traitCollection)) {
        frame.origin.x += x;
        frame.origin.y += [configuration[@"translation"][@"y"] doubleValue] * scale;
    }
    if (!CGRectEqualToRect(self.host.frame, frame)) self.host.frame = frame;
}
- (UIViewController *)parentController {
    UIResponder *responder = self.host;
    while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
    return (UIViewController *)responder;
}
// Every tab bar surface of the process.
static NSHashTable<NGSurface *> *NGTabSurfaces(void) {
    static NSHashTable<NGSurface *> *surfaces;
    if (!surfaces) surfaces = [NSHashTable weakObjectsHashTable];
    return surfaces;
}
// The strip belongs to the newest bar controller (tab bar or header); once one leaves, UIKit
// lays the other tab bars out at the bottom, so a shown one is made again. Only the address
// of the leaving surface is kept: this can run from dealloc.
static void NGRehostVerticalTabs(NGSurface *leaving) {
    const void *released = (__bridge const void *)leaving;
    dispatch_async(dispatch_get_main_queue(), ^{
        for (NGSurface *surface in NGTabSurfaces().allObjects) {
            if ((__bridge const void *)surface == released || !surface.tabController || ![surface showsVerticalTabs]) continue;
            [surface releaseTabHosting];
            [UIView performWithoutAnimation:^{ [surface apply:surface.configuration]; }];
        }
    });
}
// A controller that leaves also leaves the parent's children: a removed bar kept as a child
// would still compete for the strip.
- (void)releaseTabHosting {
    [self.tabAnimator stopAnimation:YES]; self.tabAnimator = nil;
    [self.tabBar removeFromSuperview];
    self.tabBar = nil; self.tabTrailing = nil; self.tabLeading = nil;
    self.host.tabBar = nil;
    self.host.barView = nil;
    UITabBarController *controller = self.tabController;
    if (!controller) return;
    self.tabController = nil;
    [controller willMoveToParentViewController:nil];
    [controller.view removeFromSuperview];
    [controller removeFromParentViewController];
    NGRehostVerticalTabs(self);
}
// A foldable keeps its bars in one vertical strip, where UIKit places only a controller's tab bar.
- (void)prepareTabHosting {
    [NGTabSurfaces() addObject:self];
    BOOL vertical = [self showsVerticalTabs];
    if (vertical == (self.tabController != nil) && (vertical || self.tabBar || !self.tabItems.count)) return;
    [self releaseTabHosting];
    UIViewController *parent = vertical ? [self parentController] : nil;
    if (!parent) return;
    UITabBarController *controller = [UITabBarController new];
    controller.delegate = self;
    controller.view.backgroundColor = UIColor.clearColor;
    controller.view.frame = self.host.bounds;
    controller.view.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [parent addChildViewController:controller];
    [self.host addSubview:controller.view];
    [controller didMoveToParentViewController:parent];
    self.tabController = controller;
    self.tabBar = controller.tabBar;
    self.host.tabBar = controller.tabBar;
    self.host.barView = controller.view;
    __weak NGSurface *weakSelf = self;
    self.host.onLayout = ^{ [weakSelf measureTabBar]; };
}
- (BOOL)tabBarController:(UITabBarController *)controller shouldSelectViewController:(UIViewController *)page {
    (void)controller;
    // Selecting at once keeps UIKit's glass motion whole; a refusal would roll it back and play it twice.
    [self tabBar:self.tabBar didSelectItem:page.tabBarItem];
    return YES;
}
- (void)applyControllerTabs:(NSArray<UITabBarItem *> *)tabs selected:(UITabBarItem *)selected {
    NSArray *current = [self.tabController.viewControllers valueForKey:@"tabBarItem"];
    if (![current isEqualToArray:tabs]) {
        NSMutableArray *pages = [NSMutableArray arrayWithCapacity:tabs.count];
        for (UITabBarItem *tab in tabs) {
            UIViewController *page = [UIViewController new];
            page.view.backgroundColor = UIColor.clearColor;
            page.tabBarItem = tab;
            [pages addObject:page];
        }
        self.tabController.viewControllers = pages;
    }
    NSUInteger index = selected ? [tabs indexOfObject:selected] : NSNotFound;
    if (index != NSNotFound && self.tabController.selectedIndex != index) self.tabController.selectedIndex = index;
}
- (void)applyTabBar:(NSDictionary *)configuration scale:(CGFloat)scale {
    self.verticalScale = scale;
    [self placeTabHost:configuration];
    [self prepareTabHosting];
    BOOL existing = self.tabBar != nil;
    if (!self.tabBar) {
        self.tabBar = [[UITabBar alloc] initWithFrame:CGRectZero];
        self.tabBar.delegate = self;
        self.tabBar.translatesAutoresizingMaskIntoConstraints = NO;
        self.host.tabBar = self.tabBar;
        [self.host addSubview:self.tabBar];
        self.tabTrailing = [self.tabBar.trailingAnchor constraintEqualToAnchor:self.host.trailingAnchor];
        self.tabLeading = [self.tabBar.leadingAnchor constraintEqualToAnchor:self.host.leadingAnchor];
        [NSLayoutConstraint activateConstraints:@[
            self.tabLeading,
            self.tabTrailing,
            [self.tabBar.bottomAnchor constraintEqualToAnchor:self.host.bottomAnchor],
        ]];
        __weak NGSurface *weakSelf = self;
        self.host.onLayout = ^{ [weakSelf measureTabBar]; [weakSelf updateTabBarMinimizedAnimated:NO]; };
    }
    NSNumber *selectedTint = configuration[@"selectedTint"];
    // A selection without its own tint takes the app accent, never the system blue.
    UIColor *tint = [selectedTint isKindOfClass:NSNumber.class] ? NGColorRGB(selectedTint.unsignedIntegerValue) : NGBrandColor();
    if (![self.tabBar.tintColor isEqual:tint]) {
        self.tabBar.tintColor = tint;
        self.tabController.view.tintColor = tint;
    }
    // A search docked beside the bar (the iOS 26 search tab) keeps the trailing
    // edge free; the web reports that room in CSS pixels.
    CGFloat trailing = [configuration[@"trailingInset"] isKindOfClass:NSNumber.class] ? [configuration[@"trailingInset"] doubleValue] * scale : 0;
    self.tabSearchRoom = trailing;
    [self placeTabBarShifted:trailing > 0 ? -self.tabLeading.constant : 0];
    NSMutableArray<UITabBarItem *> *tabs = [NSMutableArray new];
    NSMutableSet *remaining = [NSMutableSet setWithArray:self.tabItems.allKeys];
    NSString *selectedID = [configuration[@"selectedId"] isKindOfClass:NSString.class] ? configuration[@"selectedId"] : nil;
    UITabBarItem *selected = nil;
    for (NSDictionary *item in configuration[@"items"]) {
        NGTabAnimationAsset(item, self.webview);
        NSString *itemID = item[@"id"]; [remaining removeObject:itemID];
        UITabBarItem *tab = self.tabItems[itemID];
        if (!tab) { tab = [UITabBarItem new]; self.tabItems[itemID] = tab; }
        BOOL compact = [configuration[@"compact"] boolValue];
        NSDictionary *model = @{@"title": item[@"title"], @"symbol": item[@"symbol"], @"disabled": item[@"disabled"] ?: @NO, @"badge": item[@"badge"] ?: @0, @"image": item[@"image"] ?: @"", @"imageTemplate": item[@"imageTemplate"] ?: @YES, @"compact": @(compact)};
        if (![self.tabModels[itemID] isEqualToDictionary:model]) {
            tab.title = compact ? nil : item[@"title"];
            tab.accessibilityLabel = item[@"title"];
            tab.image = NGControlImage(item, 24) ?: [UIImage systemImageNamed:item[@"symbol"]];
            tab.enabled = ![item[@"disabled"] boolValue];
            NSUInteger badge = [item[@"badge"] unsignedIntegerValue];
            tab.badgeValue = badge ? [NSString stringWithFormat:@"%lu", (unsigned long)badge] : nil;
            self.tabModels[itemID] = model;
        }
        // A count on a destination is the accent, as on the web dock and the macOS toolbar; red
        // is kept for attention.
        if (![tab.badgeColor isEqual:tint]) tab.badgeColor = tint;
        tab.tag = tabs.count; [tabs addObject:tab];
        if ([itemID isEqualToString:selectedID]) selected = tab;
    }
    for (NSString *itemID in remaining) { [self.tabItems removeObjectForKey:itemID]; [self.tabModels removeObjectForKey:itemID]; }
    if (self.tabController) [self applyControllerTabs:tabs selected:selected];
    else if (![self.tabBar.items isEqualToArray:tabs]) self.tabBar.items = tabs;
    if ((self.iconAnimation.item && self.iconAnimation.item != selected) || self.host.hidden || UIAccessibilityIsReduceMotionEnabled()) [self.iconAnimation stop];
    if (!self.tabController && self.tabBar.selectedItem != selected) self.tabBar.selectedItem = selected;
    [self.host.superview layoutIfNeeded]; [self.host layoutIfNeeded];
    [self measureTabBar];
    [self.host layoutIfNeeded];
    self.tabMinimized = [configuration[@"minimized"] boolValue];
    [self updateTabBarMinimizedAnimated:existing];
}

#endif
- (void)applyButtons:(NSDictionary *)configuration sx:(CGFloat)sx sy:(CGFloat)sy
    headerMaterials:(NSDictionary<NSString *, NSValue *> *)headerMaterials animateMaterials:(BOOL)animateMaterials {
    NSMutableSet *remaining = [NSMutableSet setWithArray:self.buttons.allKeys];
    NSMutableDictionary<NSString *, NSNumber *> *groupCounts = [NSMutableDictionary new];
    // Header search is a text field with its own lifecycle, but its resting frame
    // participates in the same glass group as the neighboring buttons.
    NSDictionary *headerSearch = configuration[@"headerSearch"];
    NSString *searchGroup = [headerSearch[@"glassGroup"] isKindOfClass:NSString.class] ? headerSearch[@"glassGroup"] : nil;
#if TARGET_OS_OSX
    (void)animateMaterials;
#else
    BOOL integratedHeader = [configuration[@"integratedHeader"] boolValue];
#endif
    if (searchGroup.length) groupCounts[searchGroup] = @1;
    for (NSDictionary *item in configuration[@"items"]) {
        NSString *group = [item[@"glassGroup"] isKindOfClass:NSString.class] ? item[@"glassGroup"] : nil;
        if (group.length) groupCounts[group] = @([groupCounts[group] unsignedIntegerValue] + 1);
    }
    for (NSDictionary *item in configuration[@"items"]) {
        NSString *itemID = item[@"id"]; [remaining removeObject:itemID];
        NGButton *button = self.buttons[itemID];
#if !TARGET_OS_OSX
        BOOL fresh = button == nil;
#endif
        if (!button) {
            NGTarget *target = [NGTarget new]; target.surface = self; target.itemID = itemID;
            self.targets[itemID] = target;
#if TARGET_OS_OSX
            NGGlassButton *glassButton = [[NGGlassButton alloc] initWithFrame:NSZeroRect];
            glassButton.target = target; glassButton.action = @selector(activate:);
            glassButton.hoverTarget = target; button = glassButton;
#else
            button = [configuration[@"presentation"] isEqual:@"filterRail"] ? [NGFilterButton buttonWithType:UIButtonTypeSystem] : [UIButton buttonWithType:UIButtonTypeSystem];
            button.pointerInteractionEnabled = YES;
            [button addTarget:target action:@selector(activate:) forControlEvents:UIControlEventTouchUpInside];
            UIHoverGestureRecognizer *hover = [[UIHoverGestureRecognizer alloc] initWithTarget:target action:@selector(hover:)];
            hover.name = @"native-glass-hover"; hover.cancelsTouchesInView = NO; [button addGestureRecognizer:hover];
#endif
            self.buttons[itemID] = button;
#if !TARGET_OS_OSX
            if (!integratedHeader)
#endif
                [self.host addSubview:button];
        }
        CGRect rect = NGScaleRect(NGRect(item[@"frame"]), sx, sy);
        BOOL compact = [configuration[@"compact"] boolValue];
        BOOL hideTitle = [item[@"hideTitle"] boolValue];
        NSString *glassGroup = item[@"glassGroup"] ?: @"";
        BOOL grouped = [groupCounts[glassGroup] unsignedIntegerValue] > 1 || headerMaterials[glassGroup] != nil;
#if !TARGET_OS_OSX
        if (integratedHeader) grouped = YES;
        // UIKit rounds text fitting widths to whole points. A fractional DOM
        // width just below that boundary otherwise truncates a fully fitting label.
        if (!compact) rect.size.width = ceil(rect.size.width);
#endif
        BOOL showTitle = !compact && !hideTitle;
        BOOL leading = showTitle && [@"leading" isEqual:item[@"titleAlignment"]];
        BOOL selected = [item[@"selected"] isKindOfClass:NSNumber.class] && [item[@"selected"] boolValue];
        NSString *title = item[@"title"];
        NSUInteger badge = !compact || hideTitle ? [item[@"badge"] unsignedIntegerValue] : 0;
        NSString *visibleTitle = showTitle ? title : @"";
        BOOL showCaption = showTitle || badge;
        NSString *accessibleTitle = badge ? [NSString stringWithFormat:@"%@, %lu", title, (unsigned long)badge] : title;
        CGFloat fontSize = [item[@"fontSize"] isKindOfClass:NSNumber.class] ? [item[@"fontSize"] doubleValue] : 14;
        CGFloat iconSize = [item[@"iconSize"] isKindOfClass:NSNumber.class] ? [item[@"iconSize"] doubleValue] : compact ? MIN(20, MAX(12, rect.size.height / 2)) : 16;
        // Geometry, visibility and handoff updates resend an unchanged item: keep its configured
        // system control instead of rebuilding its title, image and glass on every set.
        NSMutableDictionary *appearance = [item mutableCopy];
        [appearance removeObjectsForKeys:@[@"frame", @"picker"]];
        appearance[@"compact"] = @(compact); appearance[@"header"] = @([configuration[@"presentation"] isEqual:@"header"]); appearance[@"dark"] = @([configuration[@"dark"] boolValue]); appearance[@"grouped"] = @(grouped);
        appearance[@"iconSize"] = @(iconSize); appearance[@"large"] = @(rect.size.height >= 36); appearance[@"appTint"] = @(NGTintRGB);
        BOOL filterRail = [configuration[@"presentation"] isEqual:@"filterRail"];
#if TARGET_OS_OSX
        id tint = filterRail || [configuration[@"presentation"] isEqual:@"buttons"] ? configuration[@"selectedTint"] : nil;
        BOOL usesFilterTint = [tint isKindOfClass:NSNumber.class];
        // A filter control stays momentary and shows its selection with the brand tint, as on iOS:
        // an AppKit push-on button would fill with the system accent instead (blue shortcut chip).
        BOOL filterControl = filterRail || usesFilterTint;
        BOOL filterLauncher = filterControl && ([item[@"disclosure"] boolValue] || [item[@"picker"] isKindOfClass:NSDictionary.class]);
        BOOL toggle = !filterControl && [item[@"selected"] isKindOfClass:NSNumber.class];
        BOOL enabled = ![item[@"disabled"] boolValue];
        if (filterRail || usesFilterTint) appearance[@"selectedTint"] = tint ?: NSNull.null;
        appearance[@"filterLauncher"] = @(filterLauncher);
#else
        // A filter outside the rail keeps the rail's tint, badge and momentary selection.
        BOOL filterControl = filterRail || ([configuration[@"presentation"] isEqual:@"buttons"] && [configuration[@"selectedTint"] isKindOfClass:NSNumber.class]);
        if (filterControl) appearance[@"selectedTint"] = configuration[@"selectedTint"] ?: NSNull.null;
#endif
        NSDictionary *previousAppearance = self.buttonModels[itemID];
        BOOL configured = [previousAppearance isEqualToDictionary:appearance];
        self.buttonModels[itemID] = appearance;
        if (!configured) {
#if TARGET_OS_OSX
        NSColor *accent = nil;
        if ((usesFilterTint || filterRail) && (selected || badge)) {
            // A rail without its own tint takes the app accent.
            NSUInteger rgb = usesFilterTint ? [tint unsignedIntegerValue] : NGTintRGB;
            accent = [NSColor colorWithSRGBRed:((rgb >> 16) & 0xff) / 255.0 green:((rgb >> 8) & 0xff) / 255.0 blue:(rgb & 0xff) / 255.0 alpha:1];
            // The brand purple is too dark for text on dark glass: lift it towards white there.
            if ([configuration[@"dark"] boolValue]) accent = [accent blendedColorWithFraction:0.45 ofColor:NSColor.whiteColor] ?: accent;
        }
        if (@available(macOS 26.0, *)) {
            BOOL prominent = [item[@"prominent"] boolValue];
            button.bordered = !grouped;
            button.bezelStyle = NSBezelStyleGlass;
            button.borderShape = showCaption ? NSControlBorderShapeCapsule : NSControlBorderShapeCircle;
            button.bezelColor = !enabled ? nil : accent ? [accent colorWithAlphaComponent:0.12] : prominent ? NGBrandColor() : nil;
            button.tintProminence = accent && enabled ? NSTintProminenceSecondary : prominent ? NSTintProminencePrimary : NSTintProminenceNone;
            button.contentTintColor = !enabled ? nil : accent ?: (grouped && !selected && !prominent ? NSColor.controlTextColor : nil);
            [button setButtonType:toggle ? NSButtonTypePushOnPushOff : NSButtonTypeMomentaryPushIn];
            button.controlSize = rect.size.height >= 36 ? NSControlSizeLarge : NSControlSizeRegular;
            NSImage *image = NGCaptionImage(NGControlImage(item, iconSize), [accent colorWithAlphaComponent:enabled ? 1 : 0.35], showCaption && visibleTitle.length ? 4 : 0);
            if (!image && [item[@"symbol"] length]) {
                NSImageSymbolConfiguration *symbol = [NSImageSymbolConfiguration configurationWithPointSize:iconSize weight:NSFontWeightRegular];
                if (accent) symbol = [symbol configurationByApplyingConfiguration:[NSImageSymbolConfiguration configurationWithPaletteColors:@[accent]]];
                image = [[NSImage imageWithSystemSymbolName:item[@"symbol"] accessibilityDescription:title] imageWithSymbolConfiguration:symbol];
            }
            button.image = image;
        }
        button.title = visibleTitle;
        button.imagePosition = showCaption ? NSImageLeft : NSImageOnly;
        button.imageHugsTitle = YES;
        button.alignment = leading ? NSTextAlignmentLeft : NSTextAlignmentCenter;
        button.imageScaling = NSImageScaleProportionallyDown;
        button.font = [NSFont systemFontOfSize:fontSize weight:NGWeight(item[@"fontWeight"])];
        button.cell.lineBreakMode = badge || [item[@"disclosure"] boolValue] ? NSLineBreakByTruncatingMiddle : NSLineBreakByTruncatingTail;
        if (@available(macOS 26.0, *)) {
            if (showCaption) {
                button.attributedTitle = NGButtonTitle(visibleTitle, button.font, enabled, showTitle && [item[@"disclosure"] boolValue], badge, [configuration[@"dark"] boolValue], leading, accent);
                // Calibrated on the actual AppKit glass hosting renderer: plain 14pt
                // capitals need one baseline point beside an image; 16/18pt and attachments already align.
                if (button.image && fontSize == 14 && !badge && ![item[@"disclosure"] boolValue]) {
                    NSMutableAttributedString *aligned = [button.attributedTitle mutableCopy];
                    [aligned addAttribute:NSBaselineOffsetAttributeName value:@1 range:NSMakeRange(0, aligned.length)];
                    button.attributedTitle = aligned;
                }
            }
        }
        button.toolTip = [item[@"tooltip"] isKindOfClass:NSString.class] ? item[@"tooltip"] : title;
        button.accessibilityLabel = accessibleTitle;
        if (filterControl || [previousAppearance[@"filterLauncher"] boolValue]) button.accessibilitySelected = filterControl && selected;
        button.enabled = enabled;
#else
        if (@available(iOS 26.0, *)) {
            BOOL prominent = !filterControl && [item[@"prominent"] boolValue];
            NSNumber *tint = filterControl ? configuration[@"selectedTint"] : nil;
            // A rail without its own tint takes the app accent.
            UIColor *accent = [tint isKindOfClass:NSNumber.class] ? NGColorRGB(tint.unsignedIntegerValue) : filterRail ? NGBrandColor() : nil;
            id weight = filterControl && !filterRail ? nil : item[@"fontWeight"];
            BOOL activeFilter = accent && (selected || badge) && ![item[@"disabled"] boolValue];
            UIButtonConfiguration *style = grouped ? [UIButtonConfiguration plainButtonConfiguration] :
                ((prominent || activeFilter) ? [UIButtonConfiguration prominentGlassButtonConfiguration] :
                    [UIButtonConfiguration glassButtonConfiguration]);
            UIImageSymbolConfiguration *symbolConfiguration = [UIImageSymbolConfiguration configurationWithPointSize:iconSize weight:UIImageSymbolWeightRegular scale:compact ? UIImageSymbolScaleMedium : UIImageSymbolScaleSmall];
            style.image = NGControlImage(item, iconSize) ?: ([item[@"symbol"] length] ? [UIImage systemImageNamed:item[@"symbol"] withConfiguration:symbolConfiguration] : nil);
            style.preferredSymbolConfigurationForImage = symbolConfiguration;
            style.buttonSize = rect.size.height < 36 ? UIButtonConfigurationSizeSmall : UIButtonConfigurationSizeMedium;
            button.contentHorizontalAlignment = leading ? UIControlContentHorizontalAlignmentLeading : UIControlContentHorizontalAlignmentCenter;
            style.titleAlignment = leading ? UIButtonConfigurationTitleAlignmentLeading : UIButtonConfigurationTitleAlignmentCenter;
            style.title = showTitle ? title : nil;
            if (grouped) {
                style.baseForegroundColor = UIColor.labelColor;
                style.background = UIBackgroundConfiguration.clearConfiguration;
            }
            UIColor *foreground = activeFilter ? UIColor.whiteColor : nil;
            // Prominent actions carry the product accent instead of the system blue.
            if (prominent) style.baseBackgroundColor = NGBrandColor();
            if (activeFilter) {
                style.baseBackgroundColor = accent;
                style.baseForegroundColor = foreground;
            }
            if (showCaption) {
                UIFont *font = [UIFont systemFontOfSize:fontSize weight:NGWeight(weight)];
                NSMutableAttributedString *label = [NGButtonTitle(visibleTitle, font, prominent || ![item[@"disabled"] boolValue], showTitle && [item[@"disclosure"] boolValue], badge, [configuration[@"dark"] boolValue], leading, foreground, activeFilter ? accent : nil) mutableCopy];
                if (prominent) {
                    // Let the system choose contrasting foreground colors for tinted glass states.
                    [label removeAttribute:NSForegroundColorAttributeName range:NSMakeRange(0, label.length)];
                }
                style.attributedTitle = label;
            }
            style.indicator = UIButtonConfigurationIndicatorNone;
            style.titleLineBreakMode = badge || [item[@"disclosure"] boolValue] ? NSLineBreakByTruncatingMiddle : NSLineBreakByTruncatingTail;
            style.imagePadding = 8;
            CGFloat horizontalInset = showTitle ? 12 : badge ? 10 : 0;
            style.contentInsets = NSDirectionalEdgeInsetsMake(0, horizontalInset, 0, horizontalInset);
            style.titleTextAttributesTransformer = ^NSDictionary<NSAttributedStringKey, id> *(NSDictionary<NSAttributedStringKey, id> *incoming) {
                NSMutableDictionary *attributes = [incoming mutableCopy];
                UIColor *foreground = incoming[NSForegroundColorAttributeName];
                NSTextAttachment *original = incoming[NSAttachmentAttributeName];
                if (prominent && foreground && original.image) {
                    NSTextAttachment *attachment = [NSTextAttachment new];
                    attachment.bounds = original.bounds;
                    attachment.image = [original.image imageWithTintColor:foreground renderingMode:UIImageRenderingModeAlwaysOriginal];
                    attributes[NSAttachmentAttributeName] = attachment;
                }
                attributes[NSFontAttributeName] = [UIFont systemFontOfSize:fontSize weight:NGWeight(weight)]; return attributes;
            };
            button.configuration = style;
        }
        // Filter launchers use the applied filter model and remain momentary.
        button.selected = selected && !filterControl;
        if (filterControl) {
            if (selected) button.accessibilityTraits |= UIAccessibilityTraitSelected;
            else button.accessibilityTraits &= ~UIAccessibilityTraitSelected;
        }
        button.enabled = ![item[@"disabled"] boolValue];
        button.accessibilityLabel = accessibleTitle;
#endif
        }
#if TARGET_OS_OSX
        // AppKit toggles a push-on button itself; the model stays the source of its state.
        NSControlStateValue state = toggle && selected ? NSControlStateValueOn : NSControlStateValueOff;
        if (button.state != state) button.state = state;
#endif
#if !TARGET_OS_OSX
        BOOL animateControl = animateMaterials && headerMaterials[glassGroup] != nil;
        CGRect entrance = CGRectNull;
        if (animateControl && fresh)
            entrance = NGHeaderMaterialEntrance(self.actionGroups[glassGroup], self.host, headerMaterials[glassGroup].CGRectValue);
        if (!integratedHeader || fresh) NGPlaceHeaderControl(button, rect, entrance, animateControl, fresh);
        NSDictionary *picker = [item[@"picker"] isKindOfClass:NSDictionary.class] ? item[@"picker"] : nil;
        NSDictionary *previousMenuModel = objc_getAssociatedObject(button, &NGButtonMenuModelKey);
        if (![previousMenuModel isEqual:picker] && (previousMenuModel || picker)) {
            __weak NGSurface *weakSelf = self;
            __weak UIButton *weakButton = button;
            unsigned long long generation = [configuration[@"generation"] unsignedLongLongValue];
            UIMenu *menu = nil;
            if (@available(iOS 17.4, *)) menu = NGButtonMenu(picker, ^(NSString *optionID) {
                NGSurface *surface = weakSelf;
                UIButton *currentButton = weakButton;
                if (!surface || surface.host.hidden || !surface.host.allowsInteraction ||
                    !currentButton.enabled || surface.buttons[itemID] != currentButton ||
                    [surface.configuration[@"generation"] unsignedLongLongValue] != generation ||
                    ![objc_getAssociatedObject(currentButton, &NGButtonMenuModelKey) isEqual:picker]) return;
                for (NSDictionary *option in picker[@"items"])
                    if ([option[@"id"] isEqual:optionID] && [option[@"disabled"] boolValue]) return;
                [surface emitInput:@"pickerChange" item:itemID values:@{@"optionId": optionID, @"selected": @YES}];
            });
            button.menu = menu;
            button.showsMenuAsPrimaryAction = button.menu != nil;
            if (@available(iOS 16.0, *)) button.preferredMenuElementOrder = UIContextMenuConfigurationElementOrderFixed;
            NGTarget *target = self.targets[itemID];
            [button removeTarget:target action:@selector(activate:) forControlEvents:UIControlEventTouchUpInside];
            if (!button.menu) [button addTarget:target action:@selector(activate:) forControlEvents:UIControlEventTouchUpInside];
            objc_setAssociatedObject(button, &NGButtonMenuModelKey, picker, OBJC_ASSOCIATION_COPY_NONATOMIC);
        }
#else
        button.frame = rect;
#endif
        NGUpdateIndicators(button, item[@"indicators"]);
        if ([self.pickerItemID isEqualToString:itemID]) {
            if ([item[@"picker"] isKindOfClass:NSDictionary.class] && ![item[@"disabled"] boolValue]) {
                if (![self.pickerModel isEqual:item[@"picker"]]) { self.pickerModel = item[@"picker"]; [self.picker apply:item[@"picker"]]; }
            } else [self.picker close];
        }
    }
    for (NSString *itemID in remaining) {
        if ([self.pickerItemID isEqualToString:itemID]) [self.picker close];
        NGButton *button = self.buttons[itemID];
#if !TARGET_OS_OSX
        NSString *glassGroup = NGString(self.buttonModels[itemID][@"glassGroup"]);
        if (animateMaterials && [glassGroup hasPrefix:@"trailing/"] &&
            [self.buttonModels[itemID][@"grouped"] boolValue] && !button.hidden) {
            NGRetireHeaderControl(button, headerMaterials[glassGroup]);
        } else
#endif
        [button removeFromSuperview];
#if !TARGET_OS_OSX
        [self.headerItems removeObjectForKey:itemID];
#endif
        [self.buttons removeObjectForKey:itemID]; [self.targets removeObjectForKey:itemID];
        [self.buttonModels removeObjectForKey:itemID];
    }
    NSMutableSet *remainingGroups = [NSMutableSet setWithArray:self.actionGroups.allKeys];
#if !TARGET_OS_OSX
    if ([configuration[@"integratedHeader"] boolValue]) [groupCounts removeAllObjects];
#endif
    for (NSString *group in groupCounts) {
        if (groupCounts[group].unsignedIntegerValue < 2 && !headerMaterials[group]) continue;
        CGRect frame = [group isEqual:searchGroup] ? NGScaleRect(NGRect(headerSearch[@"frame"]), sx, sy) : CGRectNull;
        for (NSDictionary *item in configuration[@"items"]) {
            if ([item[@"glassGroup"] isEqual:group]) frame = CGRectUnion(frame, self.buttons[item[@"id"]].frame);
        }
        if (CGRectIsNull(frame) || CGRectIsEmpty(frame)) continue;
        [remainingGroups removeObject:group];
        NGView *view = self.actionGroups[group];
#if !TARGET_OS_OSX
        BOOL animated = animateMaterials && headerMaterials[group] != nil;
#endif
        if (!view) {
#if TARGET_OS_OSX
            if (@available(macOS 26.0, *)) view = [NSGlassEffectView new];
#else
            if (@available(iOS 26.0, *)) {
                view = [[UIVisualEffectView alloc] initWithEffect:nil];
                view.cornerConfiguration = UICornerConfiguration.capsuleConfiguration;
                view.userInteractionEnabled = NO;
                view.frame = animated ? NGHeaderCircleFrame(frame) : frame;
            }
#endif
            if (!view) continue;
            self.actionGroups[group] = view;
#if TARGET_OS_OSX
            [self.host addSubview:view positioned:NSWindowBelow relativeTo:nil];
#else
            [self.host insertSubview:view atIndex:0];
#endif
        }
#if TARGET_OS_OSX
        view.frame = frame;
        if (@available(macOS 26.0, *)) ((NSGlassEffectView *)view).cornerRadius = frame.size.height / 2;
#else
        view.hidden = self.semanticSearchHidingChrome && CGRectIntersectsRect(frame, self.semanticSearchExpandedFrame);
        UIVisualEffectView *glass = (UIVisualEffectView *)view;
        if (@available(iOS 26.0, *)) {
            UIGlassEffect *effect = (UIGlassEffect *)glass.effect;
            if (!effect) {
                effect = [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];
                effect.interactive = YES;
            }
            if (!animated || view.hidden) [view.layer removeAllAnimations];
            if (!CGRectEqualToRect(glass.frame, frame) || !glass.effect) {
                void (^place)(void) = ^{
                    glass.frame = frame;
                    if (!glass.effect) glass.effect = effect;
                };
                if (animated && !view.hidden)
                    [UIView animateWithDuration:NGHeaderMaterialDuration delay:0 options:NGHeaderAnimationOptions animations:place completion:nil];
                else place();
            }
        }
#endif
    }
    for (NSString *group in remainingGroups) {
        NGView *view = self.actionGroups[group];
#if !TARGET_OS_OSX
        UIVisualEffectView *glass = (UIVisualEffectView *)view;
        if (animateMaterials && [group hasPrefix:@"trailing/"] && !glass.hidden) {
            if (!glass.effect) continue;
            __weak NGSurface *weakSelf = self;
            [UIView animateWithDuration:NGHeaderMaterialDuration delay:0 options:NGHeaderAnimationOptions animations:^{
                glass.effect = nil;
            } completion:^(BOOL finished) {
                NGSurface *surface = weakSelf;
                if (finished && !glass.effect && surface.actionGroups[group] == glass) {
                    [glass removeFromSuperview];
                    [surface.actionGroups removeObjectForKey:group];
                }
            }];
            continue;
        }
#endif
        [view removeFromSuperview]; [self.actionGroups removeObjectForKey:group];
    }
}
- (void)applySearch:(NSDictionary *)configuration {
    NSDictionary *item = [configuration[@"items"] firstObject];
    if (!item) return;
    NSString *itemID = item[@"id"];
    if (!self.search) {
        self.search = [[NGSearch alloc] initWithGlass:YES]; [self.host addSubview:self.search.view];
    }
    __weak NGSurface *weakSelf = self;
    self.search.changed = ^(NSString *value) { [weakSelf emitInput:@"searchChange" item:itemID values:@{@"value": value, @"revision": @(weakSelf.search.nativeEditRevision)}]; };
#if !TARGET_OS_OSX
    BOOL semantic = [configuration[@"semanticHeader"] boolValue];
    self.search.sharedRestMaterial = semantic && self.semanticSearchGroup != nil;
    BOOL persistent = semantic || [configuration[@"searchInHeader"] boolValue];
    if (self.search.persistentGlass != persistent) {
        self.search.persistentGlass = persistent;
        UIButtonConfiguration *style = persistent ? [UIButtonConfiguration plainButtonConfiguration] : [UIButtonConfiguration glassButtonConfiguration];
        style.image = self.search.collapsedButton.configuration.image;
        if (persistent) style.baseForegroundColor = UIColor.labelColor;
        style.cornerStyle = UIButtonConfigurationCornerStyleCapsule;
        style.contentInsets = NSDirectionalEdgeInsetsZero;
        self.search.collapsedButton.configuration = style;
    }
#endif
#if !TARGET_OS_OSX
    if (!semantic)
#endif
    self.search.focused = ^(BOOL focused) {
#if !TARGET_OS_OSX
        // Capture the resting geometry before notifying React, which expands the anchor.
        BOOL dock = ![weakSelf.configuration[@"searchInHeader"] boolValue];
        BOOL phoneDock = dock && UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone && ![weakSelf.configuration[@"semanticHeader"] boolValue];
        if (focused && !weakSelf.searchKeyboardDriven && dock) {
            weakSelf.searchRestFrame = weakSelf.host.frame;
            if (phoneDock) {
                weakSelf.host.frame = NGFocusedDockFrame(weakSelf.host.frame); [weakSelf.search layoutInFrame:weakSelf.host.bounds];
                // The keyboard morph owns the frame from the tap: the web's expanded anchor, which
                // React reports before the keyboard arrives, would snap the circle to a full-width
                // pill and lay the field out at its final size while the glass still rises.
                weakSelf.searchKeyboardDriven = YES;
                weakSelf.searchKeyboardRaised = NO;
            }
        }
        // Each focus waits for its own keyboard; one that never rises hands the frame back.
        if (focused && phoneDock && weakSelf.searchKeyboardDriven && !weakSelf.searchKeyboardRaised) {
            NSUInteger session = ++weakSelf.searchFocusSessions;
            CGRect held = weakSelf.host.frame;
            NSUInteger changes = weakSelf.searchKeyboardChanges;
            // Long enough for the first keyboard after launch on a device.
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.8 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
                [weakSelf releaseUnraisedSearch:held changes:changes session:session];
            });
        }
#endif
        [weakSelf emitInput:@"searchFocusChange" item:itemID values:@{@"focused": @(focused)}];
    };
    NGImage *artwork = NGControlImage(item, [item[@"iconSize"] isKindOfClass:NSNumber.class] ? [item[@"iconSize"] doubleValue] : 16);
    if (artwork) {
#if TARGET_OS_OSX
        ((NSSearchFieldCell *)self.search.field.cell).searchButtonCell.image = artwork;
        self.search.collapsedButton.image = artwork;
#else
        if (self.search.collapsedButton.configuration.image != artwork) {
            UIButtonConfiguration *style = [self.search.collapsedButton.configuration copy];
            style.image = artwork; self.search.collapsedButton.configuration = style;
        }
        if ([self.search.field.leftView isKindOfClass:UIImageView.class]) {
            ((UIImageView *)self.search.field.leftView).image = artwork;
            if (!CGSizeEqualToSize(self.search.field.leftView.bounds.size, artwork.size)) {
                self.search.field.leftView.bounds = (CGRect){CGPointZero, artwork.size};
                [self.search.field setNeedsLayout];
            }
        }
#endif
    }
    [self.search apply:[item[@"search"] isKindOfClass:NSDictionary.class] ? item[@"search"] : @{}];
#if !TARGET_OS_OSX
    if (!semantic && persistent) [self placeHeaderSearch:[self hostFrame:configuration]];
    // While the keyboard morph owns the field, its completion lays the field out at the final size.
    if (!semantic && !self.searchKeyboardDriven && self.searchHeaderAnimator.state != UIViewAnimatingStateActive && self.searchReleaseAnimator.state != UIViewAnimatingStateActive) [self.search layoutInFrame:self.host.bounds];
#else
    [self.search layoutInFrame:self.host.bounds];
#endif
    self.search.field.enabled = ![item[@"disabled"] boolValue];
    if (!self.search.field.enabled) [self.search blur];
    self.search.field.accessibilityLabel = item[@"title"];
    self.search.collapsedButton.enabled = self.search.field.enabled;
    self.search.collapsedButton.accessibilityLabel = item[@"title"];
    // Folded to its circle, the search hides its query; the dot says one still filters the page.
    NSString *query = [item[@"search"] isKindOfClass:NSDictionary.class] ? item[@"search"][@"value"] : nil;
    NGUpdateIndicators(self.search.collapsedButton, [query isKindOfClass:NSString.class] && query.length ? @[@"accent"] : @[]);
#if TARGET_OS_OSX
    self.search.collapsedButton.toolTip = [item[@"tooltip"] isKindOfClass:NSString.class] ? item[@"tooltip"] : item[@"title"];
#endif
}
#if !TARGET_OS_OSX
- (void)applyTextInput:(NSDictionary *)configuration {
    NSDictionary *item = [configuration[@"items"] firstObject];
    if (!item) return;
    NSString *itemID = item[@"id"];
    if (!self.search) {
        self.search = [[NGSearch alloc] initWithTextInput];
        [self.host addSubview:self.search.view];
    }
    NSDictionary *model = item[@"search"];
    self.search.maximumLength = [model[@"maxLength"] unsignedIntegerValue];
    __weak NGSurface *weakSelf = self;
    void (^reportEdit)(NSString *, BOOL) = ^(NSString *value, BOOL submitted) {
        [weakSelf emitInput:@"searchChange" item:itemID values:@{
            @"value": value, @"revision": @(weakSelf.search.nativeEditRevision), @"submitted": @(submitted)
        }];
    };
    self.search.changed = ^(NSString *value) { reportEdit(value, NO); };
    self.search.submitted = ^{ reportEdit(weakSelf.search.field.text ?: @"", YES); };
    self.search.focused = ^(BOOL focused) {
        [weakSelf emitInput:@"searchFocusChange" item:itemID values:@{@"focused": @(focused)}];
    };
    [self.search apply:model];
    [self.search layoutInFrame:self.host.bounds];
    self.search.field.enabled = ![item[@"disabled"] boolValue];
    self.search.field.accessibilityLabel = item[@"title"];
    if (!self.search.field.enabled) [self.search blur];
}
#endif
#if !TARGET_OS_OSX
/** Surfaces a composer's keyboard carries: those whose anchor stands in `data-native-keyboard-gap`. */
static NSHashTable<NGSurface *> *NGKeyboardRiders(void) {
    static NSHashTable *riders; static dispatch_once_t once;
    dispatch_once(&once, ^{ riders = [NSHashTable weakObjectsHashTable]; });
    return riders;
}
/**
 * The editing field goes up and down with the keyboard on its own curve, `keyboardGap` above it,
 * and takes the controls around it along by the same distance. The page lays itself out for the
 * keyboard some frames later; its geometry takes over once it names the same places.
 */
- (void)rideKeyboard:(NSNotification *)note {
    // An iPad's keyboard may float or stand beside the window: the page's own geometry is right there.
    if (UIDevice.currentDevice.userInterfaceIdiom != UIUserInterfaceIdiomPhone) return;
    NSNumber *gap = self.configuration[@"keyboardGap"];
    UIView *container = self.webview.superview;
    if (!self.textArea || ![gap isKindOfClass:NSNumber.class] || !container.window) return;
    CGRect end = [note.userInfo[UIKeyboardFrameEndUserInfoKey] CGRectValue];
    CGRect keyboard = [container convertRect:end fromCoordinateSpace:container.window.screen.coordinateSpace];
    BOOL raised = !CGRectIsEmpty(keyboard) && CGRectGetMinY(keyboard) < CGRectGetMaxY(container.bounds);
    // Hidden, or the keyboard is another field's now: the page alone places the composer again.
    if (self.host.hidden || (raised && !self.textArea.editing)) { [self leaveKeyboard]; return; }
    if (!raised && self.rideLift <= 0) return;
    CGFloat bottom = CGRectGetMaxY(self.host.frame), rest = bottom + self.rideLift;
    CGFloat target = raised ? MIN(rest, CGRectGetMinY(keyboard) - gap.doubleValue) : rest;
    if (target >= rest && self.rideLift <= 0) return;
    self.rideLift = rest - target;
    // WebKit tells the page of the keyboard once it has stopped: the page is told now, to go along.
    CGRect web = [self.webview convertRect:self.webview.bounds toView:container];
    CGFloat overlap = raised ? MAX(0, CGRectGetMaxY(web) - CGRectGetMinY(keyboard)) : 0;
    NSTimeInterval duration = UIAccessibilityIsReduceMotionEnabled() ? 0 : [note.userInfo[UIKeyboardAnimationDurationUserInfoKey] doubleValue];
    [self.webview evaluateJavaScript:[NSString stringWithFormat:@"window.dispatchEvent(new CustomEvent('native-glass:keyboard',{detail:{overlap:%f,duration:%f}}))",
        overlap, duration] completionHandler:nil];
    NSMutableArray<NGSurface *> *riders = [NSMutableArray new];
    NSMutableArray<NSValue *> *frames = [NSMutableArray new];
    NSMutableArray<NSNumber *> *sessions = [NSMutableArray new];
    for (NGSurface *rider in NGKeyboardRiders()) {
        if (rider.webview != self.webview || !rider.configuration || rider.host.hidden) continue;
        CGRect frame = CGRectOffset(rider.host.frame, 0, target - bottom);
        rider.ridesKeyboard = YES; rider.rideBottom = CGRectGetMaxY(frame); rider.rideSession += 1;
        [riders addObject:rider]; [frames addObject:[NSValue valueWithCGRect:frame]]; [sessions addObject:@(rider.rideSession)];
    }
    NGAlongKeyboard(note, ^{
        [riders enumerateObjectsUsingBlock:^(NGSurface *rider, NSUInteger index, __unused BOOL *stop) { rider.host.frame = frames[index].CGRectValue; }];
    }, ^{
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            // Under a keyboard that still stands the controls would be out of reach: they stay above it.
            if (self.rideLift > 0) return;
            [riders enumerateObjectsUsingBlock:^(NGSurface *rider, NSUInteger index, __unused BOOL *stop) { [rider endRide:sessions[index].unsignedIntegerValue]; }];
        });
    });
}
- (void)leaveKeyboard {
    if (self.rideLift <= 0) return;
    self.rideLift = 0;
    for (NGSurface *rider in NGKeyboardRiders()) if (rider.webview == self.webview) rider.ridesKeyboard = NO;
}
/** The page never named the ridden place: its layout wins, without a jump. */
- (void)endRide:(NSUInteger)session {
    if (self.rideSession != session || !self.ridesKeyboard) return;
    self.ridesKeyboard = NO;
    if (!self.configuration) return;
    CGRect web = [self hostFrame:self.configuration];
    [UIView animateWithDuration:UIAccessibilityIsReduceMotionEnabled() ? 0 : 0.2 animations:^{ self.host.frame = web; }];
}
/** While the control rides, the page still says where it stands across; only its height waits. */
- (CGRect)riddenFrame:(CGRect)web {
    if (!self.ridesKeyboard) return web;
    if (fabs(CGRectGetMaxY(web) - self.rideBottom) < 1.5) { self.ridesKeyboard = NO; return web; }
    web.origin.y = self.rideBottom - CGRectGetHeight(web);
    return web;
}
/** The page gives the field's bottom edge and width; its height is the text's own. */
- (CGRect)textAreaFrame:(CGRect)frame {
    CGFloat height = self.textArea.height > 0 ? self.textArea.height : CGRectGetHeight(frame);
    return CGRectMake(CGRectGetMinX(frame), CGRectGetMaxY(frame) - height, CGRectGetWidth(frame), height);
}
/** Grows or shrinks from the bottom edge on one spring: glass, text and accessory together. */
- (void)growTextArea {
    CGRect frame = self.host.frame;
    CGFloat height = self.textArea.height;
    frame.origin.y = CGRectGetMaxY(frame) - height; frame.size.height = height;
    void (^layout)(void) = ^{ self.host.frame = frame; [self.textArea layoutInFrame:self.host.bounds]; };
    if (@available(iOS 17.0, *)) {
        if (!UIAccessibilityIsReduceMotionEnabled() && self.host.window) {
            [UIView animateWithSpringDuration:0.4 bounce:0 initialSpringVelocity:0 delay:0
                options:UIViewAnimationOptionBeginFromCurrentState | UIViewAnimationOptionAllowUserInteraction animations:layout completion:nil];
            return;
        }
    }
    layout();
}
- (void)applyTextArea:(NSDictionary *)configuration {
    NSDictionary *item = [configuration[@"items"] firstObject];
    if (!item) return;
    NSString *itemID = item[@"id"];
    BOOL created = !self.textArea;
    if (created) {
        self.textArea = [NGTextArea new];
        [self.host addSubview:self.textArea.view];
    }
    NGTextArea *area = self.textArea;
    __weak NGSurface *weakSelf = self;
    area.changed = ^(NSString *value) {
        [weakSelf emitInput:@"textChange" item:itemID values:@{@"value": value, @"revision": @(weakSelf.textArea.nativeEditRevision),
            @"start": @(weakSelf.textArea.field.selectedRange.location)}];
    };
    area.selected = ^(NSRange range) {
        [weakSelf emitInput:@"textSelection" item:itemID values:@{@"start": @(range.location), @"end": @(NSMaxRange(range))}];
    };
    area.focused = ^(BOOL focused) { [weakSelf emitInput:@"textFocusChange" item:itemID values:@{@"focused": @(focused)}]; };
    area.ghostTapped = ^{ [weakSelf emitInput:@"textGhostPress" item:itemID values:@{}]; };
    area.pasted = ^(NSArray *files) { [weakSelf emitInput:@"textPaste" item:itemID values:@{@"files": files}]; };
    void (^reportHeight)(void) = ^{ [weakSelf emitInput:@"textHeight" item:itemID values:@{@"height": @(weakSelf.textArea.height)}]; };
    area.heightChanged = ^{ [weakSelf growTextArea]; reportHeight(); };
    NSMutableDictionary *model = [[item[@"textArea"] isKindOfClass:NSDictionary.class] ? item[@"textArea"] : @{} mutableCopy];
    model[@"label"] = item[@"title"] ?: @""; model[@"disabled"] = item[@"disabled"] ?: @NO;
    [area apply:model];
    CGFloat height = [area heightForWidth:CGRectGetWidth(self.host.bounds)];
    BOOL grows = fabs(height - area.height) >= 0.5;
    BOOL animated = grows && !created && area.height > 0;
    area.height = height;
    if (animated) [self growTextArea];
    else { self.host.frame = [self hostFrame:configuration]; [area layoutInFrame:self.host.bounds]; }
    if (grows) reportHeight();
    if (!self.host.allowsInteraction || self.host.hidden) [area blur];
}
#endif
/** Bounds the host to its clip region, or to the webview's superview when it has none. */
- (void)placeClip:(NSDictionary *)configuration {
    NGView *container = self.webview.superview;
    if (!container || self.clip.superview != container) return;
    // Without a region nothing is clipped, even once the superview grows (a rotation) or a
    // translated host lies off screen before the next apply.
    CGRect region = CGRectInset(container.bounds, -CGRectGetWidth(container.bounds), -CGRectGetHeight(container.bounds));
    CGRect viewport = NGRect(configuration[@"viewport"]);
    if ([configuration[@"clip"] isKindOfClass:NSDictionary.class] && viewport.size.width > 0) {
        CGRect clip = NGWebViewRect(self.webview, NGRect(configuration[@"clip"]), viewport);
        region = [container convertRect:clip fromView:self.webview];
    }
    if (CGRectEqualToRect(self.clip.frame, region) && CGPointEqualToPoint(self.clip.bounds.origin, region.origin)) return;
    // The bounds origin follows the frame, so host frames stay in the superview's coordinates.
    self.clip.frame = region;
    self.clip.bounds = region;
}
- (CGRect)hostFrame:(NSDictionary *)configuration {
    CGRect viewport = NGRect(configuration[@"viewport"]);
    CGRect frame = NGWebViewRect(self.webview, NGRect(configuration[@"frame"]), viewport);
    frame = [self.webview.superview convertRect:frame fromView:self.webview];
#if !TARGET_OS_OSX
    if (self.headerNavigationController && [configuration[@"presentation"] isEqual:@"header"]) {
        // UIKit supplies the gutters; the un-inset bar still follows the page's translation.
        CGRect fullWidth = viewport;
        fullWidth.origin.x += [configuration[@"translation"][@"x"] doubleValue];
        fullWidth = NGWebViewRect(self.webview, fullWidth, viewport);
        fullWidth = [self.webview.superview convertRect:fullWidth fromView:self.webview];
        frame.origin.x = CGRectGetMinX(fullWidth);
        frame.size.width = CGRectGetWidth(fullWidth);
    }
    if ([configuration[@"presentation"] isEqual:@"filterRail"] && frame.size.height < 44) {
        frame.origin.y -= (44 - frame.size.height) / 2; frame.size.height = 44;
    }
    // Dismissal can finish before React reports the collapsed anchor. A blurred dock search
    // must not reopen from that stale expanded measurement, even after keyboard ownership ends.
    if (UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone && self.search &&
        ![configuration[@"searchInHeader"] boolValue] && !self.search.hasFocus &&
        !CGRectIsEmpty(self.searchRestFrame) && self.searchRestFrame.size.width <= self.searchRestFrame.size.height &&
        frame.size.width > frame.size.height) return self.searchRestFrame;
    if (self.textArea) frame = [self textAreaFrame:frame];
    frame = [self riddenFrame:frame];
#endif
    return frame;
}
// Movement and backdrop changes reuse the applied controls and artwork.
// Size changes never arrive here, so the host's subviews keep their frames.
- (void)move:(NSDictionary *)position {
    if (!self.configuration) return;
    NSMutableDictionary *configuration = [self.configuration mutableCopy];
    for (NSString *key in @[@"frame", @"translation", @"viewport"])
        if ([position[key] isKindOfClass:NSDictionary.class]) configuration[key] = position[key];
    // A movement carries the whole mask: none means the surface left its clip region.
    if ([position[@"clip"] isKindOfClass:NSDictionary.class]) configuration[@"clip"] = position[@"clip"];
    else [configuration removeObjectForKey:@"clip"];
    BOOL dimChanged = ![(configuration[@"dimProgress"] ?: NSNull.null) isEqual:(position[@"dimProgress"] ?: NSNull.null)];
    if (position[@"dimProgress"]) configuration[@"dimProgress"] = position[@"dimProgress"];
    else [configuration removeObjectForKey:@"dimProgress"];
    if (position[@"fade"]) configuration[@"fade"] = position[@"fade"];
    else [configuration removeObjectForKey:@"fade"];
    CGRect viewport = NGRect(configuration[@"viewport"]);
    CGRect cssRect = NGRect(configuration[@"frame"]);
    if (viewport.size.width <= 0 || viewport.size.height <= 0) return;
    BOOL tabs = [configuration[@"presentation"] isEqualToString:@"tabBar"];
    BOOL hidden = ![configuration[@"visible"] boolValue] || (self.keyboardVisible && tabs) ||
        !CGRectIntersectsRect(cssRect, viewport) || cssRect.size.width < 1 || cssRect.size.height < 1;
    // Visibility changes also close pickers and editing: keep them on the full path.
    if (hidden != self.host.hidden) { [self apply:configuration]; return; }
    self.configuration = configuration;
    [self placeClip:configuration];
#if !TARGET_OS_OSX
    [self fadeHost:configuration];
    if (tabs && [self showsVerticalTabs] != (self.tabController != nil) && NGHasVerticalBar(self.host.traitCollection)) { [self apply:configuration]; return; }
    if (tabs) { [self placeTabHost:configuration]; return; }
    if (dimChanged) [self applyDim:configuration];
    if (self.searchKeyboardDriven) return;
    if (self.search && [configuration[@"searchInHeader"] boolValue]) { [self placeHeaderSearch:[self hostFrame:configuration]]; return; }
#else
    (void)dimChanged;
#endif
    self.host.frame = [self hostFrame:configuration];
#if !TARGET_OS_OSX
    if ([configuration[@"presentation"] isEqual:@"search"] && self.search.hasFocus && !self.searchKeyboardDriven && ![configuration[@"searchInHeader"] boolValue] && UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) self.host.frame = NGFocusedDockFrame(self.host.frame);
#endif
}
#if !TARGET_OS_OSX
- (void)updateSemanticHeaderActionVisibility {
    BOOL editing = self.semanticSearchHidingChrome;
    CGRect expanded = self.semanticSearchExpandedFrame;
    for (NSString *itemID in self.buttons) {
        UIButton *button = self.buttons[itemID];
        button.hidden = editing && ([self.semanticSearchGroup isEqual:self.buttonModels[itemID][@"glassGroup"]] ||
            CGRectIntersectsRect(button.frame, expanded));
    }
    for (NSString *group in self.actionGroups) {
        UIView *view = self.actionGroups[group];
        view.hidden = editing && ([self.semanticSearchGroup isEqual:group] || CGRectIntersectsRect(view.frame, expanded));
    }
}
- (void)animateSemanticHeaderSearch:(BOOL)expanded {
    if (!self.search) return;
    CGRect target = expanded ? self.semanticSearchExpandedFrame : self.semanticSearchRestFrame;
    BOOL running = self.searchHeaderAnimator.state == UIViewAnimatingStateActive;
    if (running && CGRectEqualToRect(target, self.semanticSearchTarget)) return;
    if (running) { [self.searchHeaderAnimator stopAnimation:NO]; [self.searchHeaderAnimator finishAnimationAtPosition:UIViewAnimatingPositionCurrent]; }
    self.searchHeaderAnimator = nil; self.semanticSearchTarget = target;
    if (expanded) {
        self.semanticSearchHidingChrome = YES; self.navigationBar.hidden = YES;
        [self updateSemanticHeaderActionVisibility];
        [self.host bringSubviewToFront:self.search.view];
    }
    __weak NGSurface *weakSelf = self;
    void (^finish)(void) = ^{
        NGSurface *surface = weakSelf; if (!surface || !surface.search) return;
        surface.searchHeaderAnimator = nil; [surface.search layoutInFrame:target];
        if (!expanded) {
            surface.semanticSearchHidingChrome = NO; surface.navigationBar.hidden = NO;
            [surface updateSemanticHeaderActionVisibility];
            surface.search.collapsedButton.frame = surface.semanticSearchRestFrame;
            [surface.host bringSubviewToFront:surface.search.collapsedButton];
        }
    };
    if (self.host.hidden || !self.host.window || UIAccessibilityIsReduceMotionEnabled() || CGRectEqualToRect(self.search.view.frame, target)) { finish(); return; }
    NGSearch *search = self.search;
    UICubicTimingParameters *timing = [[UICubicTimingParameters alloc] initWithControlPoint1:CGPointMake(0.32, 0.72) controlPoint2:CGPointMake(0, 1)];
    UIViewPropertyAnimator *animator = [[UIViewPropertyAnimator alloc] initWithDuration:0.24 timingParameters:timing];
    self.searchHeaderAnimator = animator;
    [animator addAnimations:^{ [search morphInFrame:target]; }];
    [animator addCompletion:^(UIViewAnimatingPosition position) { if (position == UIViewAnimatingPositionEnd) finish(); }];
    [animator startAnimation];
}
- (void)clearHeaderSearchAnimated:(BOOL)animated destination:(NSValue *)destination {
    NSString *oldID = self.headerSearchID; BOOL focused = self.search.field.isFirstResponder;
    UIButton *trigger = self.search.collapsedButton;
    BOOL retireTrigger = animated && !self.semanticSearchHidingChrome && self.semanticSearchGroup &&
        trigger.superview == self.host && !trigger.hidden;
    if (self.searchHeaderAnimator.state == UIViewAnimatingStateActive) [self.searchHeaderAnimator stopAnimation:YES];
    self.searchHeaderAnimator = nil; self.semanticSearchHidingChrome = NO;
    self.semanticSearchGroup = nil;
    [self updateSemanticHeaderActionVisibility];
    self.search.focused = nil; self.search.changed = nil; [self.search blur];
    [self.search.view removeFromSuperview];
    if (retireTrigger) NGRetireHeaderControl(trigger, destination);
    else [trigger removeFromSuperview];
    self.search = nil; self.headerSearchID = nil;
    if (focused) [self emitInput:@"searchFocusChange" item:oldID values:@{@"focused": @NO}];
}
- (BOOL)prepareIntegratedHeader {
    if (self.headerNavigationController) return YES;
    if (self.navigationBar || UIDevice.currentDevice.userInterfaceIdiom != UIUserInterfaceIdiomPhone) return NO;
    UIResponder *responder = self.host;
    while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
    UIViewController *parent = (UIViewController *)responder;
    if (!parent) return NO;

    UIViewController *content = [UIViewController new];
    content.definesPresentationContext = YES;
    content.view.backgroundColor = UIColor.clearColor;
    UINavigationController *navigation = [[UINavigationController alloc] initWithRootViewController:content];
    navigation.view.backgroundColor = UIColor.clearColor;
    navigation.view.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    navigation.interactivePopGestureRecognizer.enabled = NO;
    [parent addChildViewController:navigation];
    [self.host addSubview:navigation.view];
    [navigation didMoveToParentViewController:parent];
    self.headerNavigationController = navigation;
    self.headerItems = [NSMutableDictionary new];
    self.navigationBar = navigation.navigationBar;
    self.host.integratedNavigationBar = navigation.navigationBar;
    self.host.barView = navigation.view;
    if (@available(iOS 27.1, *)) {
        // The bar drops its 20pt margin when the safe area ends exactly at the vertical bar,
        // and its buttons touch the strip. Overlapping the strip brings the margin back and
        // lines the buttons up with the page beside it; see --app-safe-right in globals.scss.
        UIVerticalBarEdge edge = self.host.traitCollection.verticalBarEdge;
        if (edge == UIVerticalBarEdgeTrailing) navigation.additionalSafeAreaInsets = UIEdgeInsetsMake(0, 0, 0, -11);
        else if (edge == UIVerticalBarEdgeLeading) navigation.additionalSafeAreaInsets = UIEdgeInsetsMake(0, -11, 0, 0);
    }
    return YES;
}
static NSArray<UIBarButtonItemGroup *> *NGHeaderItemGroups(NSArray<NSArray<UIBarButtonItem *> *> *sections) {
    NSMutableArray *groups = [NSMutableArray arrayWithCapacity:sections.count];
    for (NSArray<UIBarButtonItem *> *items in sections) {
        [groups addObject:[UIBarButtonItemGroup fixedGroupWithRepresentativeItem:nil items:items]];
    }
    return groups;
}
- (void)applyIntegratedHeaderItems:(NSArray<NSDictionary *> *)items search:(NSDictionary *)searchItem
                             item:(UINavigationItem *)navigationItem API_AVAILABLE(ios(26.0)) {
    if (self.headerSearchID && ![self.headerSearchID isEqual:searchItem[@"id"]]) {
        BOOL wasFocused = self.search.hasFocus || self.search.field.isFirstResponder;
        self.search.focused = nil; self.search.changed = nil;
        [self.search blur];
        navigationItem.searchController = nil;
        navigationItem.titleView.hidden = NO;
        self.search.systemSearchDismissalChanged = nil;
        if (wasFocused) [self emitInput:@"searchFocusChange" item:self.headerSearchID values:@{@"focused": @NO}];
        self.search = nil; self.headerSearchID = nil;
    }
    UIBarButtonItem *searchButton = nil;
    if (searchItem) {
        NSString *itemID = searchItem[@"id"];
        if (!self.search) {
            UISearchController *controller = [[UISearchController alloc] initWithSearchResultsController:nil];
            controller.obscuresBackgroundDuringPresentation = NO;
            self.search = [[NGSearch alloc] initWithSearchController:controller];
            __weak UIView *searchTitle = navigationItem.titleView;
            self.search.systemSearchDismissalChanged = ^(BOOL dismissing) {
                // UIKit restores the title before the inline field has finished folding.
                searchTitle.hidden = dismissing;
            };
            self.headerSearchID = itemID;
            navigationItem.preferredSearchBarPlacement = UINavigationItemSearchBarPlacementIntegratedButton;
            navigationItem.searchBarPlacementAllowsToolbarIntegration = NO;
            navigationItem.searchController = controller;
        }
        __weak NGSurface *weakSelf = self;
        self.search.changed = ^(NSString *value) {
            NGSurface *surface = weakSelf;
            [surface emitInput:@"searchChange" item:itemID values:@{@"value":value, @"revision":@(surface.search.nativeEditRevision)}];
        };
        self.search.focused = ^(BOOL focused) {
            [weakSelf emitInput:@"searchFocusChange" item:itemID values:@{@"focused":@(focused)}];
        };
        [self.search apply:searchItem[@"search"]];
        BOOL enabled = ![searchItem[@"disabled"] boolValue];
        NSString *label = searchItem[@"title"];
        if (self.search.field.enabled != enabled) self.search.field.enabled = enabled;
        if (![self.search.field.accessibilityLabel isEqualToString:label]) self.search.field.accessibilityLabel = label;
        if (!enabled) [self.search blur];
        searchButton = navigationItem.searchBarPlacementBarButtonItem;
        if (searchButton.enabled != enabled) searchButton.enabled = enabled;
        if (![searchButton.accessibilityLabel isEqualToString:label]) searchButton.accessibilityLabel = label;
        // UIKit's own search button folds the query away; its indicator badge says one still applies.
        NSString *query = [searchItem[@"search"] isKindOfClass:NSDictionary.class] ? searchItem[@"search"][@"value"] : nil;
        BOOL filtering = [query isKindOfClass:NSString.class] && query.length;
        if (filtering != (searchButton.badge != nil)) searchButton.badge = filtering ? [UIBarButtonItemBadge indicatorBadge] : nil;
    }

    NSMutableArray<NSArray<UIBarButtonItem *> *> *leading = [NSMutableArray array];
    NSMutableArray<NSArray<UIBarButtonItem *> *> *trailing = [NSMutableArray array];
    NSMutableArray<UIBarButtonItem *> *group = nil;
    NSString *previousGroup = nil;
    for (NSDictionary *model in items) {
        NSString *itemID = model[@"id"];
        if ([itemID isEqual:self.headerSearchID]) continue;
        NSString *glassGroup = [model[@"glassGroup"] isKindOfClass:NSString.class] ? model[@"glassGroup"] : nil;
        UIButton *button = self.buttons[itemID];
        // UIKit appends integrated Search and shares its background with adjacent image actions.
        // Inserting the search placement item into this explicit group hides its companion.
        BOOL vertical = NGHasVerticalBar(self.host.traitCollection);
        // An action that shares Search's glass group carries its action menu on the bar item, so
        // UIKit morphs the menu out of the group and back: a menu on a custom view's button opens
        // from a plain platter the bar does not know, which settles as a rounded rectangle before
        // the group's capsule. Actions outside that group stay custom views (one glass each).
        UIMenu *menu = button.menu;
        BOOL systemAction = (vertical || (searchButton && [glassGroup isEqual:searchItem[@"glassGroup"]])) &&
            (menu || ![model[@"picker"] isKindOfClass:NSDictionary.class]) && ![model[@"indicators"] count] &&
            ![model[@"selected"] isKindOfClass:NSNumber.class] && ![model[@"prominent"] boolValue] &&
            button.configuration.image != nil;
        UIBarButtonItem *item = self.headerItems[itemID];
        if (button && (!item || systemAction != (item.customView == nil))) {
            if (systemAction) {
                item = [[UIBarButtonItem alloc] initWithImage:button.configuration.image style:UIBarButtonItemStylePlain
                                                       target:self.targets[itemID] action:@selector(activate:)];
            } else {
                if (button.translatesAutoresizingMaskIntoConstraints) {
                    CGFloat side = MIN(44, CGRectGetWidth(button.bounds));
                    button.translatesAutoresizingMaskIntoConstraints = NO;
                    [NSLayoutConstraint activateConstraints:@[
                        [button.widthAnchor constraintEqualToConstant:side],
                        [button.heightAnchor constraintEqualToConstant:side]
                    ]];
                }
                item = [[UIBarButtonItem alloc] initWithCustomView:button];
            }
            item.identifier = itemID;
            // An icon belongs in the foldable's vertical bar whatever view draws it.
            if (@available(iOS 27.1, *)) if (button.configuration.image != nil) item.axisBehavior = UIBarButtonItemAxisBehaviorVerticalPreferred;
            self.headerItems[itemID] = item;
        }
        if (!item) continue;
        if (systemAction) {
            if (item.menu != menu) {
                if (@available(iOS 16.0, *)) item.preferredMenuElementOrder = UIContextMenuConfigurationElementOrderFixed;
                item.menu = menu;
                item.target = menu ? nil : self.targets[itemID];
                item.action = menu ? NULL : @selector(activate:);
            }
            if (item.image != button.configuration.image) item.image = button.configuration.image;
            if (![item.accessibilityLabel isEqualToString:button.accessibilityLabel])
                item.accessibilityLabel = button.accessibilityLabel;
            if (![item.tintColor isEqual:button.configuration.baseForegroundColor])
                item.tintColor = button.configuration.baseForegroundColor;
            if (item.enabled != button.enabled) item.enabled = button.enabled;
        }
        UIBarButtonItemStyle style = [model[@"prominent"] boolValue] ? UIBarButtonItemStyleProminent : UIBarButtonItemStylePlain;
        if (item.style != style) item.style = style;
        if ([model[@"placement"] isEqual:@"leading"]) {
            [leading addObject:@[item]];
        } else {
            if (!glassGroup.length || ![glassGroup isEqual:previousGroup]) {
                group = [NSMutableArray array];
                [trailing addObject:group];
            }
            [group addObject:item];
            previousGroup = glassGroup;
        }
    }
    if (![self.headerLeadingItems isEqualToArray:leading]) {
        self.headerLeadingItems = leading;
        navigationItem.leadingItemGroups = NGHeaderItemGroups(leading);
    }
    if (![self.headerTrailingItems isEqualToArray:trailing]) {
        self.headerTrailingItems = trailing;
        navigationItem.trailingItemGroups = NGHeaderItemGroups(trailing);
    }
}
- (void)applyIntrinsic:(NSDictionary *)configuration header:(BOOL)header wasVisible:(BOOL)wasVisible {
    BOOL integratedHeader = header && [self prepareIntegratedHeader];
    if (integratedHeader) self.host.frame = [self hostFrame:configuration];
    NSMutableArray *models = [NSMutableArray array];
    NSMutableArray<NSMutableDictionary *> *headerActions = header ? [NSMutableArray array] : nil;
    NSDictionary *headerModel = [configuration[@"header"] isKindOfClass:NSDictionary.class] ? configuration[@"header"] : nil;
    NSNumber *requestedSize = headerModel[@"controlSize"];
    CGFloat scale = self.webview.bounds.size.width / MAX(1, [configuration[@"viewport"][@"width"] doubleValue]);
    CGFloat controlSize = [requestedSize isKindOfClass:NSNumber.class] ? requestedSize.doubleValue * scale : 44;
    // Wide toolbars place the rail beside 40-point controls.
    BOOL pad = self.host.traitCollection.horizontalSizeClass == UIUserInterfaceSizeClassRegular && [configuration[@"frame"][@"height"] doubleValue] >= 40;
    CGFloat x = 12, height = MIN(header ? controlSize : pad ? 40 : 32, self.host.bounds.size.height);
    NSUInteger trailingCount = 0;
    CGFloat trailingGaps = 0;
    NSString *previousGroup = nil;
    if (header) for (NSDictionary *item in configuration[@"items"]) {
        if ([item[@"id"] isEqual:headerModel[@"titleActionId"]] || [item[@"placement"] isEqual:@"leading"]) continue;
        NSString *group = [item[@"glassGroup"] isKindOfClass:NSString.class] ? item[@"glassGroup"] : nil;
        if (trailingCount && (!group || ![group isEqual:previousGroup])) trailingGaps += 6;
        previousGroup = group;
        trailingCount++;
    }
    CGFloat leadingX = 0, trailingStart = self.host.bounds.size.width - trailingCount * controlSize - trailingGaps;
    CGFloat trailingX = trailingStart, searchX = 0;
    previousGroup = nil;
    BOOL hasTrailing = NO;
    NSDictionary *searchItem = nil;
    for (NSDictionary *item in configuration[@"items"]) {
        if (header && [item[@"id"] isEqual:headerModel[@"titleActionId"]]) continue;
        CGFloat width = header ? controlSize : 44;
        CGFloat itemX = x;
        if (header) {
            if ([item[@"placement"] isEqual:@"leading"]) { itemX = leadingX; leadingX += width + 6; }
            else {
                NSString *group = [item[@"glassGroup"] isKindOfClass:NSString.class] ? item[@"glassGroup"] : nil;
                if (hasTrailing && (!group || ![group isEqual:previousGroup])) trailingX += 6;
                itemX = trailingX; trailingX += width;
                previousGroup = group; hasTrailing = YES;
            }
        } else x += width + 8;
        NSMutableDictionary *model = [item mutableCopy];
        model[@"frame"] = @{@"x": @(itemX), @"y": @((self.host.bounds.size.height - height) / 2), @"width": @(width), @"height": @(height)};
        [headerActions addObject:model];
        if (header && [item[@"search"] isKindOfClass:NSDictionary.class]) { searchItem = model; searchX = itemX; }
        else [models addObject:model];
    }
    NSMutableDictionary *buttons = [configuration mutableCopy]; buttons[@"items"] = models; buttons[@"compact"] = @(header);
    if (integratedHeader) buttons[@"integratedHeader"] = @YES;
    else if (searchItem) buttons[@"headerSearch"] = searchItem;
    NSMutableDictionary<NSString *, NSValue *> *headerMaterials = nil;
    BOOL animateHeader = header && !integratedHeader && wasVisible && self.navigationBar && !self.navigationBar.hidden && !self.host.hidden &&
        self.host.window && UIView.areAnimationsEnabled && !UIAccessibilityIsReduceMotionEnabled();
    if (header && !integratedHeader) {
        // Keep the trailing glass attached to its position even when route ownership
        // replaces the actions and their authored group IDs.
        headerMaterials = [NSMutableDictionary new];
        NSUInteger slot = 0;
        previousGroup = nil;
        NSString *material = nil;
        CGRect materialFrame = CGRectNull;
        for (NSMutableDictionary *item in headerActions.reverseObjectEnumerator) {
            NSString *group = [item[@"glassGroup"] isKindOfClass:NSString.class] ? item[@"glassGroup"] : nil;
            if ([item[@"placement"] isEqual:@"leading"]) {
                if (group.length) item[@"glassGroup"] = [@"leading/" stringByAppendingString:group];
                continue;
            }
            BOOL sameGroup = group.length && [group isEqual:previousGroup];
            if (!sameGroup) {
                material = [NSString stringWithFormat:@"trailing/%lu", (unsigned long)slot++];
                materialFrame = CGRectNull;
            }
            materialFrame = CGRectUnion(materialFrame, NGRect(item[@"frame"]));
            if (sameGroup || item == searchItem || ![item[@"prominent"] boolValue])
                headerMaterials[material] = [NSValue valueWithCGRect:materialFrame];
            item[@"glassGroup"] = material;
            previousGroup = group;
        }
    }
    CGRect searchEntrance = CGRectNull;
    NSString *searchGroup = searchItem[@"glassGroup"];
    NSValue *searchMaterial = searchGroup ? headerMaterials[searchGroup] : nil;
    if (animateHeader && searchMaterial)
        searchEntrance = NGHeaderMaterialEntrance(self.actionGroups[searchGroup], self.host, searchMaterial.CGRectValue);
    [self applyButtons:buttons sx:1 sy:1 headerMaterials:headerMaterials animateMaterials:animateHeader];
    if (!header) {
        if (!self.filterRail) { self.filterRail = [UIScrollView new]; self.filterRail.showsHorizontalScrollIndicator = NO; self.filterRail.scrollsToTop = NO; self.filterRail.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever; [self.host addSubview:self.filterRail]; }
        NSNumber *measuredInset = configuration[@"filterRailInset"];
        // The inset rail clips beside its neighbours with the pill's own rounding. A rail as
        // wide as its host clips only along its length, so scrolled pills stay with the page
        // as it slides aside, and keeps room for a pressed pill to swell past its height.
        BOOL besideNeighbours = pad && !measuredInset;
        self.filterRail.frame = besideNeighbours ? self.host.bounds : CGRectInset(self.host.bounds, 0, -NGRailOverhang);
        self.filterRail.layer.cornerRadius = besideNeighbours ? height / 2 : 0;
        self.filterRail.clipsToBounds = YES;
        CGFloat inset = measuredInset
            ? MIN(CGRectGetWidth(self.filterRail.bounds) / 2, measuredInset.doubleValue * scale) : pad ? 0 : 12;
        x = inset;
        for (NSDictionary *item in models) {
            UIButton *button = self.buttons[item[@"id"]];
            CGFloat width = MAX(44, ceil([button sizeThatFits:CGSizeMake(CGFLOAT_MAX, height)].width));
            button.frame = CGRectMake(x, (self.filterRail.bounds.size.height-height)/2, width, height); x += width + 8;
            if (button.superview != self.filterRail) [self.filterRail addSubview:button];
        }
        CGFloat contentWidth = models.count ? x - 8 + inset : 0;
        self.filterRail.contentSize = CGSizeMake(MAX(contentWidth, self.filterRail.bounds.size.width), self.filterRail.bounds.size.height);
        NGFadeTowardVerticalBar(self.host);
        return;
    }
    if (!self.navigationBar) { self.navigationBar = [UINavigationBar new]; [self.host addSubview:self.navigationBar]; }
    // UIKit's inline navigation content is 44pt tall; center that content in the host.
    CGFloat barHeight = MIN(44, self.host.bounds.size.height);
    if (integratedHeader) {
        CGFloat top = (CGRectGetHeight(self.host.bounds) - barHeight) / 2;
        CGRect content = [self.host convertRect:self.webview.bounds fromView:self.webview];
        CGRect frame = CGRectMake(0, top, CGRectGetWidth(self.host.bounds), MAX(barHeight, CGRectGetMaxY(content) - top));
        if (@available(iOS 27.1, *)) {
            UIVerticalBarEdge edge = self.host.traitCollection.verticalBarEdge;
            if (edge != UIVerticalBarEdgeUnspecified) frame.size.width += 12;
            if (edge == UIVerticalBarEdgeLeading) frame.origin.x -= 12;
        }
        self.headerNavigationController.view.frame = frame;
    } else {
        self.navigationBar.frame = CGRectMake(0, (self.host.bounds.size.height - barHeight) / 2, self.host.bounds.size.width, barHeight);
    }
    UINavigationItem *navigationItem = integratedHeader ? self.headerNavigationController.topViewController.navigationItem : self.navigationBar.topItem;
    if (!navigationItem) { navigationItem = [UINavigationItem new]; [self.navigationBar setItems:@[navigationItem] animated:NO]; }
    NSDictionary *head = configuration[@"header"];
    NSString *title = head[@"title"] ?: @"";
    NSString *subtitle = head[@"subtitle"];
    NGHeaderTitleView *headerTitle = (NGHeaderTitleView *)navigationItem.titleView;
    if (!headerTitle) {
        headerTitle = [NGHeaderTitleView new];
        self.headerTitleTarget = [NGTarget new];
        self.headerTitleTarget.surface = self;
        navigationItem.titleView = headerTitle;
    }
    BOOL titleChanged = !headerTitle.titleContent;
    for (NSString *key in @[@"title", @"subtitle", @"subtitleSymbol", @"titleDisclosure"])
        if (![(head[key] ?: NSNull.null) isEqual:(self.headerModel[key] ?: NSNull.null)]) titleChanged = YES;
    self.headerModel = [head copy];
    NSString *titleAction = head[@"titleActionId"];
    if (titleChanged) [headerTitle cancelTrackingWithEvent:nil];
    if (![(self.headerTitleTarget.itemID ?: @"") isEqualToString:titleAction ?: @""]) {
        [headerTitle cancelTrackingWithEvent:nil];
        [headerTitle removeTarget:self.headerTitleTarget action:@selector(activate:) forControlEvents:UIControlEventTouchUpInside];
        self.headerTitleTarget.itemID = titleAction;
        if (titleAction.length)
            [headerTitle addTarget:self.headerTitleTarget action:@selector(activate:) forControlEvents:UIControlEventTouchUpInside];
    }
    headerTitle.userInteractionEnabled = titleAction.length > 0;
    headerTitle.isAccessibilityElement = titleAction.length > 0;
    headerTitle.accessibilityLabel = titleAction.length ? head[@"titleAccessibilityLabel"] ?: title : nil;
    if (titleChanged) {
        UIStackView *titleView = [[UIStackView alloc] init]; titleView.axis = UILayoutConstraintAxisVertical; titleView.alignment = UIStackViewAlignmentCenter;
        UILabel *label = [NGHeaderLabel new]; label.font = NGHeaderFont(UIFontTextStyleHeadline); label.text = title; label.lineBreakMode = NSLineBreakByClipping;
        if ([head[@"titleDisclosure"] boolValue]) { UIStackView *row = [[UIStackView alloc] init]; row.axis = UILayoutConstraintAxisHorizontal; row.spacing = 4; [row addArrangedSubview:label]; UIImageView *chevron = [[UIImageView alloc] initWithImage:[UIImage systemImageNamed:@"chevron.down"]]; chevron.contentMode = UIViewContentModeScaleAspectFit; [row addArrangedSubview:chevron]; [titleView addArrangedSubview:row]; } else [titleView addArrangedSubview:label];
        if (subtitle.length) {
            UILabel *detail = [UILabel new];
            detail.font = NGHeaderFont(UIFontTextStyleCaption1);
            detail.textColor = UIColor.secondaryLabelColor;
            detail.text = subtitle;
            NSString *symbol = head[@"subtitleSymbol"];
            UIImageSymbolConfiguration *configuration = [UIImageSymbolConfiguration configurationWithFont:detail.font];
            UIImage *icon = symbol.length ? [UIImage systemImageNamed:symbol withConfiguration:configuration] : nil;
            if (icon) {
                UIImageView *image = [[UIImageView alloc] initWithImage:[icon imageWithRenderingMode:UIImageRenderingModeAlwaysTemplate]];
                image.tintColor = detail.textColor;
                [image setContentCompressionResistancePriority:UILayoutPriorityRequired forAxis:UILayoutConstraintAxisHorizontal];
                UIStackView *row = [[UIStackView alloc] initWithArrangedSubviews:@[image, detail]];
                row.alignment = UIStackViewAlignmentCenter;
                row.spacing = 4;
                [titleView addArrangedSubview:row];
            } else {
                [titleView addArrangedSubview:detail];
            }
        }
        [headerTitle replaceTitleContent:titleView animated:animateHeader motion:head[@"motion"]];
        // The title of a tab just chosen arrives a few frames after the screen began to rise;
        // it rises then, from a little smaller since a few points of a short title read as less.
        if (NGTabChangedAt > 0 && CACurrentMediaTime() - NGTabChangedAt < 0.6 && UIView.areAnimationsEnabled &&
            !UIAccessibilityIsReduceMotionEnabled()) {
            NGTabChangedAt = 0;
            NGRiseLayer(headerTitle.layer, 0.94);
        }
    }
    if (integratedHeader) {
        if (@available(iOS 26.0, *)) [self applyIntegratedHeaderItems:headerActions search:searchItem item:navigationItem];
        return;
    }
    if (self.headerSearchID && ![self.headerSearchID isEqual:searchItem[@"id"]]) {
        NSValue *destination = self.semanticSearchGroup ? headerMaterials[self.semanticSearchGroup] : nil;
        [self clearHeaderSearchAnimated:animateHeader destination:destination];
    }
    if (searchItem) {
        NSString *group = [searchItem[@"glassGroup"] isKindOfClass:NSString.class] ? searchItem[@"glassGroup"] : nil;
        UIView *sharedMaterial = group ? self.actionGroups[group] : nil;
        self.semanticSearchGroup = sharedMaterial ? group : nil;
        self.semanticSearchRestFrame = CGRectMake(searchX, (self.host.bounds.size.height-height)/2, controlSize, height);
        NSNumber *insetValue = headerModel[@"searchLeadingInset"];
        CGFloat inset = [insetValue isKindOfClass:NSNumber.class] ? insetValue.doubleValue * scale : leadingX;
        CGFloat trailing = CGRectGetMaxX(sharedMaterial ? sharedMaterial.frame : self.semanticSearchRestFrame);
        inset = MAX(0, MIN(inset, trailing));
        self.semanticSearchExpandedFrame = CGRectMake(inset, (self.host.bounds.size.height-height)/2, trailing-inset, height);
    }
    BOOL editing = searchItem && self.semanticSearchHidingChrome;
    for (NSDictionary *item in models) {
        UIButton *button = self.buttons[item[@"id"]];
        if (button.superview != self.host) [self.host addSubview:button]; else [self.host bringSubviewToFront:button];
    }
    [self updateSemanticHeaderActionVisibility];
    CGFloat side = MAX(leadingX, self.host.bounds.size.width - trailingStart + (trailingCount ? 6 : 0));
    UIView *titleView = navigationItem.titleView;
    if (self.headerTitleWidth.firstItem != titleView) {
        self.headerTitleWidth.active = NO;
        self.headerTitleWidth = [titleView.widthAnchor constraintLessThanOrEqualToConstant:MAX(0, self.host.bounds.size.width - 2 * side)];
        self.headerTitleWidth.active = YES;
    }
    self.headerTitleWidth.constant = MAX(0, self.host.bounds.size.width - 2 * side);
    self.navigationBar.hidden = editing;
    if (searchItem) {
        NSMutableDictionary *searchConfiguration = [configuration mutableCopy]; searchConfiguration[@"items"] = @[searchItem]; searchConfiguration[@"semanticHeader"] = @YES;
        [self applySearch:searchConfiguration]; self.headerSearchID = searchItem[@"id"];
        if (self.semanticSearchHidingChrome) {
            [self.host bringSubviewToFront:self.search.view];
            if (self.searchHeaderAnimator.state == UIViewAnimatingStateActive) [self animateSemanticHeaderSearch:self.search.hasFocus];
            else [self.search layoutInFrame:self.semanticSearchExpandedFrame];
        } else {
            [self.search layoutInFrame:self.semanticSearchRestFrame];
            BOOL existingSearchButton = self.search.collapsedButton.superview == self.host;
            if (!existingSearchButton) [self.host addSubview:self.search.collapsedButton];
            else [self.host bringSubviewToFront:self.search.collapsedButton];
            NGPlaceHeaderControl(self.search.collapsedButton, self.semanticSearchRestFrame, searchEntrance,
                animateHeader && self.semanticSearchGroup != nil, !existingSearchButton);
            [self.host insertSubview:self.search.view belowSubview:self.search.collapsedButton];
            NGUpdateIndicators(self.search.collapsedButton, [searchItem[@"search"][@"value"] length] ? @[@"accent"] : @[]);
        }
        __weak NGSurface *weakSelf = self;
        self.search.focused = ^(BOOL focused) {
            NGSurface *surface = weakSelf; if (!surface) return;
            [surface animateSemanticHeaderSearch:focused];
            [surface emitInput:@"searchFocusChange" item:surface.headerSearchID values:@{@"focused": @(focused)}];
        };
    }

}
#endif
- (void)apply:(NSDictionary *)configuration {
#if !TARGET_OS_OSX
    BOOL wasVisible = !self.host.hidden && self.host.window != nil;
    if (self.configuration && ![(configuration[@"edgeSwipeEpoch"] ?: @"") isEqual:(self.configuration[@"edgeSwipeEpoch"] ?: @"")]) {
        NGEdgeAdapter *adapter = objc_getAssociatedObject(self.webview, &edgeAdapterKey); [adapter cancelSurface:self];
    }
#endif
    if (self.configuration && [configuration[@"generation"] unsignedLongLongValue] != [self.configuration[@"generation"] unsignedLongLongValue]) {
#if !TARGET_OS_OSX
        NGEdgeAdapter *adapter = objc_getAssociatedObject(self.webview, &edgeAdapterKey);
        [adapter cancelSurface:self];
        [(UIControl *)self.navigationBar.topItem.titleView cancelTrackingWithEvent:nil];
        if (self.searchHeaderAnimator.state == UIViewAnimatingStateActive) [self.searchHeaderAnimator stopAnimation:YES];
        self.searchHeaderAnimator = nil; self.semanticSearchHidingChrome = NO;
        for (NSString *itemID in self.buttons) {
            UIButton *button = self.buttons[itemID];
            [button.contextMenuInteraction dismissMenu];
            button.menu = nil;
            button.showsMenuAsPrimaryAction = NO;
            objc_setAssociatedObject(button, &NGButtonMenuModelKey, nil, OBJC_ASSOCIATION_COPY_NONATOMIC);
            NGTarget *target = self.targets[itemID];
            [button removeTarget:target action:@selector(activate:) forControlEvents:UIControlEventTouchUpInside];
            [button addTarget:target action:@selector(activate:) forControlEvents:UIControlEventTouchUpInside];
        }
        // A bar item's menu has no public dismissal: a new item for the next route takes the old
        // one out of the bar, and UIKit closes the menu it was showing.
        for (NSString *itemID in self.headerItems.allKeys) {
            UIBarButtonItem *item = self.headerItems[itemID];
            if (!item.customView && item.menu) [self.headerItems removeObjectForKey:itemID];
        }
#endif
        self.host.allowsInteraction = NO;
        [self.picker close]; self.picker.closed = nil; self.picker = nil;
        self.pickerItemID = nil; self.pickerModel = nil;
        self.search.changed = nil; self.search.focused = nil; [self.search blur];
#if !TARGET_OS_OSX
        self.searchKeyboardDriven = NO; self.searchKeyboardRaised = NO;
#endif
        self.search.nativeEditRevision = 0;
#if !TARGET_OS_OSX
        // The next screen's field owns its own text: no late event, height or revision crosses over.
        self.textArea.changed = nil; self.textArea.selected = nil; self.textArea.pasted = nil; self.textArea.heightChanged = nil; self.textArea.ghostTapped = nil;
        [self.textArea blur]; self.textArea.focused = nil;
        self.ridesKeyboard = NO; self.rideLift = 0; self.rideSession += 1; self.textArea.nativeEditRevision = 0;
#endif
        self.latestMove = nil;
    }
    self.configuration = configuration;
#if !TARGET_OS_OSX
    if (configuration[@"keyboardGap"]) [NGKeyboardRiders() addObject:self]; else [NGKeyboardRiders() removeObject:self];
#endif
    CGRect viewport = NGRect(configuration[@"viewport"]);
    CGRect cssRect = NGRect(configuration[@"frame"]);
    CGFloat sx = self.webview.bounds.size.width / viewport.size.width;
    CGFloat sy = sx;
    [self placeClip:configuration];
#if TARGET_OS_OSX
    self.host.frame = [self hostFrame:configuration];
    if (@available(macOS 11.0, *)) self.host.appearance = [NSAppearance appearanceNamed:[configuration[@"dark"] boolValue] ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
#else
    // The tab bar places its own host: passing through the web frame would lay its controller out twice.
    BOOL ownsFrame = [configuration[@"presentation"] isEqual:@"tabBar"] || self.searchKeyboardDriven;
    if (!ownsFrame && !(self.search && [configuration[@"searchInHeader"] boolValue])) self.host.frame = [self hostFrame:configuration];
    if ([configuration[@"presentation"] isEqual:@"search"] && self.search.hasFocus && !self.searchKeyboardDriven && ![configuration[@"searchInHeader"] boolValue] && UIDevice.currentDevice.userInterfaceIdiom == UIUserInterfaceIdiomPhone) {
        self.host.frame = NGFocusedDockFrame(self.host.frame);
    }
    self.host.overrideUserInterfaceStyle = [configuration[@"dark"] boolValue] ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
#endif
    self.host.hidden = ![configuration[@"visible"] boolValue] ||
        (self.keyboardVisible && [configuration[@"presentation"] isEqualToString:@"tabBar"]) ||
        !CGRectIntersectsRect(cssRect, viewport) || cssRect.size.width < 1 || cssRect.size.height < 1;
    self.host.allowsInteraction = !configuration[@"interactive"] || [configuration[@"interactive"] boolValue];
#if TARGET_OS_OSX
    self.host.accessibilityHidden = !self.host.allowsInteraction;
#else
    self.host.userInteractionEnabled = self.host.allowsInteraction;
    self.host.accessibilityElementsHidden = !self.host.allowsInteraction;
#endif
    if (self.host.hidden || !self.host.allowsInteraction) { [self.picker close]; [self.search blur]; }
    if ([configuration[@"presentation"] isEqualToString:@"search"]) { [self applySearch:configuration]; [self applyDim:configuration]; return; }
#if !TARGET_OS_OSX
    if ([configuration[@"presentation"] isEqualToString:@"textArea"]) { [self applyTextArea:configuration]; [self applyDim:configuration]; return; }
    if ([configuration[@"presentation"] isEqualToString:@"textInput"]) { [self applyTextInput:configuration]; [self applyDim:configuration]; return; }
#endif
    if ([configuration[@"presentation"] isEqualToString:@"segmented"]) {
        if (!self.segmentsHost) {
            self.segmentsHost = ng_segments_create((__bridge void *)self, NGSegmentAction);
            if (!self.segmentsHost) return;
            self.segmentsView = (__bridge NGView *)ng_segments_view(self.segmentsHost);
            self.host.segmentsView = self.segmentsView;
#if !TARGET_OS_OSX
            UIViewController *controller = (__bridge UIViewController *)ng_segments_controller(self.segmentsHost);
            UIResponder *parent = self.webview;
            while (parent && ![parent isKindOfClass:UIViewController.class]) parent = parent.nextResponder;
            if (parent) [(UIViewController *)parent addChildViewController:controller];
#endif
            [self.host addSubview:self.segmentsView];
#if !TARGET_OS_OSX
            if (controller.parentViewController) [controller didMoveToParentViewController:controller.parentViewController];
#endif
        }
        self.segmentsView.frame = self.host.bounds;
        NSMutableDictionary<NSString *, NGImage *> *images = [NSMutableDictionary dictionary];
        for (NSDictionary *item in configuration[@"items"]) {
            CGFloat size = [item[@"iconSize"] isKindOfClass:NSNumber.class] ? [item[@"iconSize"] doubleValue] : 16;
            NGImage *image = NGControlImage(item, size);
            if (image) images[item[@"id"]] = image;
        }
        char *json = NGJSON(configuration);
        ng_segments_update(self.segmentsHost, json, (__bridge const void *)images);
        free(json);
        [self applyDim:configuration]; return;
    }
#if !TARGET_OS_OSX
    [self fadeHost:configuration];
    if ([configuration[@"presentation"] isEqualToString:@"tabBar"]) { [self applyTabBar:configuration scale:sy]; return; }
    if ([configuration[@"presentation"] isEqualToString:@"header"] || [configuration[@"presentation"] isEqualToString:@"filterRail"]) { [self applyIntrinsic:configuration header:[configuration[@"presentation"] isEqualToString:@"header"] wasVisible:wasVisible]; [self applyDim:configuration]; return; }
#endif
    [self applyButtons:configuration sx:sx sy:sy headerMaterials:nil animateMaterials:NO];
    [self applyDim:configuration];
}
/** Controls a web sheet dims stay in place under its dim instead of yielding to HTML copies. */
- (void)applyDim:(NSDictionary *)configuration {
#if TARGET_OS_OSX
    (void)configuration;
#else
    NSNumber *progress = configuration[@"dimProgress"];
    CGFloat alpha = progress ? progress.doubleValue : [configuration[@"dimmed"] boolValue] ? 1 : 0;
    for (NSString *itemID in self.buttons) {
        BOOL grouped = !self.headerNavigationController && [self.buttonModels[itemID][@"grouped"] boolValue];
        NGSetVeil(self.buttons[itemID], grouped ? 0 : alpha, !progress);
    }
    for (UIVisualEffectView *group in self.actionGroups.allValues) NGSetVeil(group.contentView, alpha, !progress);
    if (self.search) NGSetVeil(self.search.view, alpha, !progress);
    if (self.textArea) NGSetVeil(self.textArea.glass.contentView, alpha, !progress);
    if (self.segmentsView) NGSetVeil(self.segmentsView, alpha, !progress);
    self.navigationBar.topItem.titleView.alpha = 1 - 0.32 * alpha;
#endif
}
@end

#include "GlassPresentations.m"
#include "GlassSheets.m"
#include "GlassShare.m"
#include "GlassCapture.m"
#include "GlassDates.m"

// Every request consumes its callback context once. Native surfaces retain only weak Rust sinks.
char *native_glass_call(void *view, const char *request, void *context, NGActionCallback action, NGReleaseCallback releaseContext) {
    @autoreleasepool {
        BOOL transferred = NO;
        NGSurface *configuredSurface = nil;
        NSMutableDictionary *registry = nil;
        NSString *configuredID = nil;
        @try {
            if (!NSThread.isMainThread) return NGJSON(@{@"error": @"Native glass requires the main thread"});
            WKWebView *webview = (__bridge WKWebView *)view;
            NSDictionary *message = [NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:request] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
            NSString *operation = message[@"operation"];
            NSDictionary *value = message[@"value"];
            if ([@[@"preparePresentation", @"showPresentation", @"updatePresentation", @"closePresentation", @"framePresentation"] containsObject:operation])
                return NGJSON(NGPresentationCall(webview, operation, value));
            if ([operation isEqualToString:@"tint"]) {
                id light = value[@"light"], dark = value[@"dark"];
                NGWindowTintSet = [light isKindOfClass:NSNumber.class] && [light unsignedIntegerValue] <= 0xffffff;
                NGTintRGB = NGWindowTintSet ? [light unsignedIntegerValue] : NGDefaultTintRGB;
                NGTintDarkRGB = NGWindowTintSet && [dark isKindOfClass:NSNumber.class] && [dark unsignedIntegerValue] <= 0xffffff ? [dark unsignedIntegerValue] : NSNotFound;
#if !TARGET_OS_OSX
                NGTintWindows();
#endif
                return NGJSON(@{@"tinted": @(NGWindowTintSet)});
            }
            if ([operation isEqualToString:@"capabilities"]) {
#if !TARGET_OS_OSX
                NGInstallMenuInteraction(webview);
#endif
                return NGJSON(NGCapabilities());
            }
#if !TARGET_OS_OSX
            if ([operation isEqualToString:@"cancelMenuGesture"]) {
                WKWebView *target = NGPresentationWebView(webview, value[@"presentationId"]);
                if (target) NGCancelMenuGesture(target, [value[@"id"] unsignedLongLongValue]);
                return NGJSON(@{});
            }
#endif
            if ([operation isEqualToString:@"focus"]) {
                WKWebView *target = NGPresentationWebView(webview, value[@"presentationId"]);
                if (!target) return NGJSON(@{@"error": @"Native presentation is unavailable"});
                NSData *data = [NSJSONSerialization dataWithJSONObject:@[value[@"id"]] options:0 error:nil];
                NSString *encoded = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
#if TARGET_OS_OSX
                [target.window makeFirstResponder:target];
#else
                // A native control's tap leaves the webview without first responder; WebKit then
                // focuses the element without raising the keyboard.
                [target becomeFirstResponder];
#endif
                // The page lays itself out above the keyboard; scrolling to the field would jump it first.
                [target evaluateJavaScript:[NSString stringWithFormat:@"document.getElementById((%@)[0])?.focus({preventScroll: true})", encoded] completionHandler:nil];
                return NGJSON(@{@"requested": @YES});
            }
            registry = objc_getAssociatedObject(webview, &registryKey);
            if ([operation isEqualToString:@"focusControl"]) {
                NGSurface *surface = registry[value[@"id"]];
                NSString *presentation = surface.configuration[@"presentation"];
                BOOL textSurface = [presentation isEqual:@"search"] || [presentation isEqual:@"textInput"];
                if (surface.search && ([surface.headerSearchID isEqual:value[@"itemId"]] || (textSurface && [surface.configuration[@"items"][0][@"id"] isEqual:value[@"itemId"]])) && !surface.host.hidden && surface.host.allowsInteraction && surface.search.field.enabled) {
                    [surface.search focus];
#if TARGET_OS_OSX
                    [surface.search.field selectText:nil];
#else
                    [surface.search.field selectAll:nil];
#endif
                    return NGJSON(@{@"requested": @YES});
                }
#if !TARGET_OS_OSX
                if (surface.textArea && [surface.configuration[@"items"][0][@"id"] isEqual:value[@"itemId"]] && !surface.host.hidden && surface.host.allowsInteraction && !surface.textArea.locked) {
                    [surface.textArea focus];
                    return NGJSON(@{@"requested": @YES});
                }
#endif
                NGButton *button = surface.buttons[value[@"itemId"]];
                if (!button || surface.host.hidden || !surface.host.allowsInteraction || !button.enabled) return NGJSON(@{@"error": @"Native focus target is unavailable"});
#if TARGET_OS_OSX
                if (![webview.window makeFirstResponder:button]) return NGJSON(@{@"error": @"Native control could not accept keyboard focus"});
#else
                UIFocusSystem *system = [UIFocusSystem focusSystemForEnvironment:button];
                if (!system) return NGJSON(@{@"error": @"Keyboard focus interaction is unavailable"});
                [system requestFocusUpdateToEnvironment:button]; [system updateFocusIfNeeded];
#endif
                return NGJSON(@{@"requested": @YES});
            }
            if ([operation isEqualToString:@"openPicker"]) {
                NGSurface *surface = registry[value[@"id"]];
                NGButton *button = surface.buttons[value[@"itemId"]];
                BOOL hasPicker = NO;
                for (NSDictionary *item in surface.configuration[@"items"]) if ([item[@"id"] isEqual:value[@"itemId"]] && [item[@"picker"] isKindOfClass:NSDictionary.class]) hasPicker = YES;
                if (!button || surface.host.hidden || !surface.host.allowsInteraction || !button.enabled || !hasPicker) return NGJSON(@{@"error": @"Native picker target is unavailable"});
#if !TARGET_OS_OSX
                UIBarButtonItem *barItem = surface.headerItems[value[@"itemId"]];
                // UIKit opens a bar item's menu only from a touch or the keyboard: there is no call.
                if (barItem.menu && !barItem.customView) return NGJSON(@{@"error": @"Native picker opens from its header item"});
                if (@available(iOS 17.4, *)) {
                    if (button.menu) {
                        [surface activate:value[@"itemId"]];
                        return NGJSON(@{@"requested": @YES});
                    }
                }
#endif
                if (!surface.picker) [surface activate:value[@"itemId"]];
                if (!surface.picker) return NGJSON(@{@"error": @"Native picker could not be presented"});
                return NGJSON(@{@"requested": @YES});
            }
            if ([operation isEqualToString:@"remove"]) {
                NGSurface *surface = registry[value[@"id"]]; [surface dispose]; [registry removeObjectForKey:value[@"id"]];
                return NGJSON(@{@"removed": @YES});
            }
            if (!NGAvailable()) return NGJSON(@{@"error": @"Native glass controls require macOS/iOS 26"});
            BOOL tabs = [value[@"presentation"] isEqualToString:@"tabBar"];
#if TARGET_OS_OSX
            if (tabs) return NGJSON(@{@"error": @"Tab bars are supported only on iOS"});
#endif
            if (![operation isEqualToString:@"set"] || !webview.superview) return NGJSON(@{@"error": @"Native glass has no attached webview"});
            WKWebView *target = NGPresentationWebView(webview, value[@"presentationId"]);
            if (!target || !target.superview) return NGJSON(@{@"error": @"Native presentation is unavailable"});
            if (!registry) { registry = [NSMutableDictionary new]; objc_setAssociatedObject(webview, &registryKey, registry, OBJC_ASSOCIATION_RETAIN_NONATOMIC); }
            NGApplyTint(value[@"tint"]);
            NSString *surfaceID = value[@"id"]; configuredID = surfaceID;
            NGSurface *surface = registry[surfaceID];
            if (surface && ![surface.configuration[@"presentation"] isEqual:value[@"presentation"]]) { [surface dispose]; [registry removeObjectForKey:surfaceID]; surface = nil; }
            if (!surface) {
                surface = [NGSurface new]; registry[surfaceID] = surface;
            }
            surface.registryWebview = webview;
            if (surface.webview != target || surface.clip.superview != target.superview) {
                surface.webview = target;
#if TARGET_OS_OSX
                [target.superview addSubview:surface.clip positioned:NSWindowAbove relativeTo:target];
#else
                [target.superview insertSubview:surface.clip aboveSubview:target];
#endif
            }
            configuredSurface = surface;
            if (surface.context && surface.releaseContext) surface.releaseContext(surface.context);
            surface.context = context; surface.action = action; surface.releaseContext = releaseContext; transferred = YES;
#if !TARGET_OS_OSX
            if ([value[@"edgeSwipeEpoch"] isKindOfClass:NSString.class] ||
                [value[@"dragEpoch"] isKindOfClass:NSString.class]) NGInstallEdgeAdapter(webview);
#endif
            [surface apply:value];
            // A set can be delivered after a newer movement: keep the newest position.
            unsigned long long sequence = [value[@"sequence"] unsignedLongLongValue];
            if (sequence && sequence < surface.sequence && surface.latestMove) [surface move:surface.latestMove];
            else if (sequence > surface.sequence) surface.sequence = sequence;
            if (tabs && !surface.host.hidden && surface.bottomInset <= 0) {
                [surface dispose]; [registry removeObjectForKey:surfaceID];
                return NGJSON(@{@"error": @"System tab bar layout is not ready"});
            }
            NSMutableDictionary *response = [NGCapabilities() mutableCopy]; response[@"bottomInset"] = @(surface.bottomInset);
#if !TARGET_OS_OSX
            // A new owner of a laid-out tab bar learns the platter now: no layout event follows.
            if (tabs && surface.platterHeight > 0) {
                response[@"platterHeight"] = @(surface.platterHeight); response[@"platterBottom"] = @(surface.platterBottom);
                response[@"platterLeft"] = @(surface.platterLeft); response[@"platterWidth"] = @(surface.platterWidth);
            }
#endif
            return NGJSON(response);
        } @catch (NSException *exception) {
            if (configuredSurface) { [configuredSurface dispose]; if (configuredID) [registry removeObjectForKey:configuredID]; }
            return NGJSON(@{@"error": @"Native glass could not configure the surface"});
        } @finally { if (!transferred) releaseContext(context); }
    }
}
void native_glass_free(char *response) { free(response); }
// Fire-and-forget translation of an applied surface; stale generations and orders are ignored.
void native_glass_move(void *view, const char *request) {
    @autoreleasepool {
        @try {
            if (!NSThread.isMainThread || !request) return;
            WKWebView *webview = (__bridge WKWebView *)view;
            NSDictionary *value = [NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:request] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
            if (![value isKindOfClass:NSDictionary.class]) return;
            NSMutableDictionary *registry = objc_getAssociatedObject(webview, &registryKey);
            NGSurface *surface = registry[value[@"id"]];
            if (!surface || !surface.webview.superview) return;
            if (value[@"segmentPosition"]) {
                BOOL between = [value[@"segmentPosition"] isKindOfClass:NSNumber.class];
                if (surface.segmentsHost) ng_segments_follow(surface.segmentsHost, (__bridge void *)surface.webview);
                if (surface.segmentsHost) ng_segments_position(surface.segmentsHost, between ? [value[@"segmentPosition"] doubleValue] : NAN);
                return;
            }
            if ([value[@"generation"] unsignedLongLongValue] != [surface.configuration[@"generation"] unsignedLongLongValue]) return;
            unsigned long long sequence = [value[@"sequence"] unsignedLongLongValue];
            if (sequence <= surface.sequence) return;
            surface.sequence = sequence;
            surface.latestMove = value;
            [surface move:value];
        } @catch (NSException *exception) {
        }
    }
}
void native_glass_reset(void *view) {
    WKWebView *webview = (__bridge WKWebView *)view;
    NSMutableDictionary *registry = objc_getAssociatedObject(webview, &registryKey);
    for (NGSurface *surface in registry.allValues) [surface dispose];
    objc_setAssociatedObject(webview, &registryKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    NGResetPresentations(webview);
#if !TARGET_OS_OSX
    NGResetMenuInteraction(webview);
    NGEdgeAdapter *adapter = objc_getAssociatedObject(webview, &edgeAdapterKey);
    [adapter.recognizer.view removeGestureRecognizer:adapter.recognizer];
    objc_setAssociatedObject(webview, &edgeAdapterKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    objc_setAssociatedObject(webview, &tabAnimationAssetsKey, nil, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
#endif
}
