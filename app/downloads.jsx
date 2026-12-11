import React, { useMemo, useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { Scroll as ScrollView } from '../src/lib/motion';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme/ThemeProvider';
import { sizes, type } from '../src/theme/tokens';
import { useLayout } from '../src/hooks/useLayout';
import { useApp } from '../src/state/AppContext';
import { useUi } from '../src/components/Shell';
import { T, IconButton, EmptyDashed, Button, Chip, ProgressBar, SquareBtn, Sheet } from '../src/components/Ui';
import { fmtBytes, fmtDuration } from '../src/lib/format';
import { ActiveCard, DoneCard } from '../src/components/DownloadCards';
import { MenuSheet } from '../src/components/MenuSheet';
import { PlayerModal } from '../src/components/PlayerModal';
import { openJobFile, shareJobFile } from '../src/lib/fileActions';

const DAY = 86400000;
const SORTS = [['newest', 'Newest'], ['oldest', 'Oldest'], ['name', 'Name'], ['size', 'Size']];
const TYPES = [['all', 'All'], ['video', 'Video'], ['audio', 'Audio']];
const DATES = [['all', 'Any date'], ['today', 'Today'], ['week', '7 days'], ['month', '30 days']];

function SectionHeader({ title, count, action, onAction }) {
  const { colors } = useTheme();
  return (
    <View style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 10 }}>
      <T size={type.label + 1} weight="bold" color={colors.muted} style={{ letterSpacing: 1.4 }}>{String(title).toUpperCase()}</T>
      {action ? <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button"><T size={15} weight="semibold" color={colors.primary}>{action}</T></Pressable> : null}
    </View>
  );
}

