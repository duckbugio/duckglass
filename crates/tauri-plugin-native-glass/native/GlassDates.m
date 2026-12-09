// The system date picker for a web date field, in the app's language. Included by GlassBridge.m.
//
// WebKit draws `<input type="date">` and its picker in the device's language whatever the page's
// `lang` says, so an app in Russian on an English iPhone showed "1 Dec 2026". This picker takes
// the app's locale from the request instead.
typedef void (*NGDateCallback)(void *, const char *);

/** The Gregorian calendar of `locale` (its first weekday) at UTC, so a day never shifts. */
static NSCalendar *NGDateCalendar(NSLocale *locale) {
    NSCalendar *calendar = [[NSCalendar alloc] initWithCalendarIdentifier:NSCalendarIdentifierGregorian];
    calendar.locale = locale;
    calendar.timeZone = [NSTimeZone timeZoneForSecondsFromGMT:0];
    NSCalendar *regional = [locale objectForKey:NSLocaleCalendar];
    if ([regional isKindOfClass:NSCalendar.class]) calendar.firstWeekday = regional.firstWeekday;
    return calendar;
}

/** `YYYY-MM-DD` as midnight UTC in `calendar`; nil for anything else. */
static NSDate *NGDateFromDay(id value, NSCalendar *calendar) {
    if (![value isKindOfClass:NSString.class] || [value length] != 10) return nil;
    NSArray<NSString *> *parts = [value componentsSeparatedByString:@"-"];
    if (parts.count != 3) return nil;
    NSDateComponents *components = [NSDateComponents new];
    components.year = parts[0].integerValue; components.month = parts[1].integerValue; components.day = parts[2].integerValue;
    if (components.year < 1 || components.month < 1 || components.month > 12 || components.day < 1 || components.day > 31) return nil;
    return [calendar dateFromComponents:components];
}

static NSString *NGDayFromDate(NSDate *date, NSCalendar *calendar) {
    NSDateComponents *components = [calendar components:NSCalendarUnitYear | NSCalendarUnitMonth | NSCalendarUnitDay fromDate:date];
    return [NSString stringWithFormat:@"%04ld-%02ld-%02ld", (long)components.year, (long)components.month, (long)components.day];
}

/** One picker: the chosen day when it closes, `cleared`, or `cancelled` when nothing changed. */
@interface NGDatePopover : NSObject
@property(nonatomic, strong) NSCalendar *calendar;
@property(nonatomic, copy) NSString *initial;
@property(nonatomic, copy) NSString *chosen;
@property(nonatomic, copy) void (^answer)(NSDictionary *value);
@end
@implementation NGDatePopover
- (void)finish:(NSString *)result {
    void (^reply)(NSDictionary *) = self.answer;
    self.answer = nil;
    if (reply) reply(@{@"result": result});
}
/** Closing keeps the last day the person chose; the same day or none is a cancel. */
- (void)closed {
    [self finish:self.chosen && ![self.chosen isEqualToString:self.initial ?: @""] ? self.chosen : @"cancelled"];
}
- (void)dealloc { [self closed]; }
@end

