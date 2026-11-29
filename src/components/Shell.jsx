import React, { createContext, useContext, useState } from 'react';
import { ConfirmHost } from './ConfirmModal';
import { LocationPrompt } from './LocationPrompt';
import { Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { usePathname, useRouter, Slot } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useLayout } from '../hooks/useLayout';
import { useApp } from '../state/AppContext';
import { T, Toast, Button, ProgressBar, LogoTile } from './Ui';
import { AddLinksModal } from './AddLinksModal';
import { ClipboardBanner } from './ClipboardBanner';
import { fmtBytes, fmtSpeed, STAGE_LABEL } from '../lib/format';

const UiCtx = createContext({ openAddLinks: () => {} });
export const useUi = () => useContext(UiCtx);

const NAV = [
  { key: 'home', label: 'Home', icon: 'home', path: '/' },
  { key: 'downloads', label: 'Downloads', icon: 'download', path: '/downloads' },
  { key: 'settings', label: 'Settings', icon: 'sliders', path: '/settings' },
];
const SETTINGS_PATHS = ['/settings', '/about', '/licenses', '/license', '/legal', '/privacy'];
const isActive = (pathname, item) => (item.path === '/' ? pathname === '/' : item.key === 'settings' ? SETTINGS_PATHS.some((p) => pathname.startsWith(p)) : pathname.startsWith(item.path));

