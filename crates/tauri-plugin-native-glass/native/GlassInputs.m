// Included by GlassBridge.m: public AppKit/UIKit controls, no web content in the popover.
static NSString *NGString(id value) { return [value isKindOfClass:NSString.class] ? value : @""; }

static NSData *NGPickerImageData(id value) {
    NSString *url = NGString(value);
    if (url.length > 131072 || ![url hasPrefix:@"data:image/png;base64,"]) return nil;
    NSData *data = [[NSData alloc] initWithBase64EncodedString:[url substringFromIndex:22] options:0];
    const unsigned char *bytes = data.bytes;
    if (data.length < 33 || memcmp(bytes, "\x89PNG\r\n\x1a\n\0\0\0\rIHDR", 16)) return nil;
    uint32_t width = ((uint32_t)bytes[16] << 24) | ((uint32_t)bytes[17] << 16) | ((uint32_t)bytes[18] << 8) | bytes[19];
    uint32_t height = ((uint32_t)bytes[20] << 24) | ((uint32_t)bytes[21] << 16) | ((uint32_t)bytes[22] << 8) | bytes[23];
    return width && width <= 256 && height && height <= 256 ? data : nil;
}

// Rows are configured again on every reload and while scrolling: decode each artwork once.
static NGImage *NGPickerImage(id value) {
    static NSCache *images; static dispatch_once_t once;
    dispatch_once(&once, ^{ images = [NSCache new]; images.countLimit = 256; });
    NSString *url = NGString(value);
    if (!url.length) return nil;
    NGImage *image = [images objectForKey:url];
    if (!image) {
        NSData *data = NGPickerImageData(url);
#if TARGET_OS_OSX
        image = data ? [[NSImage alloc] initWithData:data] : nil;
#else
        image = data ? [UIImage imageWithData:data] : nil;
#endif
        if (image) [images setObject:image forKey:url];
    }
    return image;
}

#if TARGET_OS_OSX
static const CGFloat NGGlassSearchFieldInset = 8;

@interface NGSearchFieldCell : NSSearchFieldCell
@property(nonatomic, weak) NSButton *collapsedButton;
@end
@implementation NGSearchFieldCell
- (NSRect)searchButtonRectForBounds:(NSRect)bounds {
    NSRect rect = [super searchButtonRectForBounds:bounds];
    if (self.isBordered) return rect;
    rect.origin.y = NSMidY(bounds) - NSHeight(rect) / 2;
    NSButton *trigger = self.collapsedButton;
    if (!trigger) return rect;
    if (!trigger.superview || !self.controlView || NSIsEmptyRect(trigger.bounds)) return rect;

    // The circle and the field use different cells to lay out the same image.
    NSRect triggerImage = [trigger.cell imageRectForBounds:trigger.bounds];
    NSRect fieldImage = [self.searchButtonCell imageRectForBounds:rect];
    if (NSIsEmptyRect(triggerImage)) triggerImage = trigger.bounds;
    if (NSIsEmptyRect(fieldImage)) fieldImage = rect;
    NSPoint center = [self.controlView convertPoint:NSMakePoint(NSMidX(triggerImage), NSMidY(triggerImage))
                                           fromView:trigger];
    rect.origin.x += center.x - NSMidX(fieldImage);
    rect.origin.y += center.y - NSMidY(fieldImage);
    return rect;
}
- (NSRect)drawingRectForBounds:(NSRect)bounds {
    NSRect rect = [super drawingRectForBounds:bounds];
    if (!self.isBordered && self.font) {
        rect.size.height = MIN(NSHeight(bounds), ceil(self.font.ascender - self.font.descender + self.font.leading));
        rect.origin.y = NSMidY(bounds) - NSHeight(rect) / 2;
    }
    return rect;
}
- (NSRect)searchTextRectForBounds:(NSRect)bounds {
    NSRect text = [super searchTextRectForBounds:bounds];
    NSRect searchButton = [self searchButtonRectForBounds:bounds];
    if (self.controlView.userInterfaceLayoutDirection == NSUserInterfaceLayoutDirectionRightToLeft) {
        text.size.width = MAX(0, NSMinX(searchButton) - 8 - NSMinX(text));
    } else {
        CGFloat leading = NSMaxX(searchButton) + 8;
        text.size.width = MAX(0, NSMaxX(text) - leading); text.origin.x = leading;
    }
    if (!self.isBordered && self.font) {
        text.size.height = MIN(NSHeight(bounds), ceil(self.font.ascender - self.font.descender + self.font.leading));
        text.origin.y = NSMidY(bounds) - NSHeight(text) / 2;
    }
    return text;
}
// Borderless AppKit fields otherwise position the shared editor over the search icon.
- (void)selectWithFrame:(NSRect)rect inView:(NSView *)view editor:(NSText *)editor delegate:(id)delegate start:(NSInteger)start length:(NSInteger)length {
    if (!self.isBordered) rect = [self searchTextRectForBounds:rect];
    rect.size.width = MAX(0, rect.size.width);
    [super selectWithFrame:rect inView:view editor:editor delegate:delegate start:start length:length];
}
- (void)editWithFrame:(NSRect)rect inView:(NSView *)view editor:(NSText *)editor delegate:(id)delegate event:(NSEvent *)event {
    if (!self.isBordered) rect = [self searchTextRectForBounds:rect];
    rect.size.width = MAX(0, rect.size.width);
    [super editWithFrame:rect inView:view editor:editor delegate:delegate event:event];
}
@end
@interface NGSearchField : NSSearchField
@property(nonatomic, copy) void (^receivedFocus)(void);
@property(nonatomic, weak) NSView *focusOutlineView;
@end
@implementation NGSearchField
+ (Class)cellClass { return NGSearchFieldCell.class; }
- (NSRect)focusRingMaskBounds {
    NSView *outline = self.focusOutlineView;
    return outline ? [self convertRect:outline.bounds fromView:outline] : [super focusRingMaskBounds];
}
- (void)drawFocusRingMask {
    if (!self.focusOutlineView) { [super drawFocusRingMask]; return; }
    NSRect rect = self.focusRingMaskBounds;
    CGFloat radius = MIN(NSWidth(rect), NSHeight(rect)) / 2;
    [[NSBezierPath bezierPathWithRoundedRect:rect xRadius:radius yRadius:radius] fill];
}
- (BOOL)becomeFirstResponder {
    BOOL accepted = [super becomeFirstResponder];
    if (accepted && self.receivedFocus) self.receivedFocus();
    return accepted;
}
- (void)mouseDown:(NSEvent *)event {
    [super mouseDown:event];
    if (self.currentEditor && self.receivedFocus) self.receivedFocus();
}
@end
#endif

#if !TARGET_OS_OSX
@interface NGGlassSearchField : UITextField
@end
@implementation NGGlassSearchField
- (BOOL)pointInside:(CGPoint)point withEvent:(UIEvent *)event {
    (void)event;
    return CGRectContainsPoint(CGRectInset(self.bounds, -6, 0), point);
}
- (CGRect)leftViewRectForBounds:(CGRect)bounds {
    CGRect rect = [super leftViewRectForBounds:bounds];
    if (CGRectGetWidth(bounds) <= CGRectGetHeight(bounds)) rect.origin.x = (CGRectGetWidth(bounds) - CGRectGetWidth(rect)) / 2;
    else rect.origin.x = 6;
    rect.origin.y = CGRectGetMidY(bounds) - CGRectGetHeight(rect) / 2;
    return rect;
}
- (CGRect)textRectForBounds:(CGRect)bounds {
    CGRect rect = [super textRectForBounds:bounds];
    CGFloat leading = CGRectGetMaxX([self leftViewRectForBounds:bounds]) + 8;
    CGFloat offset = MAX(0, leading - CGRectGetMinX(rect));
    rect.origin.x += offset; rect.size.width = MAX(0, rect.size.width - offset - 6);
    return rect;
}
- (CGRect)editingRectForBounds:(CGRect)bounds { return [self textRectForBounds:bounds]; }
@end
#endif

