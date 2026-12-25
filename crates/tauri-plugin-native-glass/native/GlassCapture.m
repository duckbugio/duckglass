// A picture of the page the webview shows. Included by GlassBridge.m.

/** The longest side of the picture in points: readable text, a few hundred kilobytes. */
static const CGFloat NGCaptureSide = 1400;

/** Answers `done` once with `{result: <JPEG in base64>}` or `{error}`. */
void native_glass_capture(void *view, const char *request, void *context, NGShareCallback done) {
    @autoreleasepool {
        void (^answer)(NSDictionary *) = ^(NSDictionary *value) {
            char *json = NGJSON(value);
            done(context, json);
            free(json);
        };
        NSDictionary *value = request ? [NSJSONSerialization JSONObjectWithData:[[NSString stringWithUTF8String:request] dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil] : nil;
        WKWebView *webview = NGPresentationWebView((__bridge WKWebView *)view, [value isKindOfClass:NSDictionary.class] ? value[@"presentationId"] : nil);
        CGSize size = webview.bounds.size;
        if (!webview.window || size.width <= 0 || size.height <= 0) { answer(@{@"error": @"There is no page to capture"}); return; }
#if TARGET_OS_OSX
        CGFloat scale = webview.window.backingScaleFactor;
#else
        CGFloat scale = webview.window.screen.scale;
#endif
        WKSnapshotConfiguration *configuration = [WKSnapshotConfiguration new];
        // The width is in points and the picture has the screen's scale.
        configuration.snapshotWidth = @(floor(size.width * MIN(1, NGCaptureSide / (MAX(size.width, size.height) * scale))));
        [webview takeSnapshotWithConfiguration:configuration completionHandler:^(
#if TARGET_OS_OSX
            NSImage *image,
#else
            UIImage *image,
#endif
            NSError *error) {
            (void)error;
            // The page is transparent over the native background and a JPEG has no alpha, so it
            // goes over the theme's own colour.
#if TARGET_OS_OSX
            NSImage *page = image ? [NSImage imageWithSize:image.size flipped:NO drawingHandler:^BOOL(NSRect rect) {
                [webview.effectiveAppearance performAsCurrentDrawingAppearance:^{ [NSColor.windowBackgroundColor setFill]; NSRectFill(rect); }];
                [image drawInRect:rect];
                return YES;
            }] : nil;
            NSData *tiff = page.TIFFRepresentation;
            NSBitmapImageRep *bitmap = tiff ? [NSBitmapImageRep imageRepWithData:tiff] : nil;
            NSData *jpeg = [bitmap representationUsingType:NSBitmapImageFileTypeJPEG properties:@{NSImageCompressionFactor: @0.8}];
#else
            NSData *jpeg = nil;
            if (image) {
                UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat new];
                format.scale = image.scale;
                format.opaque = YES;
                CGRect rect = (CGRect){CGPointZero, image.size};
                jpeg = [[[UIGraphicsImageRenderer alloc] initWithSize:image.size format:format] JPEGDataWithCompressionQuality:0.8 actions:^(UIGraphicsImageRendererContext *drawing) {
                    [[UIColor.systemBackgroundColor resolvedColorWithTraitCollection:webview.traitCollection] setFill];
                    [drawing fillRect:rect];
                    [image drawInRect:rect];
                }];
            }
#endif
            if (jpeg.length) answer(@{@"result": [jpeg base64EncodedStringWithOptions:0]});
            else answer(@{@"error": @"The page could not be captured"});
        }];
    }
}
