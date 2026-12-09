// Run with the same macOS SDK as the bridge; exercises the actual native picker model.
// These AppKit input checks do not instantiate the separately compiled SwiftUI surface.
void *ng_segments_create(void *context, void (*callback)(void *, const char *)) { (void)context; (void)callback; return 0; }
void *ng_segments_view(void *host) { (void)host; return 0; }
void *ng_segments_controller(void *host) { (void)host; return 0; }
void ng_segments_update(void *host, const char *json, const void *images) { (void)host; (void)json; (void)images; }
void ng_segments_position(void *host, double position) { (void)host; (void)position; }
void ng_segments_follow(void *host, void *webview) { (void)host; (void)webview; }
void ng_segments_release(void *host) { (void)host; }
void ng_segments_invalidate(void *host) { (void)host; }
#import "../native/GlassBridge.m"
#include "ApplePresentations.m"
static void captureHover(void *context, const char *json) {
    NSMutableArray *events = (__bridge NSMutableArray *)context;
    [events addObject:[NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:json] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil]];
}
@interface NGShortcutTestWebView : WKWebView
@property(nonatomic, strong) NSMutableArray<NSString *> *scripts;
@end
@implementation NGShortcutTestWebView
- (void)evaluateJavaScript:(NSString *)script completionHandler:(void (^)(id, NSError *))completion {
    (void)completion; [self.scripts addObject:script];
}
@end
@interface NGGeometryTestWebView : WKWebView
@property(nonatomic) BOOL flippedGeometry;
@end
@implementation NGGeometryTestWebView
- (BOOL)isFlipped { return self.flippedGeometry; }
@end

static void checkVerticalResize(void) {
    for (NSNumber *flippedParent in @[@NO, @YES]) for (NSNumber *flippedWeb in @[@NO, @YES]) {
        NSView *parent = [(flippedParent.boolValue ? NGHost.class : NSView.class) alloc];
        parent = [parent initWithFrame:NSMakeRect(0, 0, 800, 600)];
        NGGeometryTestWebView *webview = [[NGGeometryTestWebView alloc] initWithFrame:parent.bounds];
        webview.flippedGeometry = flippedWeb.boolValue;
        webview.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        [parent addSubview:webview];
        NGSurface *surface = [NGSurface new]; surface.webview = webview; [parent addSubview:surface.clip];
        NSDictionary *item = @{@"id":@"action", @"title":@"Status", @"frame":@{@"x":@0,@"y":@0,@"width":@80,@"height":@40}};
        NSMutableDictionary *model = [@{@"presentation":@"buttons", @"compact":@YES, @"visible":@YES, @"frame":@{@"x":@20,@"y":@20,@"width":@80,@"height":@40}, @"viewport":@{@"x":@0,@"y":@0,@"width":@800,@"height":@600}, @"items":@[item]} mutableCopy];
        [surface apply:model]; NSButton *button = surface.buttons[@"action"];
        [button highlight:YES];
        for (NSNumber *height in @[@720, @480, @600]) {
            [parent setFrameSize:NSMakeSize(800, height.doubleValue)];
            CGFloat expectedY = parent.isFlipped ? 20 : height.doubleValue - 60;
            NSCAssert(fabs([parent convertRect:surface.host.bounds fromView:surface.host].origin.y - expectedY) < 0.01, @"Native host stays top-pinned before the web resize message");
            [surface move:model];
            NSCAssert(fabs([parent convertRect:surface.host.bounds fromView:surface.host].origin.y - expectedY) < 0.01, @"An in-flight old viewport cannot shift the native header vertically");
            model[@"viewport"] = @{@"x":@0,@"y":@0,@"width":@800,@"height":height};
            [surface apply:model];
            NSCAssert(fabs([parent convertRect:surface.host.bounds fromView:surface.host].origin.y - expectedY) < 0.01 && surface.buttons[@"action"] == button && button.cell.isHighlighted, @"The new viewport keeps geometry and the existing native interaction");
        }
        for (NSNumber *top in @[@600, @40, @0, @600]) {
            model[@"clip"] = @{@"x":@0,@"y":@0,@"width":@800,@"height":top};
            [surface move:model];
            CGRect expected = NSMakeRect(0, parent.isFlipped ? 0 : 600 - top.doubleValue, 800, top.doubleValue);
            NSCAssert(NSEqualRects(surface.clip.frame, expected), @"Sheet clipping follows CSS top coordinates with either native axis direction");
            NSCAssert(NSEqualRects(surface.clip.bounds, expected), @"Clipping does not translate the retained controls");
            NSCAssert(surface.buttons[@"action"] == button && button.cell.isHighlighted && !surface.host.hidden, @"Even a fully covered surface retains its native material and interaction state");
            NSCAssert(surface.clip.clipsToBounds && !surface.clip.layer.mask, @"Bounds clip preserves live glass without a compositing mask");
        }
        [model removeObjectForKey:@"clip"]; [surface move:model];
        NSCAssert(NSContainsRect(surface.clip.frame, parent.bounds), @"Dismissal clears the clip without remounting native controls");
        [surface dispose];
        NSCAssert(!surface.clip.superview, @"Disposal removes the clipping container too");
    }
}