@interface NGSearch : NSObject
#if TARGET_OS_OSX
<NSSearchFieldDelegate>
@property(nonatomic, strong) NSSearchField *field;
#else
<UITextFieldDelegate, UISearchBarDelegate, UISearchControllerDelegate>
@property(nonatomic, strong) UITextField *field;
@property(nonatomic, strong) UISearchController *searchController;
@property(nonatomic) BOOL pendingSystemSearchFocus;
@property(nonatomic) BOOL systemSearchDismissing;
@property(nonatomic, copy) void (^systemSearchDismissalChanged)(BOOL);
@property(nonatomic, copy) NSString *modelPlaceholder;
@property(nonatomic) NSUInteger maximumLength;
#endif
@property(nonatomic, strong) NGView *view;
@property(nonatomic, strong) NGButton *collapsedButton;
@property(nonatomic, strong) NGView *editingView;
#if !TARGET_OS_OSX
@property(nonatomic, strong) UIButton *cancelButton;
@property(nonatomic) BOOL persistentGlass;
@property(nonatomic) BOOL sharedRestMaterial;
#endif
@property(nonatomic, copy) NSString *modelValue;
@property(nonatomic) BOOL hasFocus;
@property(nonatomic) uint64_t nativeEditRevision;
@property(nonatomic, copy) void (^changed)(NSString *);
@property(nonatomic, copy) void (^focused)(BOOL);
@property(nonatomic, copy) void (^cancelled)(void);
@property(nonatomic, copy) void (^navigate)(void);
@property(nonatomic, copy) void (^submitted)(void);
- (instancetype)initWithGlass:(BOOL)glass;
- (void)apply:(NSDictionary *)model;
- (void)focus;
- (void)blur;
- (void)cancelQuery;
- (void)reportFocus:(BOOL)focused;
- (void)layoutInFrame:(CGRect)frame;
#if !TARGET_OS_OSX
- (instancetype)initWithSearchController:(UISearchController *)controller;
- (instancetype)initWithTextInput;
- (void)morphInFrame:(CGRect)frame;
- (void)layoutSearchControls;
#endif
@end
#if !TARGET_OS_OSX
// UIKit's search field draws its prompt in the secondary label colour; a plain text field's
// placeholder colour is far paler, and on glass over dark content it nearly vanishes.
// Only the glass field takes it: the system search fields and plain inputs keep their own.
static void NGSetSearchPlaceholder(UITextField *field, NSString *placeholder, BOOL glass) {
    placeholder = placeholder ?: @"";
    if (!glass) { if (![field.placeholder isEqualToString:placeholder]) field.placeholder = placeholder; return; }
    if ([field.attributedPlaceholder.string isEqualToString:placeholder]) return;
    field.attributedPlaceholder = [[NSAttributedString alloc] initWithString:placeholder
        attributes:@{NSForegroundColorAttributeName: UIColor.secondaryLabelColor}];
}
#endif

