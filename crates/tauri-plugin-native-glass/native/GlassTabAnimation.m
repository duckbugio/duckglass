// Public UITabBarItem image updates retain UIKit selection, accessibility and glass.
#if !TARGET_OS_OSX
@interface NGTabIconAnimation : NSObject
@property(nonatomic, weak) UITabBarItem *item;
@property(nonatomic, strong) UIImage *poster;
@property(nonatomic, strong) NSArray<UIImage *> *frames;
@property(nonatomic, strong) CADisplayLink *displayLink;
@property(nonatomic) CFTimeInterval started;
@property(nonatomic) CFTimeInterval duration;
@property(nonatomic) NSInteger frameIndex;
- (void)start:(UITabBarItem *)item frames:(NSArray<UIImage *> *)frames duration:(CFTimeInterval)duration;
- (void)stop;
@end
@implementation NGTabIconAnimation
- (void)start:(UITabBarItem *)item frames:(NSArray<UIImage *> *)frames duration:(CFTimeInterval)duration {
    [self stop];
    if (UIAccessibilityIsReduceMotionEnabled() || frames.count < 2) return;
    self.item = item; self.poster = item.selectedImage; self.frames = frames;
    self.duration = duration; self.started = CACurrentMediaTime(); self.frameIndex = -1;
    self.displayLink = [CADisplayLink displayLinkWithTarget:self selector:@selector(advance:)];
    [self.displayLink addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
}
- (void)advance:(CADisplayLink *)link {
    CFTimeInterval elapsed = link.timestamp - self.started;
    if (!self.item || UIAccessibilityIsReduceMotionEnabled() || elapsed >= self.duration || UIApplication.sharedApplication.applicationState != UIApplicationStateActive) {
        [self stop]; return;
    }
    NSInteger index = MIN(self.frames.count - 1, MAX(0, (NSInteger)floor(elapsed / self.duration * self.frames.count)));
    if (index == self.frameIndex) return;
    self.frameIndex = index;
    self.item.selectedImage = self.frames[index];
}
- (void)stop {
    [self.displayLink invalidate]; self.displayLink = nil;
    self.item.selectedImage = self.poster;
    self.item = nil; self.poster = nil; self.frames = nil;
}
@end

static char tabAnimationAssetsKey;
static NSDictionary *NGTabAnimationAsset(NSDictionary *item, WKWebView *webview) {
    NSString *key = item[@"animationKey"];
    if (![key isKindOfClass:NSString.class]) return nil;
    NSMutableDictionary *assets = objc_getAssociatedObject(webview, &tabAnimationAssetsKey);
    NSDictionary *asset = assets[key];
    if (asset) return asset;
    NSDictionary *animation = item[@"animation"];
    if (![animation isKindOfClass:NSDictionary.class]) return nil;
    // Strong webview ownership matches the JS lease: no key can outlive an evicted batch.
    NSUInteger cost = [animation[@"frames"] count] * 72 * 72 * 4;
    for (NSDictionary *existing in assets.allValues) cost += [existing[@"cost"] unsignedIntegerValue];
    if (assets.count >= 32 || cost > 8 * 1024 * 1024) return nil;
    NSMutableArray<UIImage *> *frames = [NSMutableArray new];
    for (NSString *frame in animation[@"frames"]) {
        UIImage *image = NGControlImage(@{@"image": frame}, 24);
        if (!image) return nil;
        [frames addObject:image];
    }
    if (frames.count < 2) return nil;
    asset = @{@"frames": frames, @"duration": animation[@"duration"], @"cost": @(frames.count * 72 * 72 * 4)};
    if (!assets) {
        assets = [NSMutableDictionary new];
        objc_setAssociatedObject(webview, &tabAnimationAssetsKey, assets, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    }
    assets[key] = asset;
    return asset;
}
/**
 * The bounce of a tab's icon without frames of its own: the icon pressed in and springing past its
 * size back to it, drawn into the icon's own canvas so the item keeps its size, tint and glass.
 */
static char tabBounceKey;
static NSArray<UIImage *> *NGTabBounceFrames(UIImage *image) {
    if (!image || image.size.width <= 0 || image.size.height <= 0) return nil;
    NSArray<UIImage *> *cached = objc_getAssociatedObject(image, &tabBounceKey);
    if (cached) return cached;
    NSMutableArray<UIImage *> *frames = [NSMutableArray new];
    UIGraphicsImageRendererFormat *format = [UIGraphicsImageRendererFormat preferredFormat];
    format.opaque = NO;
    UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:image.size format:format];
    const NSInteger count = 24;
    for (NSInteger index = 0; index < count; index++) {
        CGFloat t = (CGFloat)index / (count - 1);
        // In to 0.84 over the first fifth, then a lightly damped spring back to 1.
        CGFloat scale = t < 0.2 ? 1 - 0.16 * sin(t / 0.2 * M_PI_2)
                                : 1 - 0.16 * exp(-6 * (t - 0.2)) * cos(2.6 * M_PI * (t - 0.2));
        CGSize size = CGSizeMake(image.size.width * scale, image.size.height * scale);
        UIImage *frame = [renderer imageWithActions:^(__unused UIGraphicsImageRendererContext *context) {
            [image drawInRect:CGRectMake((image.size.width - size.width) / 2, (image.size.height - size.height) / 2,
                                         size.width, size.height)];
        }];
        [frames addObject:[frame imageWithRenderingMode:image.renderingMode]];
    }
    objc_setAssociatedObject(image, &tabBounceKey, frames, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    return frames;
}
#endif

