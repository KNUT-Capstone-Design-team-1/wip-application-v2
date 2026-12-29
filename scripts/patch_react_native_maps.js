/* global __dirname */
const fs = require('fs');
const path = require('path');

const PATCH_MARKER = 'WIP_DOUBLE_TAP_TUNING_PATCH';

const replaceOrThrow = (source, target, replacement, label) => {
  if (!source.includes(target)) {
    throw new Error(
      `[patch_react_native_maps] Anchor not found for ${label}. react-native-maps may have been upgraded.`,
    );
  }
  return source.replace(target, replacement);
};

const patchIOSAirMap = (projectRoot) => {
  const filePath = path.join(
    projectRoot,
    'node_modules',
    'react-native-maps',
    'ios',
    'AirMaps',
    'AIRMap.mm',
  );

  if (!fs.existsSync(filePath)) {
    return { filePath, status: 'missing' };
  }

  let content = fs.readFileSync(filePath, 'utf8');
  if (content.includes(PATCH_MARKER)) {
    return { filePath, status: 'already-patched' };
  }

  content = replaceOrThrow(
    content,
    `- (void)updateScrollEnabled;\n- (void)updateZoomEnabled;\n\n@end`,
    `- (void)updateScrollEnabled;\n- (void)updateZoomEnabled;\n- (BOOL)wip_isTouchOnAnnotationOrCallout:(UIView *)view;\n- (void)wip_resetDoubleTapState;\n\n@end\n\n// ${PATCH_MARKER}: 마커 위 더블탭 차단 및 짧은 간격(200ms) 커스텀 더블탭 줌 델리게이트\n@interface WIPMapDoubleTapDelegate : NSObject <UIGestureRecognizerDelegate>\n@property (nonatomic, weak) AIRMap *map;\n- (instancetype)initWithMap:(AIRMap *)map;\n@end\n\n@implementation WIPMapDoubleTapDelegate\n- (instancetype)initWithMap:(AIRMap *)map {\n    if ((self = [super init])) {\n        _map = map;\n    }\n    return self;\n}\n- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldReceiveTouch:(UITouch *)touch {\n    AIRMap *map = self.map;\n    if (!map) {\n        return NO;\n    }\n    if ([map wip_isTouchOnAnnotationOrCallout:touch.view]) {\n        [map wip_resetDoubleTapState];\n        return NO;\n    }\n    return YES;\n}\n- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldRecognizeSimultaneouslyWithGestureRecognizer:(UIGestureRecognizer *)otherGestureRecognizer {\n    return YES;\n}\n@end`,
    'AIRMap.mm interface/delegate',
  );

  content = replaceOrThrow(
    content,
    `    NSMutableArray<UIView *> *_reactSubviews;\n}`,
    `    NSMutableArray<UIView *> *_reactSubviews;\n    UITapGestureRecognizer *_wipDoubleTapTracker;\n    WIPMapDoubleTapDelegate *_wipDoubleTapDelegate;\n    CFTimeInterval _wipLastMapTapTime;\n    CGPoint _wipLastMapTapPoint;\n    BOOL _wipHasLastMapTap;\n}`,
    'AIRMap.mm ivars',
  );

  content = replaceOrThrow(
    content,
    `        _pointsOfInterestFilter = @[];\n        [self listenToMemoryWarnings];`,
    `        _pointsOfInterestFilter = @[];\n        _wipHasLastMapTap = NO;\n        _wipDoubleTapDelegate = [[WIPMapDoubleTapDelegate alloc] initWithMap:self];\n        _wipDoubleTapTracker = [[UITapGestureRecognizer alloc] initWithTarget:self action:@selector(wip_handleMapSingleTap:)];\n        _wipDoubleTapTracker.numberOfTapsRequired = 1;\n        _wipDoubleTapTracker.numberOfTouchesRequired = 1;\n        _wipDoubleTapTracker.cancelsTouchesInView = NO;\n        _wipDoubleTapTracker.delaysTouchesBegan = NO;\n        _wipDoubleTapTracker.delaysTouchesEnded = NO;\n        _wipDoubleTapTracker.delegate = _wipDoubleTapDelegate;\n        [self addGestureRecognizer:_wipDoubleTapTracker];\n        [self listenToMemoryWarnings];`,
    'AIRMap.mm init',
  );

  content = replaceOrThrow(
    content,
    `- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldReceiveTouch:(UITouch *)touch {\n    if ([touch.view isDescendantOfView:self.calloutView])\n        return NO;\n    else\n        return [super gestureRecognizer:gestureRecognizer shouldReceiveTouch:touch];\n}`,
    `- (BOOL)wip_isTouchOnAnnotationOrCallout:(UIView *)view {\n    UIView *current = view;\n    while (current != nil && current != self) {\n        if (current == self.calloutView || [current isKindOfClass:[MKAnnotationView class]]) {\n            return YES;\n        }\n        current = current.superview;\n    }\n    return NO;\n}\n\n- (void)wip_resetDoubleTapState {\n    _wipHasLastMapTap = NO;\n}\n\n- (void)wip_disableNativeDoubleTapInView:(UIView *)root depth:(NSUInteger)depth {\n    if (depth > 4) {\n        return;\n    }\n    for (UIView *subview in root.subviews) {\n        if (subview == self.calloutView || [subview isKindOfClass:[MKAnnotationView class]]) {\n            continue;\n        }\n        for (UIGestureRecognizer *gr in subview.gestureRecognizers) {\n            if (gr != _wipDoubleTapTracker && [gr isKindOfClass:[UITapGestureRecognizer class]]) {\n                UITapGestureRecognizer *tap = (UITapGestureRecognizer *)gr;\n                if (tap.numberOfTapsRequired == 2 && tap.numberOfTouchesRequired == 1 && tap.enabled) {\n                    tap.enabled = NO;\n                }\n            }\n        }\n        [self wip_disableNativeDoubleTapInView:subview depth:depth + 1];\n    }\n}\n\n- (void)didMoveToWindow {\n    [super didMoveToWindow];\n    if (self.window != nil) {\n        [self wip_disableNativeDoubleTapInView:self depth:0];\n    }\n}\n\n- (void)wip_handleMapSingleTap:(UITapGestureRecognizer *)recognizer {\n    if (recognizer.state != UIGestureRecognizerStateEnded) {\n        return;\n    }\n    if (!self.isZoomEnabled) {\n        _wipHasLastMapTap = NO;\n        return;\n    }\n\n    static const CFTimeInterval kWipDoubleTapMaxInterval = 0.20;\n    static const CGFloat kWipDoubleTapMaxDistance = 36.0;\n\n    CFTimeInterval now = CACurrentMediaTime();\n    CGPoint tapPoint = [recognizer locationInView:self];\n\n    if (_wipHasLastMapTap) {\n        CFTimeInterval dt = now - _wipLastMapTapTime;\n        CGFloat dist = hypot(tapPoint.x - _wipLastMapTapPoint.x, tapPoint.y - _wipLastMapTapPoint.y);\n        if (dt > 0 && dt <= kWipDoubleTapMaxInterval && dist <= kWipDoubleTapMaxDistance) {\n            _wipHasLastMapTap = NO;\n            CLLocationCoordinate2D tapCoord = [self convertPoint:tapPoint toCoordinateFromView:self];\n            if (!CLLocationCoordinate2DIsValid(tapCoord)) {\n                return;\n            }\n            MKMapCamera *camera = [self.camera copy];\n            CLLocationDistance minDist = 500.0;\n            if (@available(iOS 13.0, *)) {\n                CLLocationDistance configuredMin = self.cameraZoomRange.minCenterCoordinateDistance;\n                if (configuredMin > 0 && configuredMin != MKMapCameraZoomDefault) {\n                    minDist = configuredMin;\n                }\n            }\n            CLLocationDistance targetDist = MAX(camera.centerCoordinateDistance * 0.5, minDist);\n            camera.centerCoordinate = tapCoord;\n            camera.centerCoordinateDistance = MIN(camera.centerCoordinateDistance, targetDist);\n            [self setCamera:camera animated:YES];\n            return;\n        }\n    }\n\n    _wipHasLastMapTap = YES;\n    _wipLastMapTapTime = now;\n    _wipLastMapTapPoint = tapPoint;\n}\n\n- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldReceiveTouch:(UITouch *)touch {\n    if ([touch.view isDescendantOfView:self.calloutView]) {\n        return NO;\n    }\n    if ([self wip_isTouchOnAnnotationOrCallout:touch.view] &&\n        [gestureRecognizer isKindOfClass:[UITapGestureRecognizer class]]) {\n        [self wip_resetDoubleTapState];\n        return NO;\n    }\n    return [super gestureRecognizer:gestureRecognizer shouldReceiveTouch:touch];\n}`,
    'AIRMap.mm gestureRecognizer:shouldReceiveTouch:',
  );

  content = replaceOrThrow(
    content,
    `- (void)layoutSubviews {\n    [super layoutSubviews];\n    [self cacheViewIfNeeded];\n}`,
    `- (void)layoutSubviews {\n    [super layoutSubviews];\n    [self wip_disableNativeDoubleTapInView:self depth:0];\n    [self cacheViewIfNeeded];\n}`,
    'AIRMap.mm layoutSubviews',
  );

  fs.writeFileSync(filePath, content, 'utf8');
  return { filePath, status: 'patched' };
};