static void checkControlArtwork(void) {
    NSDictionary *item = @{@"image": @"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg=="};
    NSImage *image = NGControlImage(item, 18);
    NSCAssert(image && image.isTemplate && NSEqualSizes(image.size, NSMakeSize(18, 18)), @"Application artwork retains native template sizing and state tint");
    NSCAssert(NGControlImage(item, 18) == image, @"Geometry refreshes reuse decoded artwork");
    NSMutableDictionary *avatar = [item mutableCopy]; avatar[@"imageTemplate"] = @NO;
    NSCAssert(!NGControlImage(avatar, 18).isTemplate && NGControlImage(avatar, 18) != image, @"Full-color avatars retain their original colors independently of template icons");
    NSCAssert(!NGControlImage(@{@"image": @"https://example.com/icon.png"}, 18), @"Native controls never load remote artwork");
}

static void checkControlIndicators(void) {
    NSView *parent = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 800, 600)];
    WKWebView *webview = [[WKWebView alloc] initWithFrame:parent.bounds]; [parent addSubview:webview];
    NGSurface *surface = [NGSurface new]; surface.webview = webview; [parent addSubview:surface.clip];
    NSMutableDictionary *item = [@{@"id":@"action", @"title":@"Open panel", @"symbol":@"sidebar.right", @"indicators":@[@"attention", @"accent"], @"frame":@{@"x":@0,@"y":@0,@"width":@40,@"height":@40}} mutableCopy];
    NSMutableDictionary *model = [@{@"presentation":@"buttons", @"compact":@YES, @"visible":@YES, @"frame":@{@"x":@20,@"y":@20,@"width":@40,@"height":@40}, @"viewport":@{@"x":@0,@"y":@0,@"width":@800,@"height":@600}, @"items":@[item]} mutableCopy];
    [surface apply:model]; NSButton *button = surface.buttons[@"action"];
    NSArray *dots = objc_getAssociatedObject(button, &indicatorKey);
    NSCAssert(dots.count == 2, @"Native buttons retain both independent status indicators");
    NSView *first = dots[0]; NSView *second = dots[1];
    [button highlight:YES]; [surface apply:model];
    NSCAssert(button.cell.isHighlighted, @"Geometry refresh preserves the active native press state");
    [button highlight:NO];
    NSCAssert(surface.buttons[@"action"] == button && dots.count == 2 && dots[0] == first && dots[1] == second, @"Rerender reuses the native button and indicator views");
    NSCAssert(![first hitTest:NSMakePoint(4, 4)] && NSContainsRect(button.bounds, first.frame) && NSContainsRect(button.bounds, second.frame), @"Status indicators remain inside the control without intercepting input");
    item[@"disabled"] = @YES; [surface apply:model];
    NSCAssert(fabs(first.layer.opacity - 0.35) < 0.01, @"Disabled controls dim their status indicators");
    item[@"indicators"] = @[@"accent"]; [surface apply:model];
    NSCAssert(dots.count == 1 && !second.superview, @"Removing one indicator detaches its native view");
    item[@"indicators"] = @[]; [surface apply:model];
    NSCAssert(dots.count == 0 && !first.superview && surface.buttons[@"action"] == button, @"Clearing all indicators preserves the native control");
    item[@"disabled"] = @NO; model[@"interactive"] = @NO; [surface apply:model];
    NSCAssert(!surface.host.hidden && !surface.host.allowsInteraction && button.enabled, @"An inactive background retains its native appearance without disabled dimming");
    NSCAssert(![surface.host hitTest:NSMakePoint(20, 20)], @"Inactive native backgrounds pass input to the web navigation overlay");
    model[@"interactive"] = @YES; [surface apply:model];
    NSCAssert(surface.host.allowsInteraction && surface.buttons[@"action"] == button, @"Closing navigation reuses the native button");
    [surface dispose];
}

static void checkOpticalTitle(void) {
    NGSurface *surface = [NGSurface new];
    for (NSNumber *size in @[@14, @16, @18]) {
        for (NSNumber *variant in @[@0, @1, @2, @3]) {
            NSDictionary *item = @{@"id":@"action", @"title":@"Create project", @"symbol":variant.intValue==1 ? @"" : @"plus", @"fontSize":size, @"badge":@(variant.intValue==2 ? 7 : 0), @"disclosure":@(variant.intValue==3), @"frame":@{@"x":@0,@"y":@0,@"width":@240,@"height":@40}};
            [surface applyButtons:@{@"compact":@NO,@"items":@[item]} sx:1 sy:1 headerMaterials:nil animateMaterials:NO];
            NSButton *button = surface.buttons[@"action"];
            NSNumber *baseline = [button.attributedTitle attribute:NSBaselineOffsetAttributeName atIndex:0 effectiveRange:NULL];
            if (size.intValue==14 && variant.intValue==0) NSCAssert(baseline.doubleValue==1, @"The measured plain 14pt image/title pair receives its optical correction");
            else NSCAssert(!baseline, @"Larger fonts, label-only titles, badges and disclosures retain their native baseline");
            NSCAssert(button.font.pointSize==size.doubleValue && NSEqualSizes(button.frame.size, NSMakeSize(240,40)), @"Optical alignment preserves the font and control geometry");
        }
    }
    [surface dispose];
}

