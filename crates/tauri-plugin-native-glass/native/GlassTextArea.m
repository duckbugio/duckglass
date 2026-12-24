// Included by GlassBridge.m: a chat composer's multiline field, a UITextView on system glass.
#if !TARGET_OS_OSX
static const CGFloat NGTextAreaGutter = 12;
/** In UTF-16 units: whatever the script, its UTF-8 stays under the bridge's own limit (src/lib.rs). */
static const NSUInteger NGTextAreaLimit = 256 * 1024;
static const NSUInteger NGTextAreaPasteLimit = 16 * 1024 * 1024;

/** Pasted files leave as an event; text pastes stay UIKit's. */
@interface NGTextAreaEditor : UITextView
@property(nonatomic, copy) BOOL (^pasteFiles)(UIPasteboard *);
@property(nonatomic) BOOL acceptsFiles;
@end
@implementation NGTextAreaEditor
- (BOOL)canPerformAction:(SEL)action withSender:(id)sender {
    if (action == @selector(paste:) && self.acceptsFiles && self.editable && UIPasteboard.generalPasteboard.hasImages) return YES;
    return [super canPerformAction:action withSender:sender];
}
- (void)paste:(id)sender {
    if (self.acceptsFiles && self.pasteFiles && self.pasteFiles(UIPasteboard.generalPasteboard)) return;
    [super paste:sender];
}
@end

/** Lets touches on the accessory through to the page's own control under it. */
@interface NGTextAreaBody : UIView
@property(nonatomic) CGFloat passThroughWidth;
@end
@implementation NGTextAreaBody
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event {
    CGFloat width = CGRectGetWidth(self.bounds);
    BOOL rtl = self.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
    if (self.passThroughWidth > 0 && (rtl ? point.x < self.passThroughWidth : point.x > width - self.passThroughWidth)) return nil;
    return [super hitTest:point withEvent:event];
}
@end

@interface NGTextArea : NSObject <UITextViewDelegate, UIGestureRecognizerDelegate>
@property(nonatomic, strong) NGTextAreaBody *view;
@property(nonatomic, strong) UIVisualEffectView *glass;
@property(nonatomic, strong) NGTextAreaEditor *field;
/** Draws the draft with the words being dictated while the editor's own text is clear. */
@property(nonatomic, strong) UITextView *mirror;
@property(nonatomic, strong) UILabel *prompt;
@property(nonatomic, strong) UIImageView *accessory;
@property(nonatomic, copy) NSDictionary *model;
@property(nonatomic) uint64_t nativeEditRevision;
@property(nonatomic) CGFloat height;
@property(nonatomic) BOOL hasFocus;
@property(nonatomic) BOOL applying;
@property(nonatomic, copy) void (^changed)(NSString *);
@property(nonatomic, copy) void (^focused)(BOOL);
@property(nonatomic, copy) void (^selected)(NSRange);
/** From just before UIKit announces the keyboard until the field stops editing. */
@property(nonatomic) BOOL editing;
/** Takes no edits while a draft is being sent, yet keeps the keyboard. */
@property(nonatomic, readonly) BOOL locked;
/** A tap on the words being dictated. */
@property(nonatomic, copy) void (^ghostTapped)(void);
@property(nonatomic, copy) void (^heightChanged)(void);
@property(nonatomic, copy) void (^pasted)(NSArray<NSDictionary *> *);
- (void)apply:(NSDictionary *)model;
- (void)layoutInFrame:(CGRect)frame;
- (CGFloat)heightForWidth:(CGFloat)width;
- (void)focus;
- (void)blur;
@end