export function CountBadge({ count, size = 20 }) {
  const { colors } = useTheme();
  if (!count) return null;
  return (
    <View style={{ minWidth: size, height: size, borderRadius: size / 2, paddingHorizontal: 5, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <T size={size > 18 ? 12 : 10} weight="bold" color={colors.primaryContent}>{count}</T>
    </View>
  );
}

export function Logo({ size = 32, withText = true, textSize = 20 }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <LogoTile size={size} />
      {withText ? <T size={textSize} weight="display">Pullr</T> : null}
    </View>
  );
}

export function StorageChip() {
  const { colors } = useTheme();
  const { health } = useApp();
  const free = health?.storage?.free;
  return (
    <View style={{ height: 32, paddingHorizontal: 10, borderRadius: sizes.radiusButton, backgroundColor: colors.base300, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Feather name="hard-drive" size={14} color={colors.muted} />
      <T size={type.meta + 1} weight="semibold">{free != null ? `${fmtBytes(free)} free` : '— free'}</T>
    </View>
  );
}

export function ThemeToggle() {
  const { resolved } = useTheme();
  const { setPrefs } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Toggle theme" onPress={() => setPrefs({ theme: resolved === 'dark' ? 'light' : 'dark' })}
      style={{ width: sizes.tap, height: sizes.tap, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={resolved === 'dark' ? 'moon' : 'sun'} size={24} color={useTheme().colors.text} />
    </Pressable>
  );
}

function BottomNav() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { activeCount } = useApp();
  return (
    <View pointerEvents="box-none" style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 10, paddingTop: 6, backgroundColor: colors.base100 }}>
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4, borderRadius: 32, backgroundColor: colors.base200, borderWidth: 1, borderColor: colors.line }}>
        {NAV.map((it) => {
          const active = isActive(pathname, it);
          const c = active ? colors.primaryContent : colors.muted;
          return (
            <Pressable key={it.key} accessibilityRole="tab" accessibilityLabel={it.label} accessibilityState={{ selected: active }} onPress={() => router.navigate(it.path)}
              style={{ flex: active ? 1.6 : 1, height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: active ? colors.primary : 'transparent' }}>
              <View>
                <Feather name={it.icon} size={22} color={c} />
                {it.key === 'downloads' && activeCount ? <View style={{ position: 'absolute', top: -8, right: -12 }}><CountBadge count={activeCount} size={18} /></View> : null}
              </View>
              {active ? <T size={sizes.navLabel + 2} weight="bold" color={c}>{it.label}</T> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Rail() {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const { activeCount } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ width: sizes.rail, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, alignItems: 'center', backgroundColor: colors.base200, borderRightWidth: 1, borderRightColor: colors.line, gap: 8 }}>
      <Logo size={32} withText={false} />
      <View style={{ height: 16 }} />
      {NAV.filter((n) => n.key !== 'settings').map((it) => {
        const active = isActive(pathname, it);
        return (
          <Pressable key={it.key} accessibilityLabel={it.label} accessibilityRole="tab" onPress={() => router.navigate(it.path)}
            style={{ width: 52, height: 52, borderRadius: sizes.radiusButton, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.selectedBg : 'transparent' }}>
            {active ? <View style={{ position: 'absolute', left: -10, top: 12, bottom: 12, width: 3, borderRadius: 2, backgroundColor: colors.primary }} /> : null}
            <Feather name={it.icon} size={24} color={active ? colors.primary : colors.muted} />
            {it.key === 'downloads' && activeCount ? <View style={{ position: 'absolute', top: 2, right: 2 }}><CountBadge count={activeCount} size={18} /></View> : null}
          </Pressable>
        );
      })}
      <View style={{ flex: 1 }} />
      {(() => {
        const it = NAV[2]; const active = isActive(pathname, it);
        return (
          <Pressable accessibilityLabel="Settings" accessibilityRole="tab" onPress={() => router.navigate(it.path)}
            style={{ width: 52, height: 52, borderRadius: sizes.radiusButton, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.selectedBg : 'transparent' }}>
            <Feather name="sliders" size={24} color={active ? colors.primary : colors.muted} />
          </Pressable>
        );
      })()}
    </View>
  );
}

function Sidebar() {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const { activeCount, downloads, health } = useApp();
  const insets = useSafeAreaInsets();
  const live = downloads.active.filter((j) => ['downloading', 'merging', 'embedding', 'verifying', 'preparing'].includes(j.status)).slice(0, 3);
  const st = health?.storage;
  const pct = st?.total ? Math.round(((st.total - st.free) / st.total) * 100) : 0;
  return (
    <View style={{ width: sizes.sidebar, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, paddingHorizontal: 12, backgroundColor: colors.base200, borderRightWidth: 1, borderRightColor: colors.line }}>
      <View style={{ paddingHorizontal: 4, paddingBottom: 20 }}><Logo size={28} textSize={20} /></View>
      {NAV.map((it) => {
        const active = isActive(pathname, it);
        return (
          <Pressable key={it.key} accessibilityRole="tab" onPress={() => router.navigate(it.path)}
            style={{ height: 42, borderRadius: sizes.radiusButton, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: active ? colors.selectedBg : 'transparent', marginBottom: 4 }}>
            <Feather name={it.icon} size={20} color={active ? colors.primary : colors.muted} />
            <T size={15} weight="medium" color={active ? colors.primary : colors.muted} style={{ flex: 1 }}>{it.label}</T>
            {it.key === 'downloads' ? <CountBadge count={activeCount} /> : null}
          </Pressable>
        );
      })}
      <T size={type.label} weight="semibold" color={colors.muted} style={{ marginTop: 24, marginBottom: 10, paddingHorizontal: 4, letterSpacing: 1 }}>ACTIVE</T>
      <View style={{ gap: 14, paddingHorizontal: 4 }}>
        {live.length === 0 ? <T size={type.meta} color={colors.muted}>Nothing running</T> : live.map((j) => (
          <View key={j.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T size={13} weight="medium" numberOfLines={1} style={{ flex: 1 }}>{j.title}</T>
              <T size={13} weight="semibold" color={colors.primary}>{j.progress}%</T>
            </View>
            <ProgressBar value={j.progress} />
            <T size={type.meta} color={colors.muted}>{j.status === 'downloading' ? (fmtSpeed(j.speed) || 'Downloading') : STAGE_LABEL[j.status]}</T>
          </View>
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: sizes.radiusButton, backgroundColor: colors.base300, padding: 12, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T size={13} weight="semibold">Storage</T>
          <T size={13} weight="semibold" color={colors.muted}>{st?.free != null ? `${fmtBytes(st.free)} free` : '—'}</T>
        </View>
        <ProgressBar value={pct} color={colors.muted} />
        <T size={type.meta} color={colors.muted}>{st?.total ? `${fmtBytes(st.total - st.free)} of ${fmtBytes(st.total)} used` : 'Reading storage…'}</T>
      </View>
    </View>
  );
}

function WideHeader() {
  const { colors } = useTheme();
  const { query, setQuery } = useApp();
  const { openAddLinks } = useUi();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ height: sizes.header + insets.top, paddingTop: insets.top, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.base100 }}>
      <T size={20} weight="semibold">Downloader</T>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: 405, height: 40, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }}>
          <Feather name="search" size={16} color={colors.muted} />
          <TextInput value={query} onChangeText={setQuery} onFocus={() => router.navigate('/downloads')} placeholder="Search downloads" placeholderTextColor={colors.muted}
            style={{ flex: 1, color: colors.text, fontFamily: type.family.regular, fontSize: type.body, outlineWidth: 0 }} />
        </View>
      </View>
      <Pressable accessibilityRole="button" onPress={openAddLinks} style={{ height: 40, paddingHorizontal: 16, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base300, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Feather name="link" size={16} color={colors.text} />
        <T size={type.body} weight="semibold">Add links</T>
      </Pressable>
      <ThemeToggle />
    </View>
  );
}

export function AppShell() {
  const { colors } = useTheme();
  const layout = useLayout();
  const { toast } = useApp();
  const [addOpen, setAddOpen] = useState(false);
  return (
    <UiCtx.Provider value={{ openAddLinks: () => setAddOpen(true) }}>
      <View style={{ flex: 1, flexDirection: layout.phone ? 'column' : 'row', backgroundColor: colors.base100 }}>
        {layout.navMode === 'sidebar' ? <Sidebar /> : layout.navMode === 'rail' ? <Rail /> : null}
        <View style={{ flex: 1 }}>
          {layout.wide ? <WideHeader /> : null}
          <ClipboardBanner />
          <View style={{ flex: 1 }}><Slot /></View>
          {layout.phone ? <BottomNav /> : null}
        </View>
        <Toast toast={toast} />
        <ConfirmHost />
        <LocationPrompt />
      </View>
      <AddLinksModal visible={addOpen} onClose={() => setAddOpen(false)} />
    </UiCtx.Provider>
  );
}