static void checkFilterPillTint(void) {
    if (@available(macOS 26.0, *)) {
        NGSurface *surface = [NGSurface new];
        NSMutableDictionary *item = [@{@"id":@"status", @"title":@"Status", @"symbol":@"checkmark", @"disclosure":@YES, @"badge":@1,
            @"frame":@{@"x":@0, @"y":@0, @"width":@180, @"height":@40}} mutableCopy];
        for (NSNumber *dark in @[@NO, @YES]) {
            NSDictionary *model = @{@"presentation":@"buttons", @"dark":dark, @"items":@[item], @"selectedTint":dark.boolValue ? @0xaf7cff : @0x8242eb};
            [surface applyButtons:model sx:1 sy:1 headerMaterials:nil animateMaterials:NO];
            NSButton *button = surface.buttons[@"status"];
            NSColor *ink = [button.attributedTitle attribute:NSForegroundColorAttributeName atIndex:0 effectiveRange:NULL];
            NSCAssert(button.contentTintColor && [button.contentTintColor isEqual:ink], @"Filter text and template icons share the accent");
            NSCAssert(button.bezelColor && button.bezelColor.alphaComponent < 0.2, @"Active filters use a translucent accent on the native glass bezel");
            item[@"badge"] = @0;
            [surface applyButtons:model sx:1 sy:1 headerMaterials:nil animateMaterials:NO];
            NSCAssert(!button.bezelColor && !button.contentTintColor, @"Resetting a filter restores neutral glass and system content tint");
            item[@"badge"] = @1;
        }
        [surface dispose];
    }
}

static void checkSearchOwnerHandoff(void) {
    NSView *parent = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 800, 600)];
    WKWebView *webview = [[WKWebView alloc] initWithFrame:parent.bounds]; [parent addSubview:webview];
    NGSurface *surface = [NGSurface new]; surface.webview = webview; [parent addSubview:surface.clip];
    NSMutableDictionary *item = [@{@"id":@"search", @"title":@"Search", @"symbol":@"", @"frame":@{@"x":@0,@"y":@0,@"width":@40,@"height":@40}, @"search":@{@"value":@"old",@"revision":@3}} mutableCopy];
    NSMutableDictionary *model = [@{@"id":@"header-search",@"generation":@1,@"presentation":@"search",@"visible":@YES,@"frame":@{@"x":@20,@"y":@20,@"width":@40,@"height":@40},@"viewport":@{@"x":@0,@"y":@0,@"width":@800,@"height":@600},@"items":@[item]} mutableCopy];
    [surface apply:model]; NGSearch *search = surface.search; NSView *host = surface.host;
    NSCAssert(search.nativeEditRevision == 3, @"The old route has native edits");
    NSCAssert([objc_getAssociatedObject(search.collapsedButton, &indicatorKey) count] == 1, @"A folded search marks the query that still applies");
    model[@"generation"] = @2; model[@"interactive"] = @NO;
    item[@"search"] = @{@"value":@"",@"revision":@0}; [surface apply:model];
    NSCAssert(surface.search == search && surface.host == host && !host.hidden, @"A new route retains the native search host");
    NSCAssert(search.nativeEditRevision == 0 && [search.field.stringValue isEqualToString:@""], @"A new owner resets native edit revisions and applies its initial value");
    NSCAssert([objc_getAssociatedObject(search.collapsedButton, &indicatorKey) count] == 0, @"An empty search has no mark");
    NSCAssert(!surface.host.allowsInteraction && !search.hasFocus && !surface.picker, @"Handoff closes old editing and picker interaction");
    model[@"interactive"] = @YES; [surface apply:model];
    NSCAssert(surface.host.allowsInteraction && surface.search == search, @"The applied successor restores interaction without recreation");
    [surface dispose];
}

static void checkSearchCancel(void) {
    NGSearch *search = [[NGSearch alloc] initWithGlass:YES];
    [search apply:@{@"value":@"Ada", @"revision":@3}];
    NSMutableArray<NSString *> *changes = [NSMutableArray new];
    search.changed = ^(NSString *value) { [changes addObject:value]; };
    [search cancelQuery];
    NSCAssert([search.field.stringValue isEqualToString:@""], @"Cancel empties the field");
    NSCAssert(changes.count == 1 && [changes[0] isEqualToString:@""] && search.nativeEditRevision == 4, @"Cancel reports the empty query at a newer revision, so the page clears its own");
    [search apply:@{@"value":@"Ada", @"revision":@3}];
    NSCAssert([search.field.stringValue isEqualToString:@""], @"The page's older query does not come back over the cancel");
    [changes removeAllObjects]; [search cancelQuery];
    NSCAssert(changes.count == 0, @"Cancelling an empty search reports nothing");
}

static void captureDate(void *context, const char *json) {
    NSMutableArray *answers = (__bridge NSMutableArray *)context;
    [answers addObject:[NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:json] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil]];
}