@implementation NGSearch
- (instancetype)initWithGlass:(BOOL)glass {
    if (!(self = [super init])) return nil;
#if TARGET_OS_OSX
    NGSearchField *field = [[NGSearchField alloc] initWithFrame:NSMakeRect(0, 0, 240, 36)];
    __weak NGSearch *weakSelf = self;
    field.receivedFocus = ^{ [weakSelf reportFocus:YES]; };
    self.field = field;
    self.field.delegate = self;
    self.field.sendsSearchStringImmediately = YES;
    self.field.sendsWholeSearchString = NO;
    self.field.font = [NSFont systemFontOfSize:14 weight:NSFontWeightMedium];
    if (glass) {
        if (@available(macOS 26.0, *)) {
            NSGlassEffectView *effect = [NSGlassEffectView new];
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 270000
            if (@available(macOS 27.0, *)) effect.effectIsInteractive = YES;
#endif
            field.focusOutlineView = effect;
            NSView *content = [NSView new]; effect.contentView = content;
            self.field.bordered = NO; self.field.drawsBackground = NO;
            self.field.translatesAutoresizingMaskIntoConstraints = NO;
            [content addSubview:self.field];
            [NSLayoutConstraint activateConstraints:@[
                [self.field.leadingAnchor constraintEqualToAnchor:content.leadingAnchor constant:NGGlassSearchFieldInset],
                [self.field.trailingAnchor constraintEqualToAnchor:content.trailingAnchor constant:-NGGlassSearchFieldInset],
                [self.field.centerYAnchor constraintEqualToAnchor:content.centerYAnchor],
                [self.field.heightAnchor constraintEqualToConstant:MAX(22, self.field.fittingSize.height)]]];
            self.editingView = effect;
            NGGlassButton *trigger = [[NGGlassButton alloc] initWithFrame:NSZeroRect];
            trigger.bordered = YES; trigger.bezelStyle = NSBezelStyleGlass;
            trigger.borderShape = NSControlBorderShapeCircle; trigger.tintProminence = NSTintProminenceNone;
            trigger.controlSize = NSControlSizeLarge; trigger.imagePosition = NSImageOnly;
            trigger.image = [[NSImage imageWithSystemSymbolName:@"magnifyingglass" accessibilityDescription:nil] imageWithSymbolConfiguration:[NSImageSymbolConfiguration configurationWithPointSize:16 weight:NSFontWeightRegular]];
            NGSearchFieldCell *cell = (NGSearchFieldCell *)field.cell;
            cell.searchButtonCell.image = trigger.image;
            cell.collapsedButton = trigger;
            trigger.target = self; trigger.action = @selector(activateSearch:);
            self.collapsedButton = trigger;
            self.view = [NSView new]; [self.view addSubview:effect]; [self.view addSubview:trigger];
        }
    }
#else
    self.field = glass ? [[NGGlassSearchField alloc] initWithFrame:CGRectMake(0, 0, 240, 36)] : [[UISearchTextField alloc] initWithFrame:CGRectMake(0, 0, 240, 36)];
    if (glass) {
        self.field.accessibilityTraits |= UIAccessibilityTraitSearchField;
        UIImageSymbolConfiguration *symbol = [UIImageSymbolConfiguration configurationWithPointSize:16 weight:UIImageSymbolWeightRegular];
        UIImageView *icon = [[UIImageView alloc] initWithImage:[UIImage systemImageNamed:@"magnifyingglass" withConfiguration:symbol]];
        icon.frame = CGRectMake(0, 0, 20, 20); icon.contentMode = UIViewContentModeCenter;
        icon.tintColor = UIColor.labelColor; icon.isAccessibilityElement = NO;
        self.field.leftView = icon; self.field.leftViewMode = UITextFieldViewModeAlways;
    }
    self.field.delegate = self;
    // A system search field's text: Body (17pt by default), following Dynamic Type.
    self.field.font = [UIFont preferredFontForTextStyle:UIFontTextStyleBody];
    self.field.adjustsFontForContentSizeCategory = YES;
    self.field.clearButtonMode = UITextFieldViewModeWhileEditing;
    self.field.returnKeyType = UIReturnKeySearch;
    self.field.autocorrectionType = UITextAutocorrectionTypeNo;
    self.field.autocapitalizationType = UITextAutocapitalizationTypeNone;
    [self.field addTarget:self action:@selector(textChanged:) forControlEvents:UIControlEventEditingChanged];
    if (glass) {
        if (@available(iOS 26.0, *)) {
            UIGlassEffect *glassEffect = [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];
            glassEffect.interactive = YES;
            UIVisualEffectView *effect = [[UIVisualEffectView alloc] initWithEffect:glassEffect];
            effect.clipsToBounds = YES;
            self.field.borderStyle = UITextBorderStyleNone;
            self.field.background = nil;
            self.field.disabledBackground = nil;
            self.field.backgroundColor = UIColor.clearColor;
            self.field.contentVerticalAlignment = UIControlContentVerticalAlignmentCenter;
            self.field.translatesAutoresizingMaskIntoConstraints = NO;
            [effect.contentView addSubview:self.field];
            [NSLayoutConstraint activateConstraints:@[
                [self.field.leadingAnchor constraintEqualToAnchor:effect.contentView.leadingAnchor constant:6],
                [self.field.trailingAnchor constraintEqualToAnchor:effect.contentView.trailingAnchor constant:-6],
                [self.field.topAnchor constraintEqualToAnchor:effect.contentView.topAnchor],
                [self.field.bottomAnchor constraintEqualToAnchor:effect.contentView.bottomAnchor]]];
            self.editingView = effect;
            UIButton *trigger = [UIButton buttonWithType:UIButtonTypeSystem];
            UIButtonConfiguration *style = [UIButtonConfiguration glassButtonConfiguration];
            style.image = ((UIImageView *)self.field.leftView).image;
            style.cornerStyle = UIButtonConfigurationCornerStyleCapsule;
            style.contentInsets = NSDirectionalEdgeInsetsZero;
            trigger.configuration = style; trigger.pointerInteractionEnabled = YES;
            [trigger addTarget:self action:@selector(activateSearch:) forControlEvents:UIControlEventTouchUpInside];
            self.collapsedButton = trigger;
            UIButton *cancel = [UIButton buttonWithType:UIButtonTypeSystem];
            UIButtonConfiguration *cancelStyle = [UIButtonConfiguration glassButtonConfiguration];
            UIImageSymbolConfiguration *closeSymbol = [UIImageSymbolConfiguration configurationWithPointSize:16 weight:UIImageSymbolWeightMedium];
            cancelStyle.image = [UIImage systemImageNamed:@"xmark" withConfiguration:closeSymbol];
            cancelStyle.cornerStyle = UIButtonConfigurationCornerStyleCapsule;
            cancelStyle.contentInsets = NSDirectionalEdgeInsetsZero;
            cancel.configuration = cancelStyle;
            cancel.tintColor = UIColor.labelColor;
            cancel.accessibilityLabel = NSLocalizedString(@"Cancel", nil);
            cancel.hidden = YES;
            [cancel addTarget:self action:@selector(cancelSearch:) forControlEvents:UIControlEventTouchUpInside];
            self.cancelButton = cancel;
            self.view = [UIView new]; [self.view addSubview:effect]; [self.view addSubview:trigger]; [self.view addSubview:cancel];
        }
    }
#endif
    if (!self.view) self.view = self.field;
    return self;
}
- (void)layoutInFrame:(CGRect)frame {
    self.view.frame = frame;
    if (self.editingView) {
#if TARGET_OS_OSX
        NSRect rest = self.view.bounds;
        rest.size.width = MIN(NSWidth(rest), NSHeight(rest));
        if (self.field.userInterfaceLayoutDirection == NSUserInterfaceLayoutDirectionRightToLeft)
            rest.origin.x = NSMaxX(self.view.bounds) - NSWidth(rest);
        self.collapsedButton.frame = rest;
        self.editingView.frame = self.view.bounds;
#else
        [self layoutSearchControls];
#endif
        [self updateSearchPresentation];
    }
    CGFloat radius = MIN(CGRectGetWidth(self.view.bounds), CGRectGetHeight(self.view.bounds)) / 2;
#if TARGET_OS_OSX
    if (@available(macOS 26.0, *)) {
        if ([self.editingView isKindOfClass:NSGlassEffectView.class]) ((NSGlassEffectView *)self.editingView).cornerRadius = radius;
    }
    [self.field noteFocusRingMaskChanged];
#else
    if (self.view != self.field) {
        self.editingView.layer.cornerRadius = radius;
        NGSetSearchPlaceholder(self.field, CGRectGetWidth(frame) <= CGRectGetHeight(frame) ? @"" : self.modelPlaceholder, YES);
    }
    [self.view layoutIfNeeded];
    [self.field layoutIfNeeded];
#endif
}
#if !TARGET_OS_OSX
- (instancetype)initWithTextInput {
    if (!(self = [super init])) return nil;
    self.field = [UITextField new];
    self.view = self.field;
    self.field.delegate = self;
    self.field.font = [UIFont preferredFontForTextStyle:UIFontTextStyleBody];
    self.field.adjustsFontForContentSizeCategory = YES;
    self.field.returnKeyType = UIReturnKeyDone;
    self.field.backgroundColor = UIColor.quaternarySystemFillColor;
    self.field.layer.cornerRadius = 12;
    self.field.layer.cornerCurve = kCACornerCurveContinuous;
    self.field.leftView = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 12, 1)];
    self.field.rightView = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 12, 1)];
    self.field.leftViewMode = self.field.rightViewMode = UITextFieldViewModeAlways;
    [self.field addTarget:self action:@selector(textChanged:) forControlEvents:UIControlEventEditingChanged];
    return self;
}
- (instancetype)initWithSearchController:(UISearchController *)controller {
    if (!(self = [super init])) return nil;
    self.searchController = controller;
    controller.delegate = self;
    controller.searchBar.delegate = self;
    self.field = controller.searchBar.searchTextField;
    self.view = self.field;
    self.field.autocorrectionType = UITextAutocorrectionTypeNo;
    self.field.autocapitalizationType = UITextAutocapitalizationTypeNone;
    [self.field addTarget:self action:@selector(textChanged:) forControlEvents:UIControlEventEditingChanged];
    return self;
}
- (void)layoutSearchControls {
    CGRect bounds = self.view.bounds;
    BOOL showCancel = self.hasFocus && CGRectGetWidth(bounds) > MAX(160, CGRectGetHeight(bounds) * 3);
    CGFloat buttonWidth = showCancel ? CGRectGetHeight(bounds) : 0;
    CGFloat fieldWidth = CGRectGetWidth(bounds) - (showCancel ? buttonWidth + 8 : 0);
    self.editingView.frame = CGRectMake(0, 0, fieldWidth, CGRectGetHeight(bounds));
    // The semantic navigation bar owns its reparented trigger's position.
    if (self.collapsedButton.superview == self.view) self.collapsedButton.frame = bounds;
    self.cancelButton.frame = CGRectMake(fieldWidth + 8, 0, buttonWidth, CGRectGetHeight(bounds));
    self.cancelButton.hidden = !showCancel;
}
/**
 * Resize inside a running animation: the glass grows or shrinks with the frame and keeps its
 * capsule radius, but the field and the circle swap only once layoutInFrame settles the pose.
 */
