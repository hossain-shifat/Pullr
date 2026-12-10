import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView } from 'react-native';

// One place for motion. Everything uses the native driver except width/colour, and is skipped when
// the person has "Remove animations" turned on in Android accessibility settings.
let reduce = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduce = !!v; }).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => { reduce = !!v; });
export const dur = (ms) => (reduce ? 0 : ms);

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Spring press feedback. Use with AnimatedPressable and a plain (non-function) style that adds `transform: [{ scale }]`; `pressed` replaces the style callback. */
export function usePressScale(to = 0.96) {
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);
  const go = (v, speed) => Animated.spring(scale, { toValue: v, speed, bounciness: 6, useNativeDriver: true }).start();
  return {
    scale, pressed,
    onPressIn: () => { setPressed(true); if (!reduce) go(to, 40); },
    onPressOut: () => { setPressed(false); if (!reduce) go(1, 24); },
  };
}

/** Fade + small rise when it mounts. `delay` staggers lists. */
export function FadeIn({ children, delay = 0, style }) {
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: dur(260), delay: reduce ? 0 : delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [v, delay]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }, style]}>{children}</Animated.View>;
}

/** Eases a number toward its new value (used for progress bars and toggles). */
export function useEased(value, ms = 320, native = false) {
  const v = useRef(new Animated.Value(value)).current;
  useEffect(() => { Animated.timing(v, { toValue: value, duration: dur(ms), easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); }, [value, v, ms, native]);
  return v;
}

/** Bouncy 0..1 value (tab switches, toggles). Overshoots a little, then settles. */
export function useSpring(value, { speed = 14, bounciness = 14, native = true } = {}) {
  const v = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    if (reduce) { v.setValue(value); return; }
    Animated.spring(v, { toValue: value, speed, bounciness, useNativeDriver: native }).start();
  }, [value, v, speed, bounciness, native]);
  return v;
}

/** 0 = floating navbar visible, 1 = tucked away. Scrolling down hides it, scrolling up brings it back. */
export const dockHide = new Animated.Value(0);
export const showDock = () => { if (!reduce) Animated.spring(dockHide, { toValue: 0, speed: 16, bounciness: 8, useNativeDriver: true }).start(); else dockHide.setValue(0); };
const hideDock = () => { if (!reduce) Animated.spring(dockHide, { toValue: 1, speed: 16, bounciness: 4, useNativeDriver: true }).start(); else dockHide.setValue(1); };

/** App-wide scroll view: no scrollbars, smooth, and (with `dock`) drives the navbar hide/show. */
export const Scroll = React.forwardRef(function Scroll({ dock, onScroll, ...rest }, ref) {
  const last = useRef(0);
  const state = useRef(0);
  const handle = (e) => {
    if (dock) {
      const y = e.nativeEvent.contentOffset.y;
      const dy = y - last.current;
      last.current = y;
      if (y <= 24 || dy < -6) { if (state.current) { state.current = 0; showDock(); } }
      else if (dy > 8 && !state.current) { state.current = 1; hideDock(); }
    }
    onScroll?.(e);
  };
  return <ScrollView ref={ref} showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={handle} {...rest} />;
});