/** The date picker takes the app's locale, not the Mac's, and answers once with the chosen day. */
static void checkDatePicker(void) {
    NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(100, 100, 600, 500) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
    WKWebView *webview = [[WKWebView alloc] initWithFrame:window.contentView.bounds];
    [window.contentView addSubview:webview]; [window orderFront:nil];
    NSMutableArray *answers = [NSMutableArray new];
    const char *request = "{\"value\":\"2026-12-01\",\"locale\":\"ru\",\"label\":\"Срок\",\"clearTitle\":\"Очистить\",\"anchor\":{\"x\":20,\"y\":20,\"width\":200,\"height\":40},\"viewport\":{\"x\":0,\"y\":0,\"width\":600,\"height\":500}}";
    native_glass_pick_date((__bridge void *)webview, request, (__bridge void *)answers, captureDate);
    NSPopover *popover = objc_getAssociatedObject(webview, &NGDatePopoverKey);
    NGDatePopoverController *controller = (NGDatePopoverController *)popover.contentViewController;
    NSCAssert(popover.shown && controller.picker, @"The date picker opens in a popover");
    NSCAssert([controller.picker.locale.languageCode isEqual:@"ru"] && controller.picker.calendar.firstWeekday == 2, @"The picker writes Russian and starts the week on Monday");
    NSCAssert([NGDayFromDate(controller.picker.dateValue, controller.state.calendar) isEqual:@"2026-12-01"], @"The picker opens on the field's day");
    controller.picker.dateValue = NGDateFromDay(@"2026-12-15", controller.state.calendar);
    [controller picked:controller.picker];
    NSCAssert(answers.count == 0, @"Choosing a day keeps the popover open");
    [controller popoverDidClose:[NSNotification notificationWithName:NSPopoverDidCloseNotification object:popover]];
    [controller popoverDidClose:[NSNotification notificationWithName:NSPopoverDidCloseNotification object:popover]];
    NSCAssert(answers.count == 1 && [answers[0][@"result"] isEqual:@"2026-12-15"], @"Closing answers once with the chosen day");
    [popover close];
    [window close];
}