#if TARGET_OS_OSX
@interface NGDatePopoverController : NSViewController <NSPopoverDelegate>
@property(nonatomic, strong) NGDatePopover *state;
@property(nonatomic, strong) NSDatePicker *picker;
@property(nonatomic, copy) NSString *clearTitle;
@property(nonatomic, weak) NSPopover *popover;
@end
@implementation NGDatePopoverController
- (void)loadView {
    NSStackView *stack = [NSStackView stackViewWithViews:@[self.picker]];
    stack.orientation = NSUserInterfaceLayoutOrientationVertical;
    stack.alignment = NSLayoutAttributeCenterX;
    stack.spacing = 8;
    stack.edgeInsets = NSEdgeInsetsMake(10, 10, 10, 10);
    if (self.clearTitle.length) {
        NSButton *clear = [NSButton buttonWithTitle:self.clearTitle target:self action:@selector(clear)];
        clear.bezelStyle = NSBezelStyleRounded;
        [stack addArrangedSubview:clear];
    }
    self.view = stack;
    self.preferredContentSize = stack.fittingSize;
}
- (void)picked:(NSDatePicker *)picker { self.state.chosen = NGDayFromDate(picker.dateValue, self.state.calendar); }
- (void)clear { [self.state finish:@"cleared"]; [self.popover close]; }
- (void)popoverDidClose:(NSNotification *)notification { (void)notification; [self.state closed]; }
@end
static char NGDatePopoverKey;
#else
@interface NGDatePopoverController : UIViewController <UIPopoverPresentationControllerDelegate>
@property(nonatomic, strong) NGDatePopover *state;
@property(nonatomic, strong) UIDatePicker *picker;
@property(nonatomic, copy) NSString *clearTitle;
@end
@implementation NGDatePopoverController
- (void)viewDidLoad {
    [super viewDidLoad];
    // The app accent (setTint, light and dark) for today and the month chevron, or the plugin's
    // default accent when the app set none, never the system blue. iOS 27 fills the chosen day
    // with the label colour whatever the tint (UICalendarView too), and the glass popover draws
    // Clear and the arrows in it as well; there is no API for either.
    self.view.tintColor = NGWindowTint() ?: NGBrandColor();
    UIStackView *stack = [[UIStackView alloc] initWithArrangedSubviews:@[self.picker]];
    stack.axis = UILayoutConstraintAxisVertical;
    stack.alignment = UIStackViewAlignmentFill;
    stack.spacing = 4;
    stack.layoutMarginsRelativeArrangement = YES;
    stack.directionalLayoutMargins = NSDirectionalEdgeInsetsMake(8, 8, 8, 8);
    if (self.clearTitle.length) {
        UIButtonConfiguration *configuration = UIButtonConfiguration.plainButtonConfiguration;
        configuration.title = self.clearTitle;
        UIButton *clear = [UIButton buttonWithConfiguration:configuration primaryAction:nil];
        [clear addTarget:self action:@selector(clear) forControlEvents:UIControlEventPrimaryActionTriggered];
        [stack addArrangedSubview:clear];
    }
    stack.translatesAutoresizingMaskIntoConstraints = NO;
    [self.view addSubview:stack];
    [NSLayoutConstraint activateConstraints:@[
        [stack.topAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.topAnchor],
        [stack.leadingAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.leadingAnchor],
        [stack.trailingAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.trailingAnchor],
        [stack.bottomAnchor constraintLessThanOrEqualToAnchor:self.view.safeAreaLayoutGuide.bottomAnchor],
    ]];
    CGSize size = [stack systemLayoutSizeFittingSize:CGSizeMake(340, 0) withHorizontalFittingPriority:UILayoutPriorityRequired verticalFittingPriority:UILayoutPriorityFittingSizeLevel];
    self.preferredContentSize = CGSizeMake(340, ceil(size.height));
}
- (void)picked:(UIDatePicker *)picker { self.state.chosen = NGDayFromDate(picker.date, self.state.calendar); }
- (void)clear {
    [self.state finish:@"cleared"];
    [self dismissViewControllerAnimated:YES completion:nil];
}
// A popover on the phone too, as the system's compact date picker shows it.
- (UIModalPresentationStyle)adaptivePresentationStyleForPresentationController:(UIPresentationController *)controller traitCollection:(UITraitCollection *)traits {
    (void)controller; (void)traits;
    return UIModalPresentationNone;
}
- (void)presentationControllerDidDismiss:(UIPresentationController *)controller { (void)controller; [self.state closed]; }
@end
#endif

/**
 * Shows the system calendar for `value` (`YYYY-MM-DD` or null) in `locale` (BCP 47), anchored
 * under the field in the webview's CSS coordinates, and calls `done` once with `{result}`: the
 * chosen `YYYY-MM-DD`, `cleared` or `cancelled`; or `{error}`.
 */
