import React from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';

export function T({ size = type.body, weight = 'regular', color, style, children, ...rest }) {
  const { colors } = useTheme();
  return (
    <Text {...rest} style={[{ fontFamily: type.family[weight], fontSize: size, color: color || colors.text }, style]}>
      {children}
    </Text>
  );
}

/** Tonal chip: 22px, radius 4, 11/600. tone: neutral | primary | audio | chapters | solid | solidAudio */
export function Chip({ label, tone = 'neutral', icon, style }) {
  const { colors } = useTheme();
  const map = {
    neutral: [colors.base300, colors.text],
    primary: [colors.selectedBg, colors.primary],
    audio: [colors.base300, colors.audio],
    chapters: [colors.chaptersBg, colors.chapters],
    solid: [colors.primary, colors.primaryContent],
    solidAudio: [colors.audio, colors.primaryContent],
    dark: ['rgba(0,0,0,0.78)', '#DBDFDC'],
    success: [colors.selectedBg, colors.success],
    error: [colors.base300, colors.error],
  };
  const [bg, fg] = map[tone] || map.neutral;
  return (
    <View style={[{ minHeight: sizes.chipH, paddingHorizontal: 8, borderRadius: sizes.radiusChip, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }, style]}>
      {icon ? <Feather name={icon} size={11} color={fg} /> : null}
      <T size={type.label} weight="semibold" color={fg}>{label}</T>
    </View>
  );
}

export const ChaptersBadge = ({ count }) => <Chip tone="chapters" icon="bookmark" label={String(count)} />;

export function Button({ label, icon, onPress, variant = 'primary', disabled, loading, style, height = 48, flex }) {
  const { colors } = useTheme();
  const h = Math.min(height, 48); // buttons never taller than 48
  const primary = variant === 'primary';
  const bg = primary ? (disabled ? colors.base300 : colors.primary) : colors.base300;
  const fg = primary ? (disabled ? colors.muted : colors.primaryContent) : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed, focused }) => [{
        height: h, minWidth: sizes.tap, borderRadius: sizes.radiusButton, backgroundColor: bg,
        borderWidth: primary ? 0 : 1, borderColor: colors.line, opacity: pressed ? 0.85 : 1,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16,
        flex, outlineWidth: focused ? 2 : 0, outlineColor: colors.primary,
      }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Feather name={icon} size={18} color={fg} /> : null}
      <T size={15} weight="semibold" color={fg} style={{ textAlign: 'center', flexShrink: 1 }}>{label}</T>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, size = 24, color, style, badge }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [{ width: sizes.tap, height: sizes.tap, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 }, style]}>
      <Feather name={name} size={size} color={color || colors.text} />
      {badge ? <View style={{ position: 'absolute', top: 4, right: 2 }}>{badge}</View> : null}
    </Pressable>
  );
}

export function ProgressBar({ value = 0, color, height = 4, indeterminate }) {
  const { colors } = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: colors.base300, overflow: 'hidden' }}>
      <View style={{ height, width: `${Math.max(0, Math.min(100, indeterminate ? 30 : value))}%`, backgroundColor: color || colors.primary, borderRadius: height / 2 }} />
    </View>
  );
}

export function Radio({ selected, tone = 'primary' }) {
  const { colors } = useTheme();
  const c = tone === 'audio' ? colors.audio : colors.primary;
  return (
    <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: selected ? 0 : 2, borderColor: colors.muted, backgroundColor: selected ? c : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {selected ? <Feather name="check" size={14} color={colors.primaryContent} /> : null}
    </View>
  );
}

/** Thumbnail with fallback tile (when the platform gives no thumbnail). */
export function Thumb({ uri, width, height, radius = 4, children, style }) {
  const { colors } = useTheme();
  return (
    <View style={[{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.thumbA }, style]}>
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Feather name="film" size={Math.min(width || 40, height || 40) / 3} color={colors.muted} /></View>
      )}
      {children}
    </View>
  );
}

export function Toast({ toast }) {
  const { colors } = useTheme();
  if (!toast) return null;
  const c = toast.tone === 'error' ? colors.error : toast.tone === 'success' ? colors.success : colors.text;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 88, alignItems: 'center', zIndex: 50 }}>
      <View style={{ maxWidth: 520, backgroundColor: colors.base300, borderColor: c, borderWidth: 1, borderRadius: sizes.radiusButton, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Feather name={toast.tone === 'error' ? 'alert-circle' : toast.tone === 'success' ? 'check-circle' : 'info'} size={16} color={c} />
        <T size={type.body} weight="medium" style={{ flexShrink: 1 }}>{toast.message}</T>
      </View>
    </View>
  );
}

export const Divider = () => { const { colors } = useTheme(); return <View style={{ height: 1, backgroundColor: colors.line }} />; };

export function Card({ children, style, padded }) {
  const { colors } = useTheme();
  return <View style={[{ backgroundColor: colors.base200, borderColor: colors.line, borderWidth: 1, borderRadius: sizes.radiusCard, padding: padded ? 16 : 0, overflow: 'hidden' }, style]}>{children}</View>;
}

export function EmptyDashed({ children, style }) {
  const { colors } = useTheme();
  return <View style={[{ backgroundColor: colors.base200, borderColor: colors.line, borderWidth: 1, borderStyle: 'dashed', borderRadius: sizes.radiusCard, alignItems: 'center', justifyContent: 'center' }, style]}>{children}</View>;
}

export const platformIconColor = (platform, colors) => (platform === 'YouTube' ? colors.error : colors.primary);
