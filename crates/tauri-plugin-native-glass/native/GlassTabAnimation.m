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
#endif