const patchAndroidMapView = (projectRoot) => {
  const filePath = path.join(
    projectRoot,
    'node_modules',
    'react-native-maps',
    'android',
    'src',
    'main',
    'java',
    'com',
    'rnmaps',
    'maps',
    'MapView.java',
  );

  if (!fs.existsSync(filePath)) {
    return { filePath, status: 'missing' };
  }

  let content = fs.readFileSync(filePath, 'utf8');
  if (content.includes(PATCH_MARKER)) {
    return { filePath, status: 'already-patched' };
  }

  content = replaceOrThrow(
    content,
    `    private final GestureDetector gestureDetector;`,
    `    private final GestureDetector gestureDetector;\n    // ${PATCH_MARKER}: 마커 위 더블탭 차단 및 짧은 간격(200ms)·거리(36dp) 외 네이티브 더블탭 줌 방지\n    private static final long WIP_DOUBLE_TAP_MAX_INTERVAL_MS = 200L;\n    private static final long WIP_NATIVE_DOUBLE_TAP_GUARD_MS = 400L;\n    private static final float WIP_DOUBLE_TAP_MAX_DISTANCE_DP = 36f;\n    private static final float WIP_MARKER_HIT_RADIUS_DP = 28f;\n    private static final float WIP_MARKER_HIT_TOP_DP = 52f;\n    private long wipLastTapUpTimeMs = 0L;\n    private float wipLastTapX = 0f;\n    private float wipLastTapY = 0f;\n    private boolean wipLastTapOnMarker = false;\n    private float wipDownX = 0f;\n    private float wipDownY = 0f;\n    private boolean wipDownMoved = false;\n    private boolean wipDownOnMarker = false;\n    private boolean wipConsumedDoubleTap = false;`,
    'MapView.java fields',
  );

  content = replaceOrThrow(
    content,
    `    @Override\n    public boolean dispatchTouchEvent(MotionEvent ev) {\n        gestureDetector.onTouchEvent(ev);\n\n        int X = (int) ev.getX();\n        int Y = (int) ev.getY();\n        if (map != null) {\n            tapLocation = map.getProjection().fromScreenLocation(new Point(X, Y));\n        }\n\n        int action = ev.getActionMasked();\n\n        switch (action) {\n            case (MotionEvent.ACTION_DOWN):\n                safeRequestDisallowInterceptTouchEvent(\n                        map != null && map.getUiSettings().isScrollGesturesEnabled());\n                break;\n            case (MotionEvent.ACTION_UP):\n                // Clear this regardless, since isScrollGesturesEnabled() may have been updated\n                safeRequestDisallowInterceptTouchEvent(false);\n                break;\n        }\n        super.dispatchTouchEvent(ev);\n        return true;\n    }`,
    `    private boolean wipIsTouchNearVisibleMarker(float x, float y) {\n        if (map == null || markerMap.isEmpty()) {\n            return false;\n        }\n        try {\n            Projection projection = map.getProjection();\n            if (projection == null) {\n                return false;\n            }\n            float density = getResources().getDisplayMetrics().density;\n            float hitRadiusPx = WIP_MARKER_HIT_RADIUS_DP * density;\n            float hitTopPx = WIP_MARKER_HIT_TOP_DP * density;\n            for (Marker marker : markerMap.keySet()) {\n                if (!marker.isVisible() || marker.getAlpha() <= 0f) {\n                    continue;\n                }\n                Point pt = projection.toScreenLocation(marker.getPosition());\n                if (Math.abs(x - pt.x) <= hitRadiusPx\n                        && y >= pt.y - hitTopPx\n                        && y <= pt.y + hitRadiusPx) {\n                    return true;\n                }\n            }\n        } catch (Exception ignored) {\n            return false;\n        }\n        return false;\n    }\n\n    @Override\n    public boolean dispatchTouchEvent(MotionEvent ev) {\n        gestureDetector.onTouchEvent(ev);\n\n        int X = (int) ev.getX();\n        int Y = (int) ev.getY();\n        if (map != null) {\n            tapLocation = map.getProjection().fromScreenLocation(new Point(X, Y));\n        }\n\n        int action = ev.getActionMasked();\n        float density = getResources().getDisplayMetrics().density;\n\n        switch (action) {\n            case (MotionEvent.ACTION_DOWN):\n                wipDownX = ev.getX();\n                wipDownY = ev.getY();\n                wipDownMoved = false;\n                wipConsumedDoubleTap = false;\n                wipDownOnMarker = wipIsTouchNearVisibleMarker(wipDownX, wipDownY);\n                if (ev.getPointerCount() == 1 && wipLastTapUpTimeMs > 0L) {\n                    long dt = ev.getEventTime() - wipLastTapUpTimeMs;\n                    if (dt >= 0L && dt <= WIP_NATIVE_DOUBLE_TAP_GUARD_MS) {\n                        double dist = Math.hypot(wipDownX - wipLastTapX, wipDownY - wipLastTapY);\n                        float maxDistPx = WIP_DOUBLE_TAP_MAX_DISTANCE_DP * density;\n                        boolean isAllowedDoubleTap =\n                                !wipLastTapOnMarker\n                                        && !wipDownOnMarker\n                                        && dt <= WIP_DOUBLE_TAP_MAX_INTERVAL_MS\n                                        && dist <= maxDistPx;\n                        if (isAllowedDoubleTap) {\n                            wipConsumedDoubleTap = true;\n                        } else {\n                            // Google Maps 내부 GestureDetector의 대기 중 TAP 메시지를 해제해 2차 탭을 새 단일 탭(마커 클릭 등)으로 처리\n                            MotionEvent cancelEvent = MotionEvent.obtain(ev);\n                            cancelEvent.setAction(MotionEvent.ACTION_CANCEL);\n                            super.dispatchTouchEvent(cancelEvent);\n                            cancelEvent.recycle();\n                        }\n                    }\n                }\n                wipLastTapUpTimeMs = 0L;\n                safeRequestDisallowInterceptTouchEvent(\n                        map != null && map.getUiSettings().isScrollGesturesEnabled());\n                break;\n            case (MotionEvent.ACTION_POINTER_DOWN):\n                wipDownMoved = true;\n                break;\n            case (MotionEvent.ACTION_MOVE):\n                if (!wipDownMoved) {\n                    int touchSlop = android.view.ViewConfiguration.get(getContext()).getScaledTouchSlop();\n                    if (Math.hypot(ev.getX() - wipDownX, ev.getY() - wipDownY) > touchSlop) {\n                        wipDownMoved = true;\n                    }\n                }\n                break;\n            case (MotionEvent.ACTION_UP):\n                if (!wipDownMoved && !wipConsumedDoubleTap && ev.getPointerCount() == 1) {\n                    wipLastTapUpTimeMs = ev.getEventTime();\n                    wipLastTapX = ev.getX();\n                    wipLastTapY = ev.getY();\n                    wipLastTapOnMarker = wipDownOnMarker;\n                }\n                // Clear this regardless, since isScrollGesturesEnabled() may have been updated\n                safeRequestDisallowInterceptTouchEvent(false);\n                break;\n            case (MotionEvent.ACTION_CANCEL):\n                wipDownMoved = true;\n                safeRequestDisallowInterceptTouchEvent(false);\n                break;\n        }\n        super.dispatchTouchEvent(ev);\n        return true;\n    }`,
    'MapView.java dispatchTouchEvent',
  );

  fs.writeFileSync(filePath, content, 'utf8');
  return { filePath, status: 'patched' };
};

const applyReactNativeMapsPatch = (
  projectRoot = path.resolve(__dirname, '..'),
) => {
  return {
    ios: patchIOSAirMap(projectRoot),
    android: patchAndroidMapView(projectRoot),
  };
};

if (require.main === module) {
  const result = applyReactNativeMapsPatch();
  console.log(
    `[patch_react_native_maps] iOS: ${result.ios.status}, Android: ${result.android.status}`,
  );
}

module.exports = {
  PATCH_MARKER,
  applyReactNativeMapsPatch,
  patchIOSAirMap,
  patchAndroidMapView,
};