function FilterRow({ label, options, value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <T size={type.label} weight="bold" color={colors.muted} style={{ width: 56, letterSpacing: 1 }}>{label}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {options.map(([k, l]) => (
          <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="button" style={{ height: 32, paddingHorizontal: 12, borderRadius: sizes.radiusChip, justifyContent: 'center', backgroundColor: value === k ? colors.selectedBg : colors.base300, borderWidth: 1, borderColor: value === k ? colors.primary : 'transparent' }}>
            <T size={type.meta + 1} weight="semibold" color={value === k ? colors.primary : colors.text}>{l}</T>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function RenameModal({ job, onClose, onSave }) {
  const { colors } = useTheme();
  const [v, setV] = useState(job?.title || '');
  if (!job) return null;
  return (
    <Sheet visible onClose={onClose} title="Rename" subtitle="Changes the name shown here and the saved file name."
      footer={<><Button label="Cancel" variant="secondary" flex={1} onPress={onClose} /><Button label="Save" flex={1} disabled={!v.trim()} onPress={() => { onSave(v.trim()); onClose(); }} /></>}>
      <TextInput value={v} onChangeText={setV} autoFocus selectTextOnFocus style={{ height: 52, marginTop: 8, borderRadius: sizes.radiusButton, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.base100, paddingHorizontal: 14, color: colors.text, fontFamily: type.family.regular, fontSize: 16 }} />
    </Sheet>
  );
}

function StorageSummary() {
  const { colors } = useTheme();
  const { health, downloads } = useApp();
  const st = health?.storage;
  const vids = downloads.completed.filter((j) => j.kind !== 'audio').reduce((a, j) => a + (j.fileSize || 0), 0);
  const auds = downloads.completed.filter((j) => j.kind === 'audio').reduce((a, j) => a + (j.fileSize || 0), 0);
  const total = st?.total || 0;
  const pct = (n) => (total ? Math.min(100, (n / total) * 100) : 0);
  return (
    <View style={{ marginHorizontal: 16, marginBottom: 12, padding: 16, gap: 12, borderRadius: sizes.radiusCard, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T size={type.body + 1} color={colors.muted}><T size={type.option + 1} weight="display">{fmtBytes(vids + auds) || '0 B'}</T>{` in ${downloads.completed.length} file${downloads.completed.length === 1 ? '' : 's'}`}</T>
        <T size={type.body + 1} color={colors.muted}>{st?.free != null ? `${fmtBytes(st.free)} free` : ''}</T>
      </View>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.base300, flexDirection: 'row', overflow: 'hidden' }}>
        <View style={{ width: `${pct(vids)}%`, minWidth: vids ? 4 : 0, backgroundColor: colors.primary }} />
        <View style={{ width: `${pct(auds)}%`, minWidth: auds ? 4 : 0, backgroundColor: colors.audio }} />
      </View>
    </View>
  );
}

export default function Downloads() {
  const { colors } = useTheme();
  const layout = useLayout();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { downloads, jobAction, query, setQuery, showToast, confirm } = useApp();
  const { openAddLinks } = useUi();
  const [searchOpen, setSearchOpen] = useState(false);
  const [type_, setType] = useState('all');
  const [fmt, setFmt] = useState('all');
  const [date, setDate] = useState('all');
  const [sort, setSort] = useState('newest');
  const [seeAll, setSeeAll] = useState(false);
  const [tab, setTab] = useState('list');
  const [menu, setMenu] = useState(null);
  const [rename, setRename] = useState(null);
  const [player, setPlayer] = useState(null);
  const [chapSheet, setChapSheet] = useState(null);

  const active = downloads.active.filter((j) => j.status !== 'cancelled' || true);
  const q = query.trim().toLowerCase();
  const filteredActive = active.filter((j) => !q || j.title.toLowerCase().includes(q));
  const formats = useMemo(() => ['all', ...new Set(downloads.completed.map((j) => j.container))], [downloads.completed]);
  const done = useMemo(() => {
    const now = Date.now();
    let l = downloads.completed.filter((j) => (!q || j.title.toLowerCase().includes(q)) && (type_ === 'all' || j.kind === type_) && (fmt === 'all' || j.container === fmt));
    if (date !== 'all') { const span = date === 'today' ? DAY : date === 'week' ? 7 * DAY : 30 * DAY; l = l.filter((j) => now - j.completedAt <= span); }
    const by = { newest: (a, b) => b.completedAt - a.completedAt, oldest: (a, b) => a.completedAt - b.completedAt, name: (a, b) => a.title.localeCompare(b.title), size: (a, b) => (b.fileSize || 0) - (a.fileSize || 0) };
    return l.sort(by[sort]);
  }, [downloads.completed, q, type_, fmt, date, sort]);
  const collapsed = !seeAll && !q && type_ === 'all' && fmt === 'all' && date === 'all';
  const shownDone = collapsed ? done.slice(0, 5) : done;
  const running = active.filter((j) => ['queued', 'preparing', 'downloading'].includes(j.status));

  const run = async (fn, job) => { try { await fn(job); } catch (e) { showToast(e.message || 'Action failed', 'error'); } };
  const confirmDelete = async (job) => {
    const ok = await confirm({ title: 'Delete download?', message: `"${job.title}" and its file will be removed from your device.`, confirmLabel: 'Delete', danger: true });
    if (ok) jobAction('remove', job.id);
  };

  const activeItems = (j) => {
    const it = [];
    if (['queued', 'preparing', 'downloading'].includes(j.status)) it.push({ label: 'Pause', icon: 'pause', onPress: () => jobAction('pause', j.id) });
    if (j.status === 'paused') it.push({ label: 'Resume', icon: 'play', onPress: () => jobAction('resume', j.id) });
    if (j.status === 'failed') it.push({ label: 'Retry', icon: 'refresh-cw', onPress: () => jobAction('retry', j.id) });
    if (j.status === 'cancelled') it.push({ label: 'Retry', icon: 'refresh-cw', onPress: () => jobAction('retry', j.id) });
    if (!['cancelled'].includes(j.status)) it.push({ label: 'Cancel', icon: 'x-circle', onPress: () => jobAction('cancel', j.id) });
    it.push({ label: 'View details', icon: 'info', onPress: () => router.push(`/details/${j.id}`) });
    it.push({ label: 'Remove', icon: 'trash-2', danger: true, onPress: () => confirmDelete(j) });
    return it;
  };
  const doneItems = (j) => [
    ...(j.hasFile ? [
      { label: 'Play', icon: 'play', onPress: () => setPlayer(j) },
      ...(j.chapters?.count > 0 ? [{ label: `Chapters (${j.chapters.count})`, icon: 'bookmark', onPress: () => setChapSheet(j) }] : []),
      { label: 'Play with…', icon: 'external-link', onPress: () => run(openJobFile, j) },
      { label: 'Share', icon: 'share-2', onPress: () => run(shareJobFile, j) },
    ] : []),
    { label: 'Rename', icon: 'edit-2', onPress: () => setRename(j) },
    { label: 'View details', icon: 'info', onPress: () => router.push(`/details/${j.id}`) },
    { label: 'Delete', icon: 'trash-2', danger: true, onPress: () => confirmDelete(j) },
  ];

  const empty = !filteredActive.length && !downloads.completed.length;
  const twoCol = layout.desktop;

  const ActiveList = (
    <View>
      <SectionHeader title="Downloading" count={active.length} action={running.length ? 'Pause all' : null} onAction={() => jobAction('pauseAll')} />
      <View style={{ padding: 4 }}>
        {filteredActive.length === 0 ? (
          <EmptyDashed style={{ height: 120, flexDirection: 'row', gap: 12, margin: 4 }}><Feather name="inbox" size={22} color={colors.muted} /><T color={colors.muted}>No active downloads</T></EmptyDashed>
        ) : filteredActive.map((j) => <ActiveCard key={j.id} job={j} onPress={() => router.push(`/details/${j.id}`)} onAction={() => jobAction(j.status === 'paused' ? 'resume' : ['failed', 'cancelled'].includes(j.status) ? 'retry' : 'pause', j.id)} onMenu={() => setMenu({ title: j.title, items: activeItems(j) })} />)}
      </View>
    </View>
  );
  const DoneList = (
    <View>
      <SectionHeader title="Downloaded" count={downloads.completed.length} action={done.length > 5 ? (collapsed ? 'See all' : 'Show less') : null} onAction={() => setSeeAll((s) => !s)} />
      <View style={{ padding: 4 }}>
        {shownDone.length === 0 ? (
          empty || !downloads.completed.length ? (
            <EmptyDashed style={{ padding: 28, margin: 4, gap: 10 }}>
              <View style={{ width: 72, height: 72, borderRadius: 16, backgroundColor: colors.base300, alignItems: 'center', justifyContent: 'center' }}><Feather name="download" size={36} color={colors.primary} /></View>
              <T size={type.sheet} weight="semibold" style={{ marginTop: 6 }}>Nothing downloaded yet</T>
              <T color={colors.muted} style={{ textAlign: 'center', maxWidth: 280 }}>Share a video link to Pullr or paste one on Home to get started.</T>
              <Button label="Paste a link" onPress={() => router.navigate('/')} style={{ marginTop: 6, paddingHorizontal: 28 }} />
            </EmptyDashed>
          ) : <T color={colors.muted} style={{ textAlign: 'center', padding: 24 }}>No downloads match your filters.</T>
        ) : shownDone.map((j) => <DoneCard key={j.id} job={j} onPress={() => (j.hasFile ? setPlayer(j) : router.push(`/details/${j.id}`))} onMenu={() => setMenu({ title: j.title, items: doneItems(j) })} />)}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.base100 }}>
      {layout.phone ? (
        <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 16, height: 64 + insets.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T size={type.page + 4} weight="display">Downloads</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <SquareBtn name="link" label="Add links" onPress={openAddLinks} />
            <SquareBtn name="search" label="Search" onPress={() => setSearchOpen((s) => !s)} />
          </View>
        </View>
      ) : null}
      <StorageSummary />
      <View style={{ marginHorizontal: 16, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line }}>
        {[['all', 'All'], ['video', 'Video'], ['audio', 'Audio'], ['active', `Downloading${active.length ? ' ' + active.length : ''}`]].map(([k, l]) => { const on = (k === 'active' ? tab === 'active' : tab !== 'active' && type_ === k); return (
          <Pressable key={k} accessibilityRole="button" onPress={() => { if (k === 'active') setTab('active'); else { setTab('list'); setType(k); } }} style={{ flex: k === 'active' ? 1.6 : 1, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            <T size={type.body + 1} weight={on ? 'bold' : 'medium'} color={on ? colors.text : colors.muted} numberOfLines={1}>{l}</T>
            {on ? <View style={{ position: 'absolute', bottom: -1, left: 8, right: 8, height: 3, borderRadius: 2, backgroundColor: colors.primary }} /> : null}
          </Pressable>); })}
      </View>
      {(searchOpen || !layout.phone) ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8, paddingTop: layout.phone ? 0 : 12 }}>
          {layout.phone ? (
            <View style={{ height: 44, borderRadius: sizes.radiusButton, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }}>
              <Feather name="search" size={16} color={colors.muted} />
              <TextInput autoFocus value={query} onChangeText={setQuery} placeholder="Search downloads" placeholderTextColor={colors.muted} style={{ flex: 1, color: colors.text, fontFamily: type.family.regular, fontSize: 15 }} />
              {query ? <IconButton name="x" size={18} label="Clear search" onPress={() => setQuery('')} style={{ width: 32, height: 32 }} /> : null}
            </View>
          ) : null}
          <FilterRow label="FORMAT" options={formats.map((f) => [f, f === 'all' ? 'All' : f])} value={fmt} onChange={setFmt} />
          <FilterRow label="DATE" options={DATES} value={date} onChange={setDate} />
          <FilterRow label="SORT" options={SORTS} value={sort} onChange={setSort} />
        </View>
      ) : null}
      <ScrollView dock contentContainerStyle={{ paddingBottom: 130 }}>
        {twoCol ? <View style={{ flexDirection: 'row', gap: 16, paddingHorizontal: 16 }}><View style={{ flex: 1 }}>{ActiveList}</View><View style={{ flex: 1 }}>{DoneList}</View></View> : tab === 'active' ? ActiveList : <>{active.length && type_ === 'all' ? ActiveList : null}{DoneList}</>}
      </ScrollView>
      <MenuSheet visible={!!menu} title={menu?.title} items={menu?.items || []} onClose={() => setMenu(null)} />
      <RenameModal key={rename?.id || 'none'} job={rename} onClose={() => setRename(null)} onSave={(t) => jobAction('rename', rename.id, t)} />
      <Sheet visible={!!chapSheet} onClose={() => setChapSheet(null)} title="Chapters" subtitle={chapSheet?.title}>
        {(chapSheet?.chapters?.list || []).map((c) => (
          <Pressable key={`${c.startTime}-${c.title}`} accessibilityRole="button" onPress={() => { const j = chapSheet; setChapSheet(null); setPlayer({ ...j, startAt: c.startTime }); }}
            style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, marginTop: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.base200, boxShadow: pressed ? colors.inset : colors.raised })}>
            <Chip tone="chapters" label={fmtDuration(c.startTime)} />
            <T size={type.option} weight="medium" numberOfLines={2} style={{ flex: 1 }}>{c.title}</T>
            <Feather name="play" size={16} color={colors.primary} />
          </Pressable>
        ))}
      </Sheet>
      <PlayerModal job={player} onClose={() => setPlayer(null)} />
    </View>
  );
}
