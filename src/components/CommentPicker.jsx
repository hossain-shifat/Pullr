import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Scroll as ScrollView } from '../lib/motion';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { sizes, type } from '../theme/tokens';
import { useApp } from '../state/AppContext';
import { fmtTimestamp } from '../lib/format';
import { T, Chip, Card, Button, IconButton, Radio } from './Ui';

/** Card on Home: offered ONLY when the source has no chapters in its description/metadata (or to change a comment pick). */
export function CommentChaptersCard({ data }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  if (!data?.commentsAvailable) return null;
  const fromComment = data.chapters.source === 'comment';
  return (
    <>
      <Card padded style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: sizes.radiusButton, backgroundColor: colors.chaptersBg, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="message-square" size={18} color={colors.chapters} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T size={type.option} weight="semibold">{fromComment ? 'Chapters from a comment' : 'No chapters in the description'}</T>
            <T size={type.meta} color={colors.muted}>{fromComment ? `${data.chapters.count} chapters will be embedded` : 'Some creators list them in a comment. Pick one to embed.'}</T>
          </View>
        </View>
        <Button label={fromComment ? 'Change comment' : 'Choose from comments'} icon="list" variant="secondary" onPress={() => setOpen(true)} />
      </Card>
      <CommentPicker visible={open} onClose={() => setOpen(false)} hasPick={fromComment} />
    </>
  );
}

function CandidateCard({ c, selected, onPress }) {
  const { colors } = useTheme();
  const preview = c.chapters.slice(0, 4);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress}
      style={{ borderRadius: sizes.radiusCard, borderWidth: 1.5, borderColor: selected ? colors.primary : colors.line, backgroundColor: selected ? colors.selectedBg : colors.base200, padding: 12, gap: 10, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={type.body} weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>{c.author}</T>
        {c.pinned ? <Chip tone="primary" icon="map-pin" label="Pinned" /> : null}
        {c.uploader ? <Chip tone="solid" label="Creator" /> : null}
        <View style={{ flex: 1 }} />
        {c.likes ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Feather name="thumbs-up" size={12} color={colors.muted} /><T size={type.meta} color={colors.muted}>{c.likes}</T></View> : null}
        <Radio selected={selected} />
      </View>
      <View style={{ gap: 4 }}>
        {preview.map((ch, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <T size={type.meta} weight="medium" color={colors.chapters} style={{ width: 54, fontVariant: ['tabular-nums'] }}>{fmtTimestamp(ch.startTime)}</T>
            <T size={type.meta} numberOfLines={1} style={{ flex: 1 }}>{ch.title || '—'}</T>
          </View>
        ))}
        {c.chapters.length > preview.length ? <T size={type.meta} color={colors.muted}>{`+ ${c.chapters.length - preview.length} more`}</T> : null}
      </View>
      <Chip tone="chapters" icon="bookmark" label={`${c.chapters.length} chapters`} />
    </Pressable>
  );
}

export function CommentPicker({ visible, onClose, hasPick }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { loadCommentCandidates, applyCommentChapters, showToast } = useApp();
  const [state, setState] = useState({ status: 'loading', list: [], error: null });
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading', list: [], error: null }); setSel(null);
    try { setState({ status: 'ready', list: await loadCommentCandidates(), error: null }); }
    catch (e) { setState({ status: 'error', list: [], error: e.message || 'Could not load comments.' }); }
  }, [loadCommentCandidates]);
  useEffect(() => { if (visible) load(); }, [visible, load]);

  const apply = async (id) => {
    setBusy(true);
    try { await applyCommentChapters(id); showToast(id == null ? 'Chapters removed' : 'Chapters selected', 'success'); onClose(); }
    catch (e) { showToast(e.message || 'Could not use that comment', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={{ width: '100%', maxWidth: 560, maxHeight: '88%', minHeight: 320, backgroundColor: colors.base100, borderTopLeftRadius: sizes.radiusSheet, borderTopRightRadius: sizes.radiusSheet, borderTopWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
          <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <View style={{ flex: 1 }}>
              <T size={type.sheet} weight="semibold">Choose chapters comment</T>
            </View>
            <IconButton name="x" label="Close" onPress={onClose} />
          </View>
          {state.status === 'loading' ? (
            <View style={{ alignItems: 'center', gap: 12, padding: 40 }}>
              <ActivityIndicator color={colors.primary} size="large" />
              <T size={type.option} weight="semibold">Reading comments…</T>
              <T size={type.meta} color={colors.muted} style={{ textAlign: 'center' }}>This can take up to a minute for popular videos.</T>
            </View>
          ) : state.status === 'error' ? (
            <View style={{ alignItems: 'center', gap: 12, padding: 28 }}>
              <Feather name="alert-circle" size={28} color={colors.error} />
              <T style={{ textAlign: 'center' }}>{state.error}</T>
              <Button label="Try again" onPress={load} style={{ paddingHorizontal: 28 }} />
            </View>
          ) : state.list.length === 0 ? (
            <View style={{ alignItems: 'center', gap: 10, padding: 32 }}>
              <Feather name="message-square" size={28} color={colors.muted} />
              <T size={type.option} weight="semibold">No comments with timestamps</T>
              <T size={type.meta} color={colors.muted} style={{ textAlign: 'center' }}>Only the top ~100 comments are checked.</T>
            </View>
          ) : (
            <>
              <T size={type.meta} color={colors.muted} style={{ paddingHorizontal: 16, paddingTop: 12 }}>Select the comment that holds the correct chapter list.</T>
              <ScrollView style={{ flexShrink: 1 }} nestedScrollEnabled contentContainerStyle={{ padding: 16, paddingBottom: 8 }}>
                {state.list.map((c) => <CandidateCard key={c.id} c={c} selected={sel === c.id} onPress={() => setSel(c.id)} />)}
              </ScrollView>
            </>
          )}
          <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: colors.line }}>
            {hasPick ? <Button label="Remove" variant="secondary" flex={1} loading={busy} onPress={() => apply(null)} /> : null}
            <Button label="Use these chapters" flex={hasPick ? 1.6 : 1} disabled={sel == null} loading={busy} onPress={() => apply(sel)} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