void native_glass_pick_date(void *view, const char *request, void *context, NGDateCallback done) {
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
            if (![value isKindOfClass:NSDictionary.class]) { answer(@{@"error": @"Invalid date request"}); return; }
            webview = NGPresentationWebView(webview, value[@"presentationId"]);
            if (!webview.window) { answer(@{@"error": @"Native date picker has nothing to present from"}); return; }
            NSString *identifier = [value[@"locale"] isKindOfClass:NSString.class] ? value[@"locale"] : @"";
            NSLocale *locale = identifier.length ? [NSLocale localeWithLocaleIdentifier:[NSLocale canonicalLocaleIdentifierFromString:identifier]] : NSLocale.currentLocale;
            NGDatePopover *state = [NGDatePopover new];
            state.calendar = NGDateCalendar(locale);
            state.initial = [value[@"value"] isKindOfClass:NSString.class] ? value[@"value"] : nil;
            state.answer = answer;
            NSDate *initial = NGDateFromDay(state.initial, state.calendar);
            if (!initial) {
                // An empty field opens on today (the device's day), at UTC midnight like every other day.
                NSCalendar *local = [[NSCalendar alloc] initWithCalendarIdentifier:NSCalendarIdentifierGregorian];
                initial = NGDateFromDay(NGDayFromDate(NSDate.date, local), state.calendar);
            }
            NSString *label = [value[@"label"] isKindOfClass:NSString.class] ? value[@"label"] : nil;
            NSString *clearTitle = [value[@"clearTitle"] isKindOfClass:NSString.class] ? value[@"clearTitle"] : nil;
            CGRect viewport = NGRect(value[@"viewport"]);
            CGRect anchor = [value[@"anchor"] isKindOfClass:NSDictionary.class]
                ? NGWebViewRect(webview, NGRect(value[@"anchor"]), viewport)
                : CGRectMake(CGRectGetMidX(webview.bounds), CGRectGetMidY(webview.bounds), 0, 0);
            NGDatePopoverController *controller = [NGDatePopoverController new];
            controller.state = state;
            controller.clearTitle = clearTitle;
#if TARGET_OS_OSX
            NSDatePicker *picker = [NSDatePicker new];
            picker.datePickerStyle = NSDatePickerStyleClockAndCalendar;
            picker.datePickerElements = NSDatePickerElementFlagYearMonthDay;
            picker.bezeled = NO; picker.bordered = NO; picker.drawsBackground = NO;
            picker.locale = locale; picker.calendar = state.calendar; picker.timeZone = state.calendar.timeZone;
            picker.dateValue = initial;
            picker.target = controller; picker.action = @selector(picked:);
            if (label.length) picker.accessibilityLabel = label;
            controller.picker = picker;
            NSPopover *popover = [NSPopover new];
            popover.behavior = NSPopoverBehaviorTransient;
            popover.contentViewController = controller;
            popover.delegate = controller;
            controller.popover = popover;
            // The popover lives until it closes or the next date picker from this webview.
            objc_setAssociatedObject(webview, &NGDatePopoverKey, popover, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
            [popover showRelativeToRect:anchor ofView:webview preferredEdge:webview.isFlipped ? NSRectEdgeMaxY : NSRectEdgeMinY];
#else
            UIViewController *presenter = NGSheetPresenter(webview);
            if (!presenter) { answer(@{@"error": @"Native date picker has nothing to present from"}); return; }
            UIDatePicker *picker = [UIDatePicker new];
            picker.datePickerMode = UIDatePickerModeDate;
            picker.preferredDatePickerStyle = UIDatePickerStyleInline;
            picker.locale = locale; picker.calendar = state.calendar; picker.timeZone = state.calendar.timeZone;
            picker.date = initial;
            [picker addTarget:controller action:@selector(picked:) forControlEvents:UIControlEventValueChanged];
            if (label.length) picker.accessibilityLabel = label;
            controller.picker = picker;
            controller.modalPresentationStyle = UIModalPresentationPopover;
            controller.overrideUserInterfaceStyle = webview.traitCollection.userInterfaceStyle;
            UIPopoverPresentationController *popover = controller.popoverPresentationController;
            popover.sourceView = webview;
            popover.sourceRect = anchor;
            popover.permittedArrowDirections = UIPopoverArrowDirectionUp | UIPopoverArrowDirectionDown;
            popover.delegate = controller;
            [presenter presentViewController:controller animated:YES completion:nil];
#endif
        } @catch (NSException *exception) {
            (void)exception;
            answer(@{@"error": @"Native date picker could not be presented"});
        }
    }
}
