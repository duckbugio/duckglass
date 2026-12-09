// The system share sheet for a link. Included by GlassBridge.m.
typedef void (*NGShareCallback)(void *, const char *);

#if TARGET_OS_OSX
/** Answers the sharing service picker once: a chosen service, or none. */
@interface NGSharePickerAnswer : NSObject <NSSharingServicePickerDelegate>
@property(nonatomic, copy) void (^answer)(NSDictionary *value);
@end
@implementation NGSharePickerAnswer
- (void)sharingServicePicker:(NSSharingServicePicker *)picker didChooseSharingService:(NSSharingService *)service {
    (void)picker;
    void (^reply)(NSDictionary *) = self.answer;
    self.answer = nil;
    if (reply) reply(@{@"result": service ? @"shared" : @"cancelled"});
}
- (void)dealloc { if (self.answer) self.answer(@{@"result": @"cancelled"}); }
@end
static char NGSharePickerKey;
#endif

/**
 * Offers `url` (with `title`) to the system share sheet, anchored to the control that asked in the
 * webview's CSS coordinates (a popover on iPad and macOS), and calls `done` once with
 * `{result: "shared" | "cancelled"}` or `{error}`.
 */
void native_glass_share(void *view, const char *request, void *context, NGShareCallback done) {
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
            if (![value isKindOfClass:NSDictionary.class]) { answer(@{@"error": @"Invalid share request"}); return; }
            webview = NGPresentationWebView(webview, value[@"presentationId"]);
            NSURL *url = [value[@"url"] isKindOfClass:NSString.class] ? [NSURL URLWithString:value[@"url"]] : nil;
            if (!url || !webview.window) { answer(@{@"error": @"Native share sheet has nothing to present from"}); return; }
            CGRect viewport = NGRect(value[@"viewport"]);
            CGRect anchor = [value[@"anchor"] isKindOfClass:NSDictionary.class]
                ? NGWebViewRect(webview, NGRect(value[@"anchor"]), viewport)
                : CGRectMake(CGRectGetMidX(webview.bounds), CGRectGetMidY(webview.bounds), 0, 0);
#if TARGET_OS_OSX
            NSSharingServicePicker *picker = [[NSSharingServicePicker alloc] initWithItems:@[url]];
            NGSharePickerAnswer *owner = [NGSharePickerAnswer new];
            owner.answer = answer;
            picker.delegate = owner;
            // The picker and its answer live until the next share from this webview.
            objc_setAssociatedObject(picker, (__bridge const void *)owner, owner, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
            objc_setAssociatedObject(webview, &NGSharePickerKey, picker, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
            [picker showRelativeToRect:anchor ofView:webview preferredEdge:NSRectEdgeMinY];
#else
            UIViewController *presenter = NGSheetPresenter(webview);
            if (!presenter) { answer(@{@"error": @"Native share sheet has nothing to present from"}); return; }
            NSString *title = [value[@"title"] isKindOfClass:NSString.class] ? value[@"title"] : nil;
            NSArray *items = title.length ? @[title, url] : @[url];
            UIActivityViewController *sheet = [[UIActivityViewController alloc] initWithActivityItems:items applicationActivities:nil];
            sheet.completionWithItemsHandler = ^(UIActivityType type, BOOL completed, NSArray *returned, NSError *error) {
                (void)type; (void)returned; (void)error;
                answer(@{@"result": completed ? @"shared" : @"cancelled"});
            };
            sheet.popoverPresentationController.sourceView = webview;
            sheet.popoverPresentationController.sourceRect = anchor;
            sheet.overrideUserInterfaceStyle = webview.traitCollection.userInterfaceStyle;
            [presenter presentViewController:sheet animated:YES completion:nil];
#endif
        } @catch (NSException *exception) {
            (void)exception;
            answer(@{@"error": @"Native share sheet could not be presented"});
        }
    }
}