@implementation NGTextArea
- (instancetype)init {
    if (!(self = [super init])) return nil;
    self.view = [NGTextAreaBody new];
    self.glass = [[UIVisualEffectView alloc] initWithEffect:nil];
    if (@available(iOS 26.0, *)) {
        UIGlassEffect *effect = [UIGlassEffect effectWithStyle:UIGlassEffectStyleRegular];
        effect.interactive = YES;
        self.glass.effect = effect;
    }
    self.glass.clipsToBounds = YES;
    self.glass.layer.cornerCurve = kCACornerCurveContinuous;
    [self.view addSubview:self.glass];

    self.field = [NGTextAreaEditor new];
    self.mirror = [UITextView new];
    for (UITextView *text in @[self.mirror, self.field]) {
        text.backgroundColor = UIColor.clearColor;
        text.font = [UIFont preferredFontForTextStyle:UIFontTextStyleBody];
        text.adjustsFontForContentSizeCategory = YES;
        text.textColor = UIColor.labelColor;
        text.textContainer.lineFragmentPadding = 0;
        text.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
        text.scrollEnabled = NO;
        [self.glass.contentView addSubview:text];
    }
    self.mirror.userInteractionEnabled = NO;
    self.mirror.accessibilityElementsHidden = YES;
    self.mirror.hidden = YES;
    self.field.delegate = self;
    self.field.showsHorizontalScrollIndicator = NO;
    __weak NGTextArea *weakSelf = self;
    UITapGestureRecognizer *tap = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(tapGhost)];
    tap.cancelsTouchesInView = NO; tap.delegate = self;
    [self.field addGestureRecognizer:tap];
    self.field.pasteFiles = ^BOOL(UIPasteboard *board) { return [weakSelf takeFiles:board]; };

    self.prompt = [UILabel new];
    self.prompt.font = self.field.font;
    self.prompt.adjustsFontForContentSizeCategory = YES;
    // On glass over a dark feed the paler placeholder colour nearly vanishes (NGSetSearchPlaceholder).
    self.prompt.textColor = UIColor.secondaryLabelColor;
    self.prompt.isAccessibilityElement = NO;
    [self.glass.contentView addSubview:self.prompt];

    self.accessory = [UIImageView new];
    self.accessory.contentMode = UIViewContentModeCenter;
    self.accessory.tintColor = UIColor.secondaryLabelColor;
    self.accessory.isAccessibilityElement = NO;
    [self.glass.contentView addSubview:self.accessory];
    return self;
}
- (CGFloat)minimumHeight { return MAX(32, [self.model[@"minHeight"] doubleValue]); }
- (CGFloat)accessoryWidth { return self.accessory.image ? self.minimumHeight : 0; }
- (UIEdgeInsets)insets {
    CGFloat line = ceil(self.field.font.lineHeight);
    CGFloat vertical = MAX(4, floor((self.minimumHeight - line) / 2));
    CGFloat trailing = MAX(NGTextAreaGutter, self.accessoryWidth);
    BOOL rtl = self.view.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
    return UIEdgeInsetsMake(vertical, rtl ? trailing : NGTextAreaGutter, vertical, rtl ? NGTextAreaGutter : trailing);
}
- (CGFloat)heightForWidth:(CGFloat)width {
    UITextView *shown = self.mirror.hidden ? self.field : self.mirror;
    CGFloat content = ceil([shown sizeThatFits:CGSizeMake(width, CGFLOAT_MAX)].height);
    CGFloat limit = MAX(self.minimumHeight, [self.model[@"maxHeight"] doubleValue] ?: 220);
    return MIN(limit, MAX(self.minimumHeight, content));
}
- (void)layoutInFrame:(CGRect)frame {
    self.view.frame = frame;
    CGRect bounds = self.view.bounds;
    CGFloat minimum = self.minimumHeight;
    self.glass.frame = bounds;
    // The corners are those of one line, however tall the field has grown.
    self.glass.layer.cornerRadius = floor(minimum / 2);
    UIEdgeInsets insets = self.insets;
    for (UITextView *text in @[self.field, self.mirror]) {
        if (!UIEdgeInsetsEqualToEdgeInsets(text.textContainerInset, insets)) text.textContainerInset = insets;
        text.frame = bounds;
        BOOL overflows = ceil([text sizeThatFits:CGSizeMake(CGRectGetWidth(bounds), CGFLOAT_MAX)].height) > CGRectGetHeight(bounds) + 0.5;
        if (text.scrollEnabled != overflows) {
            text.scrollEnabled = overflows;
            if (overflows) [text scrollRangeToVisible:text == self.field ? text.selectedRange : NSMakeRange(text.text.length, 0)];
        }
    }
    CGFloat line = ceil(self.prompt.font.lineHeight);
    self.prompt.frame = CGRectMake(insets.left, insets.top, CGRectGetWidth(bounds) - insets.left - insets.right, line);
    BOOL rtl = self.view.effectiveUserInterfaceLayoutDirection == UIUserInterfaceLayoutDirectionRightToLeft;
    CGFloat width = self.accessoryWidth;
    self.view.passThroughWidth = width;
    // The accessory keeps to the last line, as the send control beside the field does.
    self.accessory.frame = CGRectMake(rtl ? 0 : CGRectGetWidth(bounds) - width, CGRectGetHeight(bounds) - minimum, width, minimum);
}
/** The field's height follows its text at once; the page learns it afterwards. */
- (void)measure {
    CGFloat height = [self heightForWidth:CGRectGetWidth(self.view.bounds)];
    if (fabs(height - self.height) < 0.5) return;
    self.height = height;
    if (self.heightChanged) self.heightChanged();
}
- (void)apply:(NSDictionary *)model {
    NSDictionary *previous = self.model;
    self.model = model;
    self.applying = YES;
    BOOL replaced = NO;
    self.field.accessibilityLabel = NGString(model[@"label"]);
    self.prompt.text = NGString(model[@"placeholder"]);
    self.field.acceptsFiles = [model[@"acceptsFiles"] boolValue];
    NSString *symbol = NGString(model[@"accessorySymbol"]);
    if (!previous || ![symbol isEqualToString:NGString(previous[@"accessorySymbol"])])
        self.accessory.image = symbol.length ? [UIImage systemImageNamed:symbol withConfiguration:
            [UIImageSymbolConfiguration configurationWithPointSize:18 weight:UIImageSymbolWeightRegular]] : nil;
    uint64_t revision = [model[@"revision"] unsignedLongLongValue];
    // An older echo never overwrites newer typing.
    if (revision >= self.nativeEditRevision) {
        NSString *value = NGString(model[@"value"]);
        if (![value isEqualToString:self.field.text]) {
            // The page replaced the text (a sent draft): a composition in progress ends with it.
            if (self.field.markedTextRange) [self.field unmarkText];
            NSRange caret = self.field.selectedRange;
            BOOL atEnd = NSMaxRange(caret) >= self.field.text.length;
            self.field.text = value;
            NSNumber *requested = [model[@"caret"] isKindOfClass:NSNumber.class] ? model[@"caret"] : nil;
            NSUInteger place = requested ? MIN(requested.unsignedIntegerValue, value.length) : atEnd ? value.length : MIN(caret.location, value.length);
            self.field.selectedRange = NSMakeRange(place, 0);
            replaced = YES;
        }
        self.nativeEditRevision = revision;
    }
    [self applyGhost:[model[@"ghost"] isKindOfClass:NSDictionary.class] ? model[@"ghost"] : nil];
    // Clear views take no touches; switching the interaction off would also drop the keyboard.
    self.view.alpha = [model[@"concealed"] boolValue] ? 0 : 1;
    self.view.accessibilityElementsHidden = [model[@"concealed"] boolValue];
    self.applying = NO;
    [self updatePrompt];
    // The page reads the caret from the last report: a new text moved it.
    if (replaced && self.editing && self.selected) self.selected(self.field.selectedRange);
}
- (void)updatePrompt { self.prompt.hidden = self.field.text.length > 0 || !self.mirror.hidden; }
- (void)applyGhost:(NSDictionary *)ghost {
    NSString *words = NGString(ghost[@"text"]);
    BOOL shown = words.length > 0;
    // Setting the colour rewrites the whole text, a composition included: only when it changes.
    UIColor *color = shown ? UIColor.clearColor : UIColor.labelColor;
    if (![self.field.textColor isEqual:color]) self.field.textColor = color;
    self.field.tintColor = nil;
    self.mirror.hidden = !shown;
    if (!shown) { [self.mirror.layer removeAnimationForKey:@"pulse"]; return; }
    NSUInteger place = MIN([ghost[@"at"] unsignedIntegerValue], self.field.text.length);
    NSDictionary *plain = @{NSFontAttributeName: self.field.font, NSForegroundColorAttributeName: UIColor.labelColor};
    NSMutableAttributedString *text = [[NSMutableAttributedString alloc] initWithString:self.field.text attributes:plain];
    [text insertAttributedString:[[NSAttributedString alloc] initWithString:words attributes:
        @{NSFontAttributeName: self.field.font, NSForegroundColorAttributeName: UIColor.secondaryLabelColor}] atIndex:place];
    self.mirror.attributedText = text;
    if (self.mirror.scrollEnabled) [self.mirror scrollRangeToVisible:NSMakeRange(place + words.length, 0)];
    BOOL pulsing = [ghost[@"pulsing"] boolValue] && !UIAccessibilityIsReduceMotionEnabled();
    if (!pulsing) [self.mirror.layer removeAnimationForKey:@"pulse"];
    else if (![self.mirror.layer animationForKey:@"pulse"]) {
        CABasicAnimation *pulse = [CABasicAnimation animationWithKeyPath:@"opacity"];
        pulse.fromValue = @1; pulse.toValue = @0.45; pulse.duration = 1; pulse.autoreverses = YES; pulse.repeatCount = HUGE_VALF;
        [self.mirror.layer addAnimation:pulse forKey:@"pulse"];
    }
}
/** Images on the pasteboard, as files the page can attach: at most four, 16 MiB together. */
- (BOOL)takeFiles:(UIPasteboard *)board {
    if (self.locked) return NO;
    NSMutableArray *files = [NSMutableArray new];
    NSUInteger total = 0;
    for (NSDictionary<NSString *, id> *item in board.items) {
        NSString *type = nil; NSData *data = nil;
        for (NSString *candidate in @[@"public.png", @"public.jpeg", @"com.compuserve.gif"]) {
            id value = item[candidate];
            if ([value isKindOfClass:UIImage.class]) value = UIImagePNGRepresentation(value), type = @"image/png";
            else if ([value isKindOfClass:NSData.class]) type = @{@"public.png": @"image/png", @"public.jpeg": @"image/jpeg", @"com.compuserve.gif": @"image/gif"}[candidate];
            if ([value isKindOfClass:NSData.class]) { data = value; break; }
        }
        if (!data || files.count == 4 || total + data.length > NGTextAreaPasteLimit) continue;
        total += data.length;
        [files addObject:@{@"type": type, @"data": [data base64EncodedStringWithOptions:0]}];
    }
    if (!files.count && board.image) {
        NSData *data = UIImagePNGRepresentation(board.image);
        if (data && data.length <= NGTextAreaPasteLimit) [files addObject:@{@"type": @"image/png", @"data": [data base64EncodedStringWithOptions:0]}];
    }
    if (!files.count) return NO;
    if (self.pasted) self.pasted(files);
    return YES;
}
- (void)focus { [self.field becomeFirstResponder]; }
- (void)blur { [self.field resignFirstResponder]; }
- (void)tapGhost { if (!self.mirror.hidden && self.ghostTapped) self.ghostTapped(); }
- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gesture shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)other {
    (void)gesture; (void)other;
    return YES;
}
- (BOOL)textView:(UITextView *)text shouldChangeTextInRange:(NSRange)range replacementText:(NSString *)replacement {
    if (self.locked) return NO;
    return replacement.length <= range.length || text.text.length - range.length + replacement.length <= NGTextAreaLimit;
}
- (void)textViewDidChange:(UITextView *)text {
    if (self.applying) return;
    self.nativeEditRevision++;
    [self updatePrompt];
    [self measure];
    if (self.changed) self.changed(text.text ?: @"");
}
- (void)textViewDidChangeSelection:(UITextView *)text {
    if (!self.applying && self.selected) self.selected(text.selectedRange);
}
- (BOOL)locked { return [self.model[@"disabled"] boolValue]; }
- (BOOL)textViewShouldBeginEditing:(UITextView *)text { (void)text; if (!self.locked) self.editing = YES; return !self.locked; }
- (void)textViewDidBeginEditing:(UITextView *)text { (void)text; self.hasFocus = YES; if (self.focused) self.focused(YES); }
- (void)textViewDidEndEditing:(UITextView *)text { (void)text; self.hasFocus = NO; self.editing = NO; if (self.focused) self.focused(NO); }
@end
#endif
