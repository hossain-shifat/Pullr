import React from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
    <View style={[{ minHeight: sizes.chipH, paddingHorizontal: 8, borderRadius: sizes.radiusChip, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', justifyContent: 'center' }, style]}>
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


/** The pullr glyph: arrow + three tray segments (brand sheet). Drawn with Views so it works everywhere. */
export function Glyph({ size = 24, color = '#031A10' }) {
  const st = size * 0.09; const L = size * 0.283;
  const bar = (left, top, w, h, rot) => ({ position: 'absolute', left, top, width: w, height: h, borderRadius: h / 2, backgroundColor: color, transform: rot ? [{ rotate: rot }] : undefined });
  return (
    <View style={{ width: size, height: size }}>
      <View style={bar(size * 0.5 - st / 2, size * 0.2, st, size * 0.42)} />
      <View style={bar(size * 0.4 - L / 2, size * 0.52 - st / 2, L + st * 0.4, st, '45deg')} />
      <View style={bar(size * 0.6 - L / 2, size * 0.52 - st / 2, L + st * 0.4, st, '-45deg')} />
      <View style={bar(size * 0.26, size * 0.74, size * 0.14, st * 0.9)} />
      <View style={bar(size * 0.43, size * 0.74, size * 0.14, st * 0.9)} />
      <View style={bar(size * 0.6, size * 0.74, size * 0.14, st * 0.9)} />
    </View>
  );
}

/** App tile: emerald gradient look (two-tone) with the glyph. */
export function LogoTile({ size = 36, radius }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: radius ?? size * 0.28, backgroundColor: '#13D88F', borderWidth: size * 0.03, borderColor: '#2BE8A2', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '45%', backgroundColor: '#00B472', opacity: 0.55 }} />
      <Glyph size={size * 0.68} color="#04281A" />
    </View>
  );
}

/** Square outlined icon button (back / search / more). */
export function SquareBtn({ name, onPress, label, size = 44, color, style }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 }, style]}>
      <Feather name={name} size={size * 0.45} color={color || colors.text} />
    </Pressable>
  );
}

/** Screen header: back button + display title (+ optional right slot). */
export function ScreenHeader({ title, onBack, right }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {onBack ? <SquareBtn name="chevron-left" label="Back" onPress={onBack} /> : null}
      <T size={type.page} weight="display" style={{ flex: 1 }} numberOfLines={1}>{title}</T>
      {right}
    </View>
  );
}

/** Bottom sheet shell. Backdrop is a SIBLING of the sheet so inner scrolling works. */
export function Sheet({ visible, onClose, title, subtitle, children, footer, maxWidth = 560, heightPct = 0.88 }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={{ width: '100%', maxWidth, maxHeight: `${heightPct * 100}%`, backgroundColor: colors.base200, borderTopLeftRadius: sizes.radiusSheet, borderTopRightRadius: sizes.radiusSheet, borderWidth: 1, borderBottomWidth: 0, borderColor: colors.line, overflow: 'hidden' }}>
          <View style={{ alignItems: 'center', paddingTop: 10 }}><View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.line }} /></View>
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <T size={type.sheet + 4} weight="display">{title}</T>
                {subtitle ? <T size={type.body} color={colors.muted}>{subtitle}</T> : null}
              </View>
              <SquareBtn name="x" label="Close" onPress={onClose} size={40} />
            </View>
          ) : null}
          <ScrollView style={{ flexShrink: 1 }} nestedScrollEnabled keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>{children}</ScrollView>
          {footer ? <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 + insets.bottom }}>{footer}</View> : <View style={{ height: insets.bottom + 8 }} />}
        </View>
      </View>
    </Modal>
  );
}

/** Segmented control used for Video/Audio, Dark/Light/System, Stable/Nightly. */
export function Segmented({ options, value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', padding: 4, gap: 4, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base100 }}>
      {options.map(([k, l]) => (
        <Pressable key={String(k)} accessibilityRole="button" onPress={() => onChange(k)}
          style={{ flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: value === k ? colors.primary : 'transparent' }}>
          <T size={type.body} weight="bold" color={value === k ? colors.primaryContent : colors.text} numberOfLines={1}>{l}</T>
        </Pressable>
      ))}
    </View>
  );
}

/** Grouped settings/menu section: small caps title + rounded surface. */
export function Section({ title, children, color }) {
  const { colors } = useTheme();
  const kids = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {title ? <T size={type.label} weight="bold" color={color || colors.muted} style={{ letterSpacing: 1.2, paddingHorizontal: 4 }}>{title.toUpperCase()}</T> : null}
      <View style={{ borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200, overflow: 'hidden' }}>
        {kids.map((c, i) => <View key={i}>{c}{i < kids.length - 1 ? <View style={{ height: 1, backgroundColor: colors.line, marginHorizontal: 16 }} /> : null}</View>)}
      </View>
    </View>
  );
}

/** Row: title + optional hint on the left, value / chevron / control on the right. */
export function ListRow({ title, hint, value, onPress, right, chevron = true, danger, icon, last }) {
  const { colors } = useTheme();
  const Body = (
    <View style={{ minHeight: 56, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {icon ? <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.base300, alignItems: 'center', justifyContent: 'center' }}><Feather name={icon} size={18} color={danger ? colors.error : colors.primary} /></View> : null}
      <View style={{ flex: 1 }}>
        <T size={type.option} weight="semibold" color={danger ? colors.error : colors.text}>{title}</T>
        {hint ? <T size={type.meta} color={colors.muted} style={{ marginTop: 2 }} numberOfLines={2}>{hint}</T> : null}
      </View>
      {value != null ? <T size={type.body} color={colors.muted} numberOfLines={1} style={{ maxWidth: '45%' }}>{value}</T> : null}
      {right}
      {onPress && chevron && !right ? <Feather name="chevron-right" size={18} color={colors.muted} /> : null}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>{Body}</Pressable> : Body;
}

/** Selectable option row for pickers (radio on the right, optional "Recommended" tag). */
export function OptionPick({ title, hint, tag, selected, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress}
      style={{ minHeight: 60, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 6, borderRadius: 16, borderWidth: 1.5, borderColor: selected ? colors.primary : 'transparent', backgroundColor: selected ? colors.selectedBg : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T size={type.option + 1} weight="display">{title}</T>
          {tag ? <T size={type.meta} weight="semibold" color={colors.primary}>{tag}</T> : null}
        </View>
        {hint ? <T size={type.meta + 1} color={colors.muted}>{hint}</T> : null}
      </View>
      <Radio selected={selected} />
    </Pressable>
  );
}

export function Toggle({ value, onChange }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: !!value }} onPress={() => onChange(!value)}
      style={{ width: 52, height: 30, borderRadius: 15, padding: 3, backgroundColor: value ? colors.primary : colors.base300, justifyContent: 'center', alignItems: value ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: value ? colors.primaryContent : colors.muted }} />
    </Pressable>
  );
}