int main(void) { @autoreleasepool {
    [NSApplication sharedApplication];
    checkVerticalResize();
    checkPresentations();
    checkControlArtwork();
    checkControlIndicators();
    checkOpticalTitle();
    checkFilterPillTint();
    checkSearchOwnerHandoff();
    checkSearchCancel();
    checkDatePicker();
    for (NSNumber *count in @[@0, @1, @12, @123]) {
        NSAttributedString *title = NGButtonTitle(@"Status", [NSFont systemFontOfSize:14], YES, YES, count.unsignedIntegerValue, NO, NO, nil);
        __block NSUInteger attachments = 0;
        [title enumerateAttribute:NSAttachmentAttributeName inRange:NSMakeRange(0, title.length) options:0 usingBlock:^(id value, NSRange range, BOOL *stop) {
            (void)range; (void)stop;
            if (value) attachments++;
        }];
        NSCAssert(attachments == (count.unsignedIntegerValue ? 2 : 1), @"Badge and disclosure stay inside the native title; zero has no badge");
    }
    NSTextAttachment *one = NGBadgeAttachment(1, 14, 10, YES, NO, nil, NO);
    NSTextAttachment *many = NGBadgeAttachment(123, 14, 10, YES, NO, nil, NO);
    NSCAssert(many.bounds.size.width > one.bounds.size.width && one.bounds.size.height == many.bounds.size.height, @"Badge width follows digits without changing button height");
    NSCAssert(NGBadgeAttachment(1, 14, 10, YES, NO, nil, NO).image == one.image, @"Geometry updates reuse badge artwork");
    NSCAssert(NGBadgeAttachment(1, 14, 10, YES, YES, nil, NO).image != one.image, @"Appearance changes get their own badge artwork");
    NSCAssert(NGBadgeAttachment(1, 14, 10, NO, NO, nil, NO).image != one.image, @"Disabled badges have their own legible artwork");
    NSWindow *window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 320, 100) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
    window.releasedWhenClosed = NO;
    NGSearch *search = [[NGSearch alloc] initWithGlass:YES];
    [search layoutInFrame:NSMakeRect(0, 0, 40, 40)]; [window.contentView addSubview:search.view];
    if (@available(macOS 26.0, *)) NSCAssert(((NSGlassEffectView *)search.editingView).cornerRadius == 20, @"Collapsed search is a circle");
    [search layoutInFrame:NSMakeRect(0, 0, 300, 40)];
    NSSearchField *persistentField = search.field;
    [search layoutInFrame:NSMakeRect(0, 0, 40, 40)];
    NSCAssert(!search.collapsedButton.hidden && search.editingView.hidden, @"Collapsed glass search is a real native button");
    NSRect restImage = [search.collapsedButton.cell imageRectForBounds:search.collapsedButton.bounds];
    restImage = [search.view convertRect:restImage fromView:search.collapsedButton];
    [search.collapsedButton performClick:nil];
    NSCAssert(search.hasFocus && search.collapsedButton.hidden && !search.editingView.hidden && search.field == persistentField, @"Native search activation reveals the existing editor and accepts focus");
    [search layoutInFrame:NSMakeRect(0, 0, 280, 40)];
    NSCAssert(search.field == persistentField && search.field.currentEditor, @"Expansion preserves the active native editor");
    [search blur]; [search layoutInFrame:NSMakeRect(0, 0, 40, 40)];
    NSCAssert(!search.hasFocus && !search.collapsedButton.hidden && search.editingView.hidden, @"Cancel and collapse restore the native button without recreating the field");
    [search layoutInFrame:NSMakeRect(0, 0, 280, 40)];
    [search.view layoutSubtreeIfNeeded];
    if (@available(macOS 26.0, *)) NSCAssert(((NSGlassEffectView *)search.editingView).cornerRadius == 20, @"Expanded search retains the pill radius");
    NSRect focusBounds = [search.view convertRect:search.field.focusRingMaskBounds fromView:search.field];
    NSCAssert(NSEqualRects(focusBounds, search.view.bounds), @"AppKit focus mask follows the outer glass bounds");
    [search apply:@{@"value": @"", @"placeholder": @"Search"}];
    __block BOOL focused = NO;
    search.focused = ^(BOOL value) { focused = value; };
    [search focus];
    NSCAssert(focused, @"Search reports focus before text is entered");
    NSTextView *editor = (NSTextView *)search.field.currentEditor;
    NSRect editorBounds = [search.field convertRect:editor.bounds fromView:editor];
    NSRect textBounds = [(NSSearchFieldCell *)search.field.cell searchTextRectForBounds:search.field.bounds];
    NSSearchFieldCell *searchCell = (NSSearchFieldCell *)search.field.cell;
    NSRect iconBounds = [searchCell searchButtonRectForBounds:search.field.bounds];
    NSRect expandedImage = [searchCell.searchButtonCell imageRectForBounds:iconBounds];
    expandedImage = [search.view convertRect:expandedImage fromView:search.field];
    NSCAssert(fabs(NSMidX(expandedImage) - NSMidX(restImage)) < 0.5 && fabs(NSMidY(expandedImage) - NSMidY(restImage)) < 0.5, @"Expanding search keeps the magnifier at its resting center");
    NSCAssert(fabs(NSMidY(editorBounds) - NSMidY(search.field.bounds)) <= 0.5, @"The native caret editor is centered to AppKit's frame rounding");
    NSCAssert(fabs(NSMidY(textBounds) - NSMidY(search.field.bounds)) < 0.5, @"The native input text remains vertically centered");
    NSCAssert(NSHeight(textBounds) == ceil(search.field.font.ascender - search.field.font.descender + search.field.font.leading), @"Placeholder and editor use the centered font line rather than the taller field bounds");
    NSRect fieldBounds = [search.view convertRect:search.field.bounds fromView:search.field];
    NSCAssert(fabs(NSMidY(fieldBounds) - NSMidY(search.view.bounds)) < 0.5, @"The native field is centered in its glass capsule");
    NSCAssert(NSMinX(editorBounds) >= NSMinX(textBounds), @"Focused borderless editor starts after the native search icon");
    [editor insertText:@"a" replacementRange:NSMakeRange(NSNotFound, 0)];
    [editor insertText:@"b" replacementRange:NSMakeRange(NSNotFound, 0)];
    NSCAssert(search.nativeEditRevision == 2, @"Each native edit advances its revision");
    NSRange selection = editor.selectedRange;
    [search apply:@{@"value": @"", @"placeholder": @"Search"}];
    NSCAssert(search.field.currentEditor == editor && [search.field.stringValue isEqual:@"ab"] && NSEqualRanges(editor.selectedRange, selection), @"Geometry updates retain the active editor, text and caret");
    [search apply:@{@"value": @"a", @"revision": @1, @"placeholder": @"Updated"}];
    NSCAssert([search.field.stringValue isEqual:@"ab"] && NSEqualRanges(editor.selectedRange, selection) && search.nativeEditRevision == 2, @"A stale echo cannot replace newer native text or move the caret");
    NSCAssert([search.field.placeholderString isEqual:@"Updated"], @"Stale text does not prevent placeholder updates");
    [search apply:@{@"value": @"", @"revision": @3}];
    NSCAssert(!search.field.stringValue.length && search.nativeEditRevision == 3, @"A newer programmatic revision can clear the editor");
    [window makeFirstResponder:window.contentView];
    NSCAssert(!focused, @"Changing native first responder ends search focus");
    [window close];
    NGPicker *picker = [NGPicker new];
    NSDictionary *model = @{@"title": @"Filters", @"multiple": @YES, @"searchable": @YES, @"items": @[
        @{@"id": @"a", @"title": @"Alpha", @"group": @"Choice", @"selectionMode": @"single", @"selected": @YES},
        @{@"id": @"b", @"title": @"Beta", @"group": @"Choice", @"selectionMode": @"single"},
        @{@"id": @"check", @"title": @"Check", @"group": @"Choice", @"selectionMode": @"multiple", @"selected": @YES},
        @{@"id": @"more", @"title": @"More", @"selectionMode": @"action"},
        @{@"id": @"disabled", @"title": @"Unavailable", @"disabled": @YES},
        @{@"id": @"assigned", @"title": @"Assigned to me", @"selectionMode": @"toggle"}]};
    __block int events = 0;
    __block BOOL selected = NO;
    picker.changed = ^(NSString *identifier, BOOL value) { (void)identifier; events++; selected = value; };
    [picker apply:model];
    NSButton *radio = (NSButton *)[picker tableView:picker.table viewForTableColumn:picker.table.tableColumns[0] row:1];
    NSButton *checkbox = (NSButton *)[picker tableView:picker.table viewForTableColumn:picker.table.tableColumns[0] row:3];
    NSCAssert(radio.alignment == NSTextAlignmentLeft && checkbox.alignment == NSTextAlignmentLeft, @"Native row titles align to their leading selection indicator");
    [picker choose:1]; // Group header occupies row zero.
    NSCAssert(selected && [picker.model[@"items"][0][@"selected"] boolValue], @"Selected radio stays selected");
    [picker choose:2];
    NSCAssert(![picker.model[@"items"][0][@"selected"] boolValue] && [picker.model[@"items"][1][@"selected"] boolValue], @"Radio clears only its group alternatives");
    NSCAssert([picker.model[@"items"][2][@"selected"] boolValue], @"Radio leaves checkbox in same group unchanged");
    [picker choose:4];
    NSCAssert(selected && ![picker.model[@"items"][3][@"selected"] boolValue], @"Action emits true without a selected state");
    [picker choose:5];
    NSCAssert(events == 3, @"Disabled choices emit nothing");
    picker.search.changed(@"Bet");
    [picker apply:model];
    NSCAssert([picker.model[@"query"] isEqual:@"Bet"] && picker.rows.count == 2, @"Uncontrolled query survives external options update");
    NGPicker *singlePicker = [NGPicker new];
    NSMutableDictionary *singleModel = [model mutableCopy]; singleModel[@"multiple"] = @NO;
    [singlePicker apply:singleModel];
    [singlePicker choose:3];
    NSCAssert(!singlePicker.closing && ![singlePicker.model[@"items"][2][@"selected"] boolValue], @"Checkbox footer toggles without closing a single-choice picker");
    [singlePicker choose:4];
    NSCAssert(!singlePicker.closing, @"Action footer leaves a single-choice picker open");
    NSStackView *toggleRow = (NSStackView *)[singlePicker tableView:singlePicker.table viewForTableColumn:singlePicker.table.tableColumns[0] row:6];
    NSSwitch *toggle = (NSSwitch *)toggleRow.arrangedSubviews.lastObject;
    NSCAssert([toggle isKindOfClass:NSSwitch.class] && toggle.state == NSControlStateValueOff, @"Independent choice uses a native switch");
    [NSApp sendAction:toggle.action to:toggle.target from:toggle];
    NSCAssert(!singlePicker.closing && [singlePicker.model[@"items"][5][@"selected"] boolValue], @"Switch toggles without closing the picker");
    NSCAssert([singlePicker.model[@"items"][0][@"selected"] boolValue] && ![singlePicker.model[@"items"][2][@"selected"] boolValue], @"Switch leaves other choices alone");
    [singlePicker choose:6];
    NSCAssert(![singlePicker.model[@"items"][5][@"selected"] boolValue], @"Switch can be turned off");
    [singlePicker choose:1];
    NSCAssert(singlePicker.closing, @"A single choice closes a single-choice picker");
    NSCAssert(NGPickerRowChecked(@"single", YES) && NGPickerRowChecked(@"multiple", YES), @"A chosen row of either choice takes the UIKit checkmark");
    NSCAssert(!NGPickerRowChecked(@"multiple", NO) && !NGPickerRowChecked(@"single", NO), @"An unchosen row has no mark, not an empty box");
    NSCAssert(!NGPickerRowChecked(@"toggle", YES) && !NGPickerRowChecked(@"action", YES), @"Switches and actions never take the checkmark");
    NGPicker *actionPicker = [NGPicker new];
    NSMutableDictionary *actionModel = [model mutableCopy]; actionModel[@"dismissOnAction"] = @YES;
    [actionPicker apply:actionModel]; [actionPicker choose:4];
    NSCAssert(actionPicker.closing, @"Action menus opt into closing after an action; footer defaults remain open");
    NGPicker *artPicker = [NGPicker new];
    NSString *art = @"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
    NSCAssert(NGPickerImageData(art) && !NGPickerImageData(@"https://example.com/avatar.png"), @"Picker accepts bounded local PNG only");
    [artPicker apply:@{@"title":@"People", @"multiple":@YES, @"items":@[
        @{@"id":@"a", @"title":@"Alice", @"group":@"People", @"image":art, @"selected":@YES},
        @{@"id":@"b", @"title":@"Bot", @"group":@"Assistants"}]}];
    NSCAssert(artPicker.rows.count == 3 && ![artPicker.rows[0][@"header"] boolValue], @"Title-equivalent initial group heading is omitted");
    NSCAssert([artPicker tableView:artPicker.table heightOfRow:1] > [artPicker tableView:artPicker.table heightOfRow:0], @"Subgroup headings have space above the label");
    NSButton *imageRow = (NSButton *)[artPicker tableView:artPicker.table viewForTableColumn:artPicker.table.tableColumns[0] row:0];
    NSTextAttachment *attachment = [imageRow.attributedTitle attribute:NSAttachmentAttributeName atIndex:0 effectiveRange:NULL];
    NSCAssert(attachment.image.isValid && attachment.bounds.size.width == 24 && imageRow.state == NSControlStateValueOn, @"Native checkbox retains its state and 24-point artwork");
    NGPicker *separatedPicker = [NGPicker new];
    [separatedPicker apply:@{@"title":@"Actions", @"items":@[
        @{@"id":@"first", @"title":@"First", @"selectionMode":@"action", @"separatorBefore":@YES},
        @{@"id":@"second", @"title":@"Second", @"selectionMode":@"action", @"separatorBefore":@YES}]}];
    NSCAssert(separatedPicker.rows.count == 3 && [separatedPicker.rows[1][@"separator"] boolValue], @"One divider separates options without a leading divider");
    NSCAssert(![separatedPicker tableView:separatedPicker.table shouldSelectRow:1], @"Divider is not keyboard-selectable");
    __block BOOL dividerEvent = NO; separatedPicker.changed = ^(NSString *identifier, BOOL state) { (void)identifier; (void)state; dividerEvent = YES; };
    [separatedPicker choose:1]; NSCAssert(!dividerEvent, @"Divider cannot activate an action");
    NSView *divider = [separatedPicker tableView:separatedPicker.table viewForTableColumn:separatedPicker.table.tableColumns[0] row:1];
    NSCAssert([divider.subviews.firstObject isKindOfClass:NSBox.class] && ((NSBox *)divider.subviews.firstObject).boxType == NSBoxSeparator, @"Divider uses native AppKit separator");
    NSCAssert(separatedPicker.preferredContentSize.width == 180, @"Short menus shrink to the minimum useful width");
    [separatedPicker apply:@{@"title":@"People", @"query":@"match", @"items":@[
        @{@"id":@"first", @"title":@"First match"},
        @{@"id":@"hidden", @"title":@"Hidden", @"separatorBefore":@YES, @"group":@"Agents"},
        @{@"id":@"second", @"title":@"Second match", @"group":@"Agents"}]}];
    NSCAssert(separatedPicker.rows.count == 4 && [separatedPicker.rows[1][@"separator"] boolValue] &&
        [separatedPicker.rows[2][@"title"] isEqual:@"Agents"], @"The divider and group heading survive when search hides the group's first option");
    NGPicker *folderPicker = [NGPicker new];
    [folderPicker apply:@{@"title":@"Folder", @"items":@[
        @{@"id":@"create", @"title":@"Новая статья", @"selectionMode":@"action", @"image":art},
        @{@"id":@"child", @"title":@"Добавить подпапку", @"selectionMode":@"action", @"image":art},
        @{@"id":@"rename", @"title":@"Переименовать папку", @"selectionMode":@"action", @"separatorBefore":@YES, @"image":art},
        @{@"id":@"delete", @"title":@"Удалить папку", @"selectionMode":@"action", @"image":art}]}];
    NSCAssert(folderPicker.preferredContentSize.width > 180 && folderPicker.preferredContentSize.width < 320, @"Menu width follows native labels and artwork instead of a fixed 320 points");
    NSWindow *menuWindow = [[NSWindow alloc] initWithContentRect:NSMakeRect(200, 200, 700, 500) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
    menuWindow.releasedWhenClosed = NO;
    NSButton *anchor = [NSButton buttonWithTitle:@"Folder" target:nil action:nil]; anchor.frame = NSMakeRect(300, 400, 80, 40);
    [menuWindow.contentView addSubview:anchor]; [menuWindow orderFront:nil];
    NSCAssert([folderPicker showFrom:anchor], @"Real folder popover opens from its native owner");
    [folderPicker.view layoutSubtreeIfNeeded];
    NSRect finalRow = [folderPicker.table rectOfRow:folderPicker.rows.count - 1];
    NSRect visibleRows = ((NSScrollView *)folderPicker.scroll).documentVisibleRect;
    NSCAssert(NSMaxY(finalRow) <= NSMaxY(visibleRows) + 1, @"All four menu rows and their divider fit without clipping the last action");
    NSCAssert(NSWidth(finalRow) <= NSWidth(visibleRows) + 1, @"The native column shrinks with the content-sized popover");
    printf("PICKER METRICS: width=%.0f height=%.0f lastRowBottom=%.0f visibleBottom=%.0f\n", folderPicker.preferredContentSize.width, folderPicker.preferredContentSize.height, NSMaxY(finalRow), NSMaxY(visibleRows));
    [folderPicker close];
    NSString *longTitle = @"Я исполнитель связанной задачи и ответственный за синхронизацию проекта";
    NSDictionary *wideModel = @{@"title":@"Assignee", @"query":@"", @"items":@[@{@"id":@"long", @"title":longTitle, @"image":art, @"imageTemplate":@YES}, @{@"id":@"short", @"title":@"Short"}]};
    [folderPicker apply:wideModel];
    CGFloat completeWidth = ceil([longTitle sizeWithAttributes:@{NSFontAttributeName:[NSFont systemFontOfSize:14]}].width + 92);
    NSCAssert(folderPicker.preferredContentSize.width > 360 && folderPicker.preferredContentSize.width >= MIN(completeWidth, NSWidth(menuWindow.contentView.bounds) - 32), @"Localized options size to their complete text, artwork and controls");
    CGFloat expandedWidth = folderPicker.preferredContentSize.width;
    NSMutableDictionary *filtered = [wideModel mutableCopy]; filtered[@"query"] = @"Short"; [folderPicker apply:filtered];
    NSCAssert(folderPicker.preferredContentSize.width == expandedWidth, @"Searching keeps the width of all original options");
    [menuWindow setContentSize:NSMakeSize(280, 500)]; [folderPicker updatePreferredSize];
    NSCAssert(folderPicker.preferredContentSize.width <= 248, @"Narrow windows bound the native picker without a fixed content cap");
    [menuWindow setContentSize:NSMakeSize(700, 500)];
    [folderPicker apply:wideModel];
    for (NSAppearanceName appearance in @[NSAppearanceNameAqua, NSAppearanceNameDarkAqua]) {
        NSAppearance *theme = [NSAppearance appearanceNamed:appearance];
        anchor.appearance = theme;
        [theme performAsCurrentDrawingAppearance:^{
            NSButton *row = (NSButton *)[folderPicker tableView:folderPicker.table viewForTableColumn:folderPicker.table.tableColumns[0] row:0];
            NSTextAttachment *icon = [row.attributedTitle attribute:NSAttachmentAttributeName atIndex:0 effectiveRange:NULL];
            NSCAssert(icon.image, @"The measured row retains its template artwork after clearing search");
            NSBitmapImageRep *pixels = [[NSBitmapImageRep alloc] initWithData:icon.image.TIFFRepresentation];
            NSColor *actual = [[pixels colorAtX:pixels.pixelsWide/2 y:pixels.pixelsHigh/2] colorUsingColorSpace:NSColorSpace.deviceRGBColorSpace];
            NSColor *expected = [NSColor.labelColor colorUsingColorSpace:NSColorSpace.deviceRGBColorSpace];
            printf("PICKER COLOR %s actual %.3f %.3f %.3f expected %.3f %.3f %.3f\n", appearance.UTF8String, actual.redComponent, actual.greenComponent, actual.blueComponent, expected.redComponent, expected.greenComponent, expected.blueComponent); fflush(stdout);
            NSCAssert(fabs(actual.redComponent - expected.redComponent) < 0.03 && fabs(actual.greenComponent - expected.greenComponent) < 0.03 && fabs(actual.blueComponent - expected.blueComponent) < 0.03, @"Monochrome picker icons render with the native light/dark label color");
        }];
    }
    NGShortcutTestWebView *webview = [[NGShortcutTestWebView alloc] initWithFrame:menuWindow.contentView.bounds]; webview.scripts = [NSMutableArray new];
    [menuWindow.contentView addSubview:webview];
    NGSurface *surface = [NGSurface new]; surface.webview = webview; surface.host.frame = menuWindow.contentView.bounds;
    [menuWindow.contentView addSubview:surface.host]; surface.search = [[NGSearch alloc] initWithGlass:YES];
    [surface.search layoutInFrame:NSMakeRect(20, 300, 240, 40)]; [surface.host addSubview:surface.search.view]; [surface.search focus];
    NSEvent *find = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:NSEventModifierFlagCommand timestamp:0 windowNumber:menuWindow.windowNumber context:nil characters:@"f" charactersIgnoringModifiers:@"f" isARepeat:NO keyCode:3];
    NSCAssert([surface handleFindEvent:find] && [surface handleFindEvent:find] && webview.scripts.count == 2, @"Repeated Command-F reaches the same webview while the native search editor owns focus");
    NSEvent *modifiedFind = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:NSEventModifierFlagCommand | NSEventModifierFlagShift timestamp:0 windowNumber:menuWindow.windowNumber context:nil characters:@"F" charactersIgnoringModifiers:@"F" isARepeat:NO keyCode:3];
    NSCAssert(![surface handleFindEvent:modifiedFind], @"Command-Shift-F is not consumed by workspace find");
    [menuWindow makeFirstResponder:webview];
    NSCAssert(![surface handleFindEvent:find], @"Webview shortcuts are not duplicated when no native control owns focus");
    surface.picker = [NGPicker new]; [surface.picker apply:model];
    NSCAssert([surface.picker showFrom:anchor], @"Searchable native picker opens");
    NSEvent *pickerFind = [NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:NSEventModifierFlagCommand timestamp:0 windowNumber:surface.picker.view.window.windowNumber context:nil characters:@"f" charactersIgnoringModifiers:@"f" isARepeat:NO keyCode:3];
    NSCAssert([surface handleFindEvent:pickerFind] && surface.picker.closing && webview.scripts.count == 3, @"Command-F leaves the owned popover and requests workspace find");
    [surface.search blur]; [surface.search layoutInFrame:NSMakeRect(20, 300, 40, 40)];
    NSCAssert([menuWindow makeFirstResponder:surface.search.collapsedButton] && [surface handleFindEvent:find] && webview.scripts.count == 4, @"Command-F also reaches the webview from the collapsed native search button");
    [surface dispose]; NSCAssert(!surface.keyMonitor, @"Disposal releases the local event monitor");
    NGSurface *hoverSurface = [NGSurface new];
    NSMutableArray *hoverEvents = [NSMutableArray new];
    hoverSurface.configuration = @{@"id":@"hover-surface", @"items":@[@{@"id":@"picker", @"picker":model}]};
    hoverSurface.context = (__bridge void *)hoverEvents; hoverSurface.action = captureHover;
    [hoverSurface hover:@"picker" entered:YES]; [hoverSurface hover:@"picker" entered:NO];
    NSCAssert(hoverEvents.count == 2 && [hoverEvents[0][@"type"] isEqual:@"hover"] && [hoverEvents[0][@"surfaceId"] isEqual:@"hover-surface"] && [hoverEvents[0][@"itemId"] isEqual:@"picker"] && [hoverEvents[0][@"entered"] boolValue] && ![hoverEvents[1][@"entered"] boolValue], @"Picker buttons emit scoped hover entry and exit for the guest callback");
    hoverSurface.host.hidden = YES; [hoverSurface hover:@"picker" entered:YES];
    [hoverSurface dispose]; [hoverSurface hover:@"picker" entered:YES];
    NSCAssert(hoverEvents.count == 2, @"Hidden and disposed surfaces cannot emit hover events");
    [menuWindow close];
    printf("NATIVE INPUT CHECKS PASS: focus, caret, stale revisions, radio, checkbox, action, disabled, query retention, date picker locale\n");
} return 0; }