- (void)morphInFrame:(CGRect)frame {
    self.view.frame = frame;
    if (!self.editingView) return;
    [self layoutSearchControls];
    self.editingView.layer.cornerRadius = MIN(CGRectGetWidth(self.editingView.bounds), CGRectGetHeight(self.editingView.bounds)) / 2;
    [self.view layoutIfNeeded];
}
#endif
- (void)apply:(NSDictionary *)model {
    NSString *value = NGString(model[@"value"]);
    BOOL versioned = [model[@"revision"] isKindOfClass:NSNumber.class];
    uint64_t revision = versioned ? [model[@"revision"] unsignedLongLongValue] : 0;
#if TARGET_OS_OSX
    self.field.placeholderString = NGString(model[@"placeholder"]);
#else
    self.modelPlaceholder = NGString(model[@"placeholder"]);
    NSString *cancelLabel = NGString(model[@"cancelLabel"]);
    NSString *title = cancelLabel.length ? cancelLabel : NSLocalizedString(@"Cancel", nil);
    if (self.cancelButton && ![self.cancelButton.accessibilityLabel isEqualToString:title]) self.cancelButton.accessibilityLabel = title;
    NSString *placeholder = self.view != self.field && CGRectGetWidth(self.view.bounds) <= CGRectGetHeight(self.view.bounds) ? @"" : self.modelPlaceholder;
    NGSetSearchPlaceholder(self.field, placeholder, self.view != self.field);
#endif
    if (versioned && revision < self.nativeEditRevision) return;
    if (versioned) self.nativeEditRevision = revision;
#if TARGET_OS_OSX
    BOOL marked = [(NSTextView *)self.field.currentEditor hasMarkedText];
    if ((versioned || ![value isEqualToString:self.modelValue]) && !marked && ![value isEqualToString:self.field.stringValue]) self.field.stringValue = value;
#else
    BOOL marked = self.field.markedTextRange != nil;
    if ((versioned || ![value isEqualToString:self.modelValue]) && !marked && ![value isEqualToString:self.field.text]) self.field.text = value;
#endif
    if (!marked) self.modelValue = value;
}
- (void)reportFocus:(BOOL)focused {
    if (self.hasFocus == focused) return;
    self.hasFocus = focused;
#if !TARGET_OS_OSX
    if (self.editingView) [self layoutSearchControls];
#endif
    [self updateSearchPresentation];
    if (self.focused) self.focused(focused);
}
- (void)updateSearchPresentation {
    BOOL collapsed = CGRectGetWidth(self.view.bounds) <= CGRectGetHeight(self.view.bounds) && !self.hasFocus;
#if !TARGET_OS_OSX
    if (self.persistentGlass) {
        // Header search keeps one material alive from circle to field and back. The button
        // supplies the collapsed hit target; swapping two glass materials causes a flash.
        self.editingView.hidden = collapsed && self.sharedRestMaterial;
        self.field.alpha = collapsed ? 0 : 1;
        self.field.accessibilityElementsHidden = collapsed;
        self.collapsedButton.hidden = !collapsed;
        return;
    }
#endif
    self.editingView.hidden = collapsed; self.collapsedButton.hidden = !collapsed;
}
- (void)activateSearch:(id)sender { (void)sender; [self focus]; }
#if !TARGET_OS_OSX
- (void)cancelSearch:(id)sender { (void)sender; [self cancelQuery]; }
#endif
/**
 * Cancel ends the search: the field empties and the page hears the empty query at a new
 * revision, so its list stops filtering. Blurring alone kept the query applied behind a
 * folded circle.
 */
- (void)cancelQuery {
#if TARGET_OS_OSX
    BOOL hadQuery = self.field.stringValue.length > 0;
    if (hadQuery) self.field.stringValue = @"";
#else
    BOOL hadQuery = self.field.text.length > 0;
    if (hadQuery) self.field.text = @"";
#endif
    if (hadQuery) {
        self.modelValue = @"";
        self.nativeEditRevision++;
        if (self.changed) self.changed(@"");
    }
    [self blur];
}
- (void)focus {
#if !TARGET_OS_OSX
    if (self.searchController) {
        self.pendingSystemSearchFocus = YES;
        if (self.systemSearchDismissing) return;
        self.searchController.active = YES;
        if ([self.field becomeFirstResponder]) {
            self.pendingSystemSearchFocus = NO;
            [self.field selectAll:nil];
        }
        return;
    }
#endif
    self.editingView.hidden = NO; self.collapsedButton.hidden = YES;
#if !TARGET_OS_OSX
    self.field.alpha = 1;
    self.field.accessibilityElementsHidden = NO;
#endif
#if TARGET_OS_OSX
    if ([self.field.window makeFirstResponder:self.field]) [self reportFocus:YES];
    else [self updateSearchPresentation];
#else
    if (![self.field becomeFirstResponder]) [self updateSearchPresentation];
#endif
}
- (void)blur {
#if TARGET_OS_OSX
    if (self.field.currentEditor) [self.field.window makeFirstResponder:nil];
    [self reportFocus:NO];
#else
    if (self.searchController) {
        self.pendingSystemSearchFocus = NO;
        self.searchController.active = NO;
    }
    [self.field resignFirstResponder];
    if (self.searchController) [self reportFocus:NO];
#endif
}
#if TARGET_OS_OSX
- (BOOL)control:(NSControl *)control textView:(NSTextView *)textView doCommandBySelector:(SEL)selector {
    (void)control; (void)textView;
    if (selector == @selector(cancelOperation:)) { [self blur]; if (self.cancelled) self.cancelled(); return YES; }
    if (selector == @selector(moveDown:) && self.navigate) { self.navigate(); return YES; }
    if (selector == @selector(insertNewline:)) { if (self.submitted) self.submitted(); else [self blur]; return YES; }
    return NO;
}
- (void)controlTextDidChange:(NSNotification *)note { (void)note; self.nativeEditRevision++; if (self.changed) self.changed(self.field.stringValue); }
- (void)controlTextDidBeginEditing:(NSNotification *)note { (void)note; [self reportFocus:YES]; }
- (void)controlTextDidEndEditing:(NSNotification *)note { (void)note; [self reportFocus:NO]; }
#else
- (void)willPresentSearchController:(UISearchController *)controller { (void)controller; [self reportFocus:YES]; }
- (void)didPresentSearchController:(UISearchController *)controller {
    if (controller.active && self.pendingSystemSearchFocus) {
        self.pendingSystemSearchFocus = NO;
        if ([self.field becomeFirstResponder]) [self.field selectAll:nil];
    }
}
- (void)willDismissSearchController:(UISearchController *)controller {
    (void)controller;
    self.systemSearchDismissing = YES;
    if (self.systemSearchDismissalChanged) self.systemSearchDismissalChanged(YES);
    [self reportFocus:NO];
}
- (void)didDismissSearchController:(UISearchController *)controller {
    (void)controller;
    self.systemSearchDismissing = NO;
    if (self.systemSearchDismissalChanged) self.systemSearchDismissalChanged(NO);
    if (self.pendingSystemSearchFocus) dispatch_async(dispatch_get_main_queue(), ^{
        if (self.pendingSystemSearchFocus) [self focus];
    });
}
- (BOOL)searchBarShouldBeginEditing:(UISearchBar *)searchBar { (void)searchBar; return self.field.enabled; }
- (void)searchBarSearchButtonClicked:(UISearchBar *)searchBar {
    (void)searchBar;
    if (self.submitted) self.submitted();
    else [self blur];
}
- (BOOL)textField:(UITextField *)field shouldChangeCharactersInRange:(NSRange)range replacementString:(NSString *)string {
    if (!self.maximumLength || field.markedTextRange || !string.length) return YES;
    NSString *text = field.text ?: @"";
    NSUInteger retained = text.length - range.length;
    if (retained >= self.maximumLength) return NO;
    NSUInteger available = self.maximumLength - retained;
    if (string.length <= available) return YES;

    // Limit pasted text without removing the existing characters after the selection.
    NSUInteger length = [string rangeOfComposedCharacterSequenceAtIndex:available].location;
    if (!length) return NO;
    field.text = [text stringByReplacingCharactersInRange:range withString:[string substringToIndex:length]];
    UITextPosition *caret = [field positionFromPosition:field.beginningOfDocument offset:range.location + length];
    if (caret) field.selectedTextRange = [field textRangeFromPosition:caret toPosition:caret];
    [self textChanged:field];
    return NO;
}
- (void)textChanged:(id)sender {
    (void)sender;
    if (self.maximumLength && self.field.markedTextRange) return;
    NSString *value = self.field.text ?: @"";
    if (self.maximumLength && value.length > self.maximumLength) {
        NSUInteger end = [value rangeOfComposedCharacterSequenceAtIndex:self.maximumLength].location;
        value = [value substringToIndex:end];
        self.field.text = value;
    }
    self.nativeEditRevision++;
    if (self.changed) self.changed(value);
}
- (void)textFieldDidBeginEditing:(UITextField *)field { (void)field; [self reportFocus:YES]; }
- (void)textFieldDidEndEditing:(UITextField *)field { (void)field; [self reportFocus:NO]; }
- (BOOL)textFieldShouldReturn:(UITextField *)field {
    if (self.maximumLength && field.markedTextRange) return YES;
    if (self.submitted) self.submitted();
    else [field resignFirstResponder];
    return YES;
}
#endif
@end

#if TARGET_OS_OSX
#define NGController NSViewController
@interface NGPickerTable : NSTableView
@property(nonatomic, copy) void (^activateRow)(NSInteger);
@property(nonatomic, copy) void (^cancel)(void);
@end
@implementation NGPickerTable
- (void)keyDown:(NSEvent *)event {
    if (event.keyCode == 53) { if (self.cancel) self.cancel(); return; }
    if (event.keyCode == 36 || event.keyCode == 49) { if (self.activateRow) self.activateRow(self.selectedRow); return; }
    [super keyDown:event];
}
@end
#else
#define NGController UIViewController
#endif
static NSString *NGSelectionMode(NSDictionary *item, NSDictionary *picker) {
    NSString *mode = NGString(item[@"selectionMode"]);
    return mode.length ? mode : ([picker[@"multiple"] boolValue] ? @"multiple" : @"single");
}
// UIKit marks the chosen rows of a list with the checkmark accessory, one row of a single choice
// or several of a multiple one; an unchosen row has no mark (no empty box, which is AppKit's and
// the web's checkbox). Toggles and actions never take it.
static BOOL NGPickerRowChecked(NSString *mode, BOOL selected) {
    return selected && ([mode isEqualToString:@"single"] || [mode isEqualToString:@"multiple"]);
}

@interface NGPicker : NGController
#if TARGET_OS_OSX
<NSTableViewDataSource, NSTableViewDelegate, NSPopoverDelegate>
@property(nonatomic, strong) NSPopover *popover;
@property(nonatomic, strong) NSTableView *table;
#else
<UITableViewDataSource, UITableViewDelegate, UIPopoverPresentationControllerDelegate, UISheetPresentationControllerDelegate>
@property(nonatomic, strong) UITableView *table;
#endif
@property(nonatomic, strong) NGSearch *search;
@property(nonatomic, strong) NGView *scroll;
@property(nonatomic, copy) NSDictionary *model;
@property(nonatomic, copy) NSArray<NSDictionary *> *rows;
@property(nonatomic, weak) NGView *anchor;
@property(nonatomic, copy) void (^changed)(NSString *, BOOL);
@property(nonatomic, copy) void (^queryChanged)(NSString *);
@property(nonatomic, copy) void (^closed)(void);
@property(nonatomic) BOOL closing;
@property(nonatomic) BOOL sheet;
@property(nonatomic, strong) NSLayoutConstraint *scrollTop;
@property(nonatomic, strong) NSArray *measuredItems;
@property(nonatomic) CGFloat measuredWidth;
- (void)updatePreferredSize;
- (void)apply:(NSDictionary *)model;
- (BOOL)showFrom:(NGView *)anchor;
- (void)close;
@end
@implementation NGPicker
- (void)loadView {
    self.view = [[NGView alloc] initWithFrame:CGRectMake(0, 0, 320, 360)];
    self.search = [[NGSearch alloc] initWithGlass:NO];
    __weak NGPicker *weakSelf = self;
    self.search.changed = ^(NSString *query) {
        NGPicker *picker = weakSelf;
        NSMutableDictionary *model = [picker.model mutableCopy]; model[@"query"] = query;
        [picker apply:model];
        if (picker.queryChanged) picker.queryChanged(query);
    };
    self.search.cancelled = ^{ [weakSelf close]; };
    self.search.submitted = ^{ [weakSelf choose:[weakSelf firstEnabledRow]]; };
#if TARGET_OS_OSX
    NSScrollView *scroll = [NSScrollView new]; scroll.hasVerticalScroller = YES; scroll.drawsBackground = NO;
    scroll.autohidesScrollers = YES; scroll.automaticallyAdjustsContentInsets = NO;
    NGPickerTable *table = [NGPickerTable new]; self.table = table;
    table.autoresizingMask = NSViewWidthSizable; table.style = NSTableViewStyleInset;
    table.activateRow = ^(NSInteger row) { [weakSelf choose:row]; }; table.cancel = ^{ [weakSelf close]; };
    self.table.headerView = nil; self.table.rowHeight = 32;
    self.table.backgroundColor = NSColor.clearColor;
    NSTableColumn *column = [[NSTableColumn alloc] initWithIdentifier:@"option"]; column.width = 296;
    [self.table addTableColumn:column]; self.table.columnAutoresizingStyle = NSTableViewFirstColumnOnlyAutoresizingStyle;
    self.table.delegate = self; self.table.dataSource = self;
    self.table.target = self; self.table.action = @selector(selectRow:);
    self.search.navigate = ^{
        NGPicker *picker = weakSelf; NSInteger row = [picker firstEnabledRow];
        if (row >= 0) { [picker.table selectRowIndexes:[NSIndexSet indexSetWithIndex:row] byExtendingSelection:NO]; [picker.view.window makeFirstResponder:picker.table]; }
    };
    scroll.documentView = self.table; self.scroll = scroll;
#else
    self.view.backgroundColor = UIColor.clearColor;
    self.table = [[UITableView alloc] initWithFrame:CGRectZero style:UITableViewStylePlain];
    self.table.separatorStyle = UITableViewCellSeparatorStyleNone;
    self.table.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    self.table.backgroundColor = UIColor.clearColor; self.table.rowHeight = UITableViewAutomaticDimension;
    self.table.estimatedRowHeight = 44; self.table.delegate = self; self.table.dataSource = self;
    self.table.tableFooterView = [UIView new]; self.scroll = self.table;
    self.navigationItem.title = NGString(self.model[@"title"]);
#endif
    [self.view addSubview:self.search.view]; [self.view addSubview:self.scroll];
    self.search.view.translatesAutoresizingMaskIntoConstraints = NO;
    self.scroll.translatesAutoresizingMaskIntoConstraints = NO;
    [NSLayoutConstraint activateConstraints:@[
        [self.search.view.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor constant:10],
        [self.search.view.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor constant:-10],
        [self.search.view.topAnchor constraintEqualToAnchor:self.view.topAnchor constant:10],
        [self.search.view.heightAnchor constraintEqualToConstant:34],
        [self.scroll.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor constant:6],
        [self.scroll.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor constant:-6],
        [self.scroll.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor constant:-6]]];
    self.scrollTop = [self.scroll.topAnchor constraintEqualToAnchor:self.view.topAnchor constant:6];
    self.scrollTop.active = YES;
}
- (void)apply:(NSDictionary *)model {
    if (![model[@"query"] isKindOfClass:NSString.class]) {
        NSMutableDictionary *preservingQuery = [model mutableCopy];
        preservingQuery[@"query"] = NGString(self.model[@"query"]);
        model = preservingQuery;
    }
    BOOL loaded = self.isViewLoaded;
    BOOL sameChoice = self.model && [self.model[@"multiple"] boolValue] == [model[@"multiple"] boolValue];
    self.model = model; (void)self.view;
    BOOL searchable = [model[@"searchable"] boolValue]; self.search.view.hidden = !searchable;
    // One top constraint follows search visibility; its constant changes only when that does.
    CGFloat top = searchable ? 50 : 6;
    if (self.scrollTop.constant != top) self.scrollTop.constant = top;
    [self.search apply:@{@"value": NGString(model[@"query"]), @"placeholder": NGString(model[@"searchPlaceholder"])}];
    NSMutableArray *rows = [NSMutableArray new]; NSString *group = nil;
    NSString *query = NGString(model[@"query"]);
    BOOL separatorPending = NO;
    for (NSDictionary *item in model[@"items"]) {
        // The first item in a group may be filtered out while later choices still match.
        separatorPending |= [item[@"separatorBefore"] boolValue];
        if (query.length && [NGString(item[@"title"]) rangeOfString:query options:NSCaseInsensitiveSearch | NSDiacriticInsensitiveSearch].location == NSNotFound) continue;
        if (rows.count && separatorPending) [rows addObject:@{@"header": @YES, @"separator": @YES}];
        separatorPending = NO;
        NSString *nextGroup = NGString(item[@"group"]);
        if (nextGroup.length && ![nextGroup isEqualToString:group] && !(rows.count == 0 && [nextGroup isEqualToString:NGString(model[@"title"])])) [rows addObject:@{@"header": @YES, @"title": nextGroup}];
        group = nextGroup; [rows addObject:item];
    }
    if (!rows.count || [model[@"loading"] boolValue]) {
        NSString *empty = NGString(model[@"emptyText"]);
        if (empty.length) [rows addObject:@{@"header": @YES, @"title": empty}];
    }
    // An echo of a choice or query this picker already shows keeps its cells, scroll position
    // and running row animations instead of rebuilding the table.
    if (loaded && sameChoice && [rows isEqualToArray:self.rows]) { [self updatePreferredSize]; return; }
    self.rows = rows; [self.table reloadData];
    [self updatePreferredSize];
}
- (CGFloat)widthOfRow:(NSDictionary *)row {
    if ([row[@"separator"] boolValue]) return 0;
    BOOL header = [row[@"header"] boolValue];
#if TARGET_OS_OSX
    NSFont *font = [NSFont systemFontOfSize:header ? 12 : 14 weight:header ? NSFontWeightSemibold : NSFontWeightRegular];
#else
    UIFont *font = [UIFont systemFontOfSize:header ? 12 : 16 weight:header ? UIFontWeightSemibold : UIFontWeightRegular];
#endif
    CGFloat textWidth = [NGString(row[@"title"]) sizeWithAttributes:@{NSFontAttributeName:font}].width;
    CGFloat groupWidth = [NGString(row[@"group"]) sizeWithAttributes:@{NSFontAttributeName:font}].width;
    CGFloat artwork = NGString(row[@"image"]).length ? 32 : 0;
    // Toggles draw a full switch beside their label, unlike the other option markers.
    CGFloat accessory = [NGSelectionMode(row, self.model) isEqualToString:@"toggle"] ? 60 : 0;
    return MAX(ceil(groupWidth + 32), ceil(textWidth + artwork + accessory + (header ? 32 : 60)));
}
- (void)updatePreferredSize {
#if !TARGET_OS_OSX
    // A sheet takes its size from its detents; measuring every option on each frame of a
    // detent drag would only stall it.
    if (self.sheet) return;
#endif
    CGFloat rowsHeight = 0;
    // Option text is measured once per item list: typing a query and layout passes reuse it.
    NSArray *options = self.model[@"items"] ?: @[];
    if (self.measuredItems != options) {
        CGFloat measured = 180;
        for (NSDictionary *row in options) measured = MAX(measured, [self widthOfRow:row]);
        self.measuredItems = options; self.measuredWidth = measured;
    }
    CGFloat width = self.measuredWidth;
    for (NSDictionary *row in self.rows) if ([row[@"header"] boolValue]) width = MAX(width, [self widthOfRow:row]);
    CGFloat maximumWidth = width, maximumHeight = 460;
#if TARGET_OS_OSX
    NSWindow *window = self.anchor.window;
    if (window) maximumWidth = MIN(maximumWidth, NSWidth(window.contentView.bounds) - 32);
    NSScreen *screen = window.screen;
    if (screen) {
        maximumWidth = MIN(maximumWidth, NSWidth(screen.visibleFrame) - 32);
        NSRect anchorRect = [self.anchor.window convertRectToScreen:[self.anchor convertRect:self.anchor.bounds toView:nil]];
        maximumHeight = MIN(maximumHeight, MAX(NSMinY(anchorRect) - NSMinY(screen.visibleFrame), NSMaxY(screen.visibleFrame) - NSMaxY(anchorRect)) - 24);
    }
    [self.table layoutSubtreeIfNeeded];
    if (self.rows.count) {
        NSRect first = [self.table rectOfRow:0], last = [self.table rectOfRow:self.rows.count - 1];
        rowsHeight = NSMaxY(last) + NSMinY(first);
    }
    NSEdgeInsets insets = ((NSScrollView *)self.scroll).contentInsets;
    rowsHeight += insets.top + insets.bottom;
#else
    UIWindow *window = self.anchor.window;
    if (window) {
        CGRect viewport = UIEdgeInsetsInsetRect(window.bounds, window.safeAreaInsets);
        maximumWidth = MIN(maximumWidth, CGRectGetWidth(viewport) - 24);
        CGRect anchorRect = [self.anchor convertRect:self.anchor.bounds toView:window];
        maximumHeight = MIN(maximumHeight, MAX(CGRectGetMinY(anchorRect) - CGRectGetMinY(viewport), CGRectGetMaxY(viewport) - CGRectGetMaxY(anchorRect)) - 24);
    }
    for (NSInteger row = 0; row < (NSInteger)self.rows.count; row++) {
        NSDictionary *item = self.rows[row];
        rowsHeight += [item[@"separator"] boolValue] ? 13 : [item[@"header"] boolValue] ? (row == 0 ? 32 : 42) : 44;
    }
    // The popover arrow can enlarge the view beyond preferredContentSize.width.
    if (self.table.window && self.table.contentSize.height > 0)
        rowsHeight = self.table.contentSize.height;
#endif
    CGSize size = CGSizeMake(MIN(width, MAX(1, maximumWidth)), MIN(rowsHeight + ([self.model[@"searchable"] boolValue] ? 56 : 12), MAX(1, maximumHeight)));
    if (!CGSizeEqualToSize(self.preferredContentSize, size)) self.preferredContentSize = size;
#if TARGET_OS_OSX
    CGFloat rowInsets = MAX(0, NSWidth(self.table.bounds) - self.table.tableColumns[0].width);
    self.table.tableColumns[0].width = MAX(1, size.width - 12 - rowInsets);
    [self.table setFrameSize:NSMakeSize(MAX(1, size.width - 12), self.table.frame.size.height)];
    self.popover.contentSize = size;
#endif
}
- (void)choose:(NSInteger)index {
    if (index < 0 || index >= (NSInteger)self.rows.count) return;
    NSDictionary *item = self.rows[index];
    if ([item[@"header"] boolValue] || [item[@"disabled"] boolValue]) return;
    BOOL multiple = [self.model[@"multiple"] boolValue];
    NSString *mode = NGSelectionMode(item, self.model);
    BOOL toggles = [mode isEqualToString:@"multiple"] || [mode isEqualToString:@"toggle"];
    BOOL selected = toggles ? ![item[@"selected"] boolValue] : YES;
    NSMutableDictionary *model = [self.model mutableCopy]; NSMutableArray *items = [NSMutableArray new];
    for (NSDictionary *original in self.model[@"items"]) {
        NSMutableDictionary *next = [original mutableCopy];
        if (![mode isEqualToString:@"action"]) {
            if ([original[@"id"] isEqual:item[@"id"]]) next[@"selected"] = @(selected);
            else if ([mode isEqualToString:@"single"] &&
                     [NGSelectionMode(original, self.model) isEqualToString:@"single"] &&
                     [NGString(original[@"group"]) isEqualToString:NGString(item[@"group"])]) next[@"selected"] = @NO;
        }
        [items addObject:next];
    }
    model[@"items"] = items; [self apply:model];
    if (self.changed) self.changed(item[@"id"], selected);
    if ((!multiple && [mode isEqualToString:@"single"]) || ([mode isEqualToString:@"action"] && [self.model[@"dismissOnAction"] boolValue])) [self close];
}
- (NSInteger)firstEnabledRow {
    for (NSInteger row = 0; row < (NSInteger)self.rows.count; row++) if (![self.rows[row][@"header"] boolValue] && ![self.rows[row][@"disabled"] boolValue]) return row;
    return -1;
}
#if TARGET_OS_OSX
- (CGFloat)tableView:(NSTableView *)table heightOfRow:(NSInteger)row {
    (void)table; if ([self.rows[row][@"separator"] boolValue]) return 13;
    return [self.rows[row][@"header"] boolValue] ? (row == 0 ? 26 : 38) : 32;
}
- (NSInteger)numberOfRowsInTableView:(NSTableView *)table { (void)table; return self.rows.count; }
- (BOOL)tableView:(NSTableView *)table shouldSelectRow:(NSInteger)row { (void)table; return ![self.rows[row][@"header"] boolValue] && ![self.rows[row][@"disabled"] boolValue]; }
- (NSView *)tableView:(NSTableView *)table viewForTableColumn:(NSTableColumn *)column row:(NSInteger)row {
    (void)table; (void)column; NSDictionary *item = self.rows[row];
    if ([item[@"separator"] boolValue]) {
        NSView *container = [NSView new]; NSBox *line = [NSBox new]; line.boxType = NSBoxSeparator;
        line.translatesAutoresizingMaskIntoConstraints = NO; [container addSubview:line];
        container.accessibilityElement = NO; line.accessibilityElement = NO;
        [NSLayoutConstraint activateConstraints:@[
            [line.leadingAnchor constraintEqualToAnchor:container.leadingAnchor constant:4],
            [line.trailingAnchor constraintEqualToAnchor:container.trailingAnchor constant:-4],
            [line.centerYAnchor constraintEqualToAnchor:container.centerYAnchor]]];
        return container;
    }
    if (![item[@"header"] boolValue]) {
        NSString *mode = NGSelectionMode(item, self.model);
        if ([mode isEqualToString:@"toggle"]) {
            NSTextField *label = [NSTextField labelWithString:NGString(item[@"title"])];
            label.font = [NSFont systemFontOfSize:14];
            label.lineBreakMode = NSLineBreakByTruncatingTail;
            [label setContentCompressionResistancePriority:NSLayoutPriorityDefaultLow forOrientation:NSLayoutConstraintOrientationHorizontal];
            NSSwitch *toggle = [NSSwitch new];
            toggle.tag = row; toggle.target = self; toggle.action = @selector(selectCheckbox:);
            toggle.state = [item[@"selected"] boolValue] ? NSControlStateValueOn : NSControlStateValueOff;
            toggle.enabled = ![item[@"disabled"] boolValue];
            toggle.accessibilityLabel = label.stringValue;
            return [NSStackView stackViewWithViews:@[label, toggle]];
        }
        NSButton *button = [mode isEqualToString:@"action"]
            ? [NSButton buttonWithTitle:NGString(item[@"title"]) target:self action:@selector(selectCheckbox:)]
            : [mode isEqualToString:@"single"]
                ? [NSButton radioButtonWithTitle:NGString(item[@"title"]) target:self action:@selector(selectCheckbox:)]
                : [NSButton checkboxWithTitle:NGString(item[@"title"]) target:self action:@selector(selectCheckbox:)];
        if ([mode isEqualToString:@"action"]) { button.bordered = NO; button.alignment = NSTextAlignmentLeft; }
        button.alignment = NSTextAlignmentLeft;
        button.tag = row; button.state = ![mode isEqualToString:@"action"] && [item[@"selected"] boolValue] ? NSControlStateValueOn : NSControlStateValueOff;
        button.enabled = ![item[@"disabled"] boolValue]; button.font = [NSFont systemFontOfSize:14];
        button.cell.lineBreakMode = NSLineBreakByTruncatingTail;
        NSImage *image = NGPickerImage(item[@"image"]);
        if (image) {
            if ([item[@"imageTemplate"] boolValue]) {
                NSImage *source = image;
                NSColor *ink = button.enabled ? NSColor.labelColor : NSColor.disabledControlTextColor;
                image = [NSImage imageWithSize:NSMakeSize(24, 24) flipped:NO drawingHandler:^BOOL(NSRect bounds) {
                    [source drawInRect:bounds]; [ink setFill]; NSRectFillUsingOperation(bounds, NSCompositingOperationSourceIn); return YES;
                }];
            }
            NSTextAttachment *attachment = [NSTextAttachment new]; attachment.image = image;
            attachment.bounds = NSMakeRect(0, (button.font.capHeight - 24) / 2, 24, 24);
            NSMutableAttributedString *title = [[NSAttributedString attributedStringWithAttachment:attachment] mutableCopy];
            [title appendAttributedString:[[NSAttributedString alloc] initWithString:[@"  " stringByAppendingString:NGString(item[@"title"])]]];
            [title addAttributes:@{NSFontAttributeName:button.font, NSForegroundColorAttributeName:button.enabled ? NSColor.labelColor : NSColor.disabledControlTextColor} range:NSMakeRange(0, title.length)];
            button.attributedTitle = title;
        }
        button.accessibilityLabel = NGString(item[@"title"]);
        return button;
    }
    NSTextField *label = [NSTextField labelWithString:[NSString stringWithFormat:@"%@%@", [item[@"selected"] boolValue] ? @"✓  " : @"", NGString(item[@"title"])]];
    label.font = [NSFont systemFontOfSize:[item[@"header"] boolValue] ? 12 : 14 weight:[item[@"header"] boolValue] ? NSFontWeightSemibold : NSFontWeightRegular];
    label.textColor = [item[@"disabled"] boolValue] ? NSColor.disabledControlTextColor : [item[@"header"] boolValue] ? NSColor.secondaryLabelColor : NSColor.labelColor;
    label.lineBreakMode = NSLineBreakByTruncatingTail; label.accessibilityLabel = NGString(item[@"title"]);
    label.accessibilityValue = [item[@"selected"] boolValue] ? @"1" : @"0";
    NSView *container = [NSView new]; label.translatesAutoresizingMaskIntoConstraints = NO;
    [container addSubview:label];
    [NSLayoutConstraint activateConstraints:@[
        [label.leadingAnchor constraintEqualToAnchor:container.leadingAnchor],
        [label.trailingAnchor constraintEqualToAnchor:container.trailingAnchor constant:-4],
        [label.bottomAnchor constraintEqualToAnchor:container.bottomAnchor constant:-6]]];
    return container;
}
- (void)selectCheckbox:(NSControl *)control { [self choose:control.tag]; }
- (void)selectRow:(id)sender { (void)sender; [self choose:self.table.clickedRow]; }
- (void)keyDown:(NSEvent *)event {
    if (event.keyCode == 53) { [self close]; return; }
    if (event.keyCode == 36 || event.keyCode == 49) { [self choose:self.table.selectedRow]; return; }
    [super keyDown:event];
}
- (void)cancelOperation:(id)sender { (void)sender; [self close]; }
- (void)popoverDidClose:(NSNotification *)notification {
    (void)notification; self.popover.delegate = nil; self.popover.contentViewController = nil; self.popover = nil;
    if (self.closed) self.closed();
}
- (BOOL)showFrom:(NSView *)anchor {
    if (!anchor.window) return NO;
    self.anchor = anchor; self.popover = [NSPopover new];
    [self updatePreferredSize];
    self.popover.behavior = NSPopoverBehaviorTransient; self.popover.delegate = self;
    self.popover.appearance = anchor.effectiveAppearance;
    self.popover.contentViewController = self; self.popover.contentSize = self.preferredContentSize;
    [self.popover showRelativeToRect:anchor.bounds ofView:anchor preferredEdge:NSRectEdgeMaxY];
    if ([self.model[@"searchable"] boolValue]) [self.search focus];
    else [self.view.window makeFirstResponder:self.table];
    return YES;
}
- (void)close { if (self.closing) return; self.closing = YES; [self.popover close]; }
#else
- (void)viewDidLayoutSubviews {
    [super viewDidLayoutSubviews];
    if (self.sheet) return;
    [self.table layoutIfNeeded];
    [self updatePreferredSize];
}
- (NSInteger)tableView:(UITableView *)table numberOfRowsInSection:(NSInteger)section { (void)table; (void)section; return self.rows.count; }
- (CGFloat)tableView:(UITableView *)table heightForRowAtIndexPath:(NSIndexPath *)path {
    (void)table; NSDictionary *item = self.rows[path.row];
    return [item[@"separator"] boolValue] ? 13 : UITableViewAutomaticDimension;
}
- (UITableViewCell *)tableView:(UITableView *)table cellForRowAtIndexPath:(NSIndexPath *)path {
    if ([self.rows[path.row][@"separator"] boolValue]) {
        UITableViewCell *separator = [table dequeueReusableCellWithIdentifier:@"separator"];
        if (!separator) {
            separator = [[UITableViewCell alloc] initWithStyle:UITableViewCellStyleDefault reuseIdentifier:@"separator"];
            separator.backgroundColor = UIColor.clearColor; separator.userInteractionEnabled = NO;
            separator.accessibilityElementsHidden = YES; separator.selectionStyle = UITableViewCellSelectionStyleNone;
            separator.separatorInset = UIEdgeInsetsMake(0, CGFLOAT_MAX, 0, 0);
            UIView *line = [UIView new]; line.backgroundColor = UIColor.separatorColor;
            line.translatesAutoresizingMaskIntoConstraints = NO; [separator.contentView addSubview:line];
            [NSLayoutConstraint activateConstraints:@[
                [line.leadingAnchor constraintEqualToAnchor:separator.contentView.leadingAnchor constant:10],
                [line.trailingAnchor constraintEqualToAnchor:separator.contentView.trailingAnchor constant:-10],
                [line.centerYAnchor constraintEqualToAnchor:separator.contentView.centerYAnchor],
                [line.heightAnchor constraintEqualToConstant:1 / MAX(1, table.traitCollection.displayScale)]]];
        }
        return separator;
    }
    UITableViewCell *cell = [table dequeueReusableCellWithIdentifier:@"option"] ?: [[UITableViewCell alloc] initWithStyle:UITableViewCellStyleDefault reuseIdentifier:@"option"];
    NSDictionary *item = self.rows[path.row]; BOOL header = [item[@"header"] boolValue];
    UIListContentConfiguration *content = [cell defaultContentConfiguration]; content.text = NGString(item[@"title"]);
    content.textProperties.font = [UIFont systemFontOfSize:header ? 12 : 16 weight:header ? UIFontWeightSemibold : UIFontWeightRegular];
    content.textProperties.color = [item[@"disabled"] boolValue] ? UIColor.tertiaryLabelColor : header ? UIColor.secondaryLabelColor : UIColor.labelColor;
    content.image = [NGPickerImage(item[@"image"]) imageWithRenderingMode:[item[@"imageTemplate"] boolValue] ? UIImageRenderingModeAlwaysTemplate : UIImageRenderingModeAlwaysOriginal];
    content.imageProperties.tintColor = content.textProperties.color;
    content.imageProperties.maximumSize = CGSizeMake(24, 24);
    content.directionalLayoutMargins = NSDirectionalEdgeInsetsMake(header && path.row > 0 ? 18 : 8, 10, 8, 10);
    cell.contentConfiguration = content; cell.backgroundColor = UIColor.clearColor;
    NSString *mode = NGSelectionMode(item, self.model);
    BOOL selected = ![mode isEqualToString:@"action"] && [item[@"selected"] boolValue];
    cell.accessoryView = nil;
    cell.accessoryType = !header && NGPickerRowChecked(mode, selected) ? UITableViewCellAccessoryCheckmark : UITableViewCellAccessoryNone;
    if (!header && [mode isEqualToString:@"toggle"]) {
        UISwitch *toggle = [UISwitch new];
        [toggle setOn:selected animated:NO];
        toggle.enabled = ![item[@"disabled"] boolValue];
        toggle.userInteractionEnabled = NO;
        toggle.isAccessibilityElement = NO;
        cell.accessoryView = toggle;
    }
    cell.selectionStyle = header || [item[@"disabled"] boolValue] ? UITableViewCellSelectionStyleNone : UITableViewCellSelectionStyleDefault;
    cell.accessibilityTraits = header ? UIAccessibilityTraitHeader : UIAccessibilityTraitButton | (selected ? UIAccessibilityTraitSelected : 0) | ([item[@"disabled"] boolValue] ? UIAccessibilityTraitNotEnabled : 0);
    return cell;
}
- (void)tableView:(UITableView *)table didSelectRowAtIndexPath:(NSIndexPath *)path { [table deselectRowAtIndexPath:path animated:YES]; [self choose:path.row]; }
- (UIModalPresentationStyle)adaptivePresentationStyleForPresentationController:(UIPresentationController *)controller { (void)controller; return UIModalPresentationNone; }
- (void)presentationControllerDidDismiss:(UIPresentationController *)controller { (void)controller; if (self.closed) self.closed(); }
- (NSArray<UIKeyCommand *> *)keyCommands { return @[[UIKeyCommand keyCommandWithInput:UIKeyInputEscape modifierFlags:0 action:@selector(close)]]; }
- (BOOL)showFrom:(UIView *)anchor {
    UIResponder *responder = anchor;
    while (responder && ![responder isKindOfClass:UIViewController.class]) responder = responder.nextResponder;
    UIViewController *presenter = (UIViewController *)responder;
    if (!presenter || presenter.presentedViewController || !anchor.window) return NO;
    self.anchor = anchor;
    // A long or multiple-choice list reads as a sheet on a phone (half height,
    // grabber, full-width rows); short single choices and iPad stay popovers.
    BOOL sheet = [self.model[@"sheet"] boolValue] && anchor.traitCollection.horizontalSizeClass == UIUserInterfaceSizeClassCompact;
    self.sheet = sheet;
    if (sheet) {
        self.modalPresentationStyle = UIModalPresentationPageSheet;
        UISheetPresentationController *controller = self.sheetPresentationController;
        controller.detents = @[UISheetPresentationControllerDetent.mediumDetent, UISheetPresentationControllerDetent.largeDetent];
        controller.prefersGrabberVisible = YES;
        controller.prefersScrollingExpandsWhenScrolledToEdge = YES;
        controller.delegate = self;
    } else {
        self.modalPresentationStyle = UIModalPresentationPopover;
        [self updatePreferredSize];
        self.popoverPresentationController.sourceView = anchor; self.popoverPresentationController.sourceRect = anchor.bounds;
        self.popoverPresentationController.delegate = self;
    }
    self.overrideUserInterfaceStyle = anchor.traitCollection.userInterfaceStyle;
    __weak NGPicker *weakSelf = self;
    [presenter presentViewController:self animated:YES completion:^{ if ([weakSelf.model[@"searchable"] boolValue]) [weakSelf.search focus]; }];
    return YES;
}
- (void)close {
    if (self.closing) return; self.closing = YES;
    __weak NGPicker *weakSelf = self;
    [self dismissViewControllerAnimated:YES completion:^{ if (weakSelf.closed) weakSelf.closed(); }];
}
#endif
@end
