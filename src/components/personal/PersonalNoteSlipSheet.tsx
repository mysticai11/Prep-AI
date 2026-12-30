import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Heart, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { getPref, setPref } from '../../db/repository';
import { MangaHankoStamp } from '../manga/MangaHankoStamp';
import {
  getCachedPrivateNotes,
  getSeenLiveNoteIds,
  markLiveNoteIdsSeen,
} from '../../core/liveSync/liveSyncClient';
import { resolveHerNotesWithLivePack } from '../../core/liveSync/liveSyncEngine';
import {
  getDailyNoteIndex,
  HER_PERSONAL_NOTES,
} from '../../seeds/personal/herNotesFromYou';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const FAV_PREF_KEY = 'her_favorite_note_indices';

function loadFavorites(): Set<number> {
  try {
    const raw = getPref(FAV_PREF_KEY, '[]');
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      return new Set(arr.filter((x): x is number => typeof x === 'number'));
    }
  } catch {
    // ignore corrupt pref
  }
  return new Set();
}

/**
 * From-scratch Folded Sakura Note Slip for Her Mode.
 * Sharp 0dp ink border, corner registration ticks, pressed rose 花 hanko seal.
 */
export function PersonalNoteSlipSheet({
  visible,
  todayIso,
  onClose,
}: {
  visible: boolean;
  todayIso: string;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [resolvedNotes, setResolvedNotes] = useState(() =>
    resolveHerNotesWithLivePack(
      HER_PERSONAL_NOTES,
      getCachedPrivateNotes(),
      todayIso,
      getSeenLiveNoteIds(),
      getDailyNoteIndex(todayIso),
    ).items,
  );
  const [noteIdx, setNoteIdx] = useState<number>(() =>
    resolveHerNotesWithLivePack(
      HER_PERSONAL_NOTES,
      getCachedPrivateNotes(),
      todayIso,
      getSeenLiveNoteIds(),
      getDailyNoteIndex(todayIso),
    ).featuredIndex,
  );
  const [favorites, setFavorites] = useState<Set<number>>(() => loadFavorites());
  const [favsOnly, setFavsOnly] = useState(false);

  useEffect(() => {
    if (visible) {
      const live = getCachedPrivateNotes();
      const res = resolveHerNotesWithLivePack(
        HER_PERSONAL_NOTES,
        live,
        todayIso,
        getSeenLiveNoteIds(),
        getDailyNoteIndex(todayIso),
      );
      setResolvedNotes(res.items);
      setNoteIdx(res.featuredIndex);
      setFavorites(loadFavorites());
      setFavsOnly(false);
      if (res.unseenIds.length > 0) markLiveNoteIdsSeen(res.unseenIds);
    }
  }, [visible, todayIso]);

  const favList = Array.from(favorites).sort((a, b) => a - b);
  const displayIndices =
    favsOnly && favList.length > 0
      ? favList.filter((i) => i < resolvedNotes.length)
      : Array.from({ length: Math.max(1, resolvedNotes.length) }, (_, i) => i);
  const total = Math.max(1, displayIndices.length);
  const safePos = ((noteIdx % total) + total) % total;
  const safeIdx = displayIndices[safePos] ?? 0;
  const currentNote = resolvedNotes[safeIdx]?.text ?? '';
  const isPinnedToday = Boolean(resolvedNotes[safeIdx]?.isPinnedToday);
  const isFav = favorites.has(safeIdx);
  const roseColor = t.isDark ? t.nowText : t.nowFill;

  const toggleFavorite = () => {
    triggerHaptic('selection');
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(safeIdx)) next.delete(safeIdx);
      else next.add(safeIdx);
      setPref(FAV_PREF_KEY, JSON.stringify([...next]));
      return next;
    });
  };

  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close note slip" />
        <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View
            style={[
              styles.slip,
              { backgroundColor: t.bgPaper, borderColor: t.nowFill },
            ]}
          >
            <View pointerEvents="none" style={[styles.tickTL, { borderColor: t.nowFill }]} />
            <View pointerEvents="none" style={[styles.tickTR, { borderColor: t.nowFill }]} />
            <View pointerEvents="none" style={[styles.tickBL, { borderColor: t.nowFill }]} />
            <View pointerEvents="none" style={[styles.tickBR, { borderColor: t.nowFill }]} />

            <View style={[styles.header, { borderBottomColor: t.nowFill }]}>
              <Text style={[styles.eyebrow, { color: roseColor }]}>
                {isPinnedToday ? 'FOR TODAY · ' : 'A NOTE FOR YOU · '}
                {formatCalendarDayLabel(todayIso).toUpperCase()}
              </Text>
              <View style={styles.headerRight}>
                <Pressable
                  onPress={toggleFavorite}
                  accessibilityRole="button"
                  accessibilityLabel={isFav ? 'Remove from favorites' : 'Save note as favorite'}
                  style={styles.iconBtn}
                >
                  <Heart
                    size={18}
                    color={isFav ? roseColor : t.inkMuted}
                    fill={isFav ? roseColor : 'transparent'}
                    strokeWidth={2}
                  />
                </Pressable>
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close note slip"
                  style={styles.iconBtn}
                >
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
            </View>

            <View style={styles.noteArea}>
              <ScrollView style={{ maxHeight: 280 }}>
                <Text style={[styles.noteText, { color: t.fg }]}>{currentNote}</Text>
              </ScrollView>
              <View style={styles.stampRow}>
                <View style={styles.stampLeft}>
                  <Text style={[styles.noteCount, { color: t.inkMuted }]}>
                    {safePos + 1} / {total}
                  </Text>
                  {favList.length > 0 ? (
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setFavsOnly((v) => !v);
                        setNoteIdx(0);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.savedBtn,
                        {
                          borderColor: favsOnly ? t.nowFill : t.hairline,
                          backgroundColor: favsOnly ? t.accentSoft : 'transparent',
                        },
                      ]}
                    >
                      <Text style={[styles.savedText, { color: favsOnly ? roseColor : t.fg }]}>
                        {favsOnly ? 'ALL NOTES' : `SAVED (${favList.length})`}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <MangaHankoStamp size={28} color={roseColor} accessibilityLabel="Rose seal" />
              </View>
            </View>

            <View style={[styles.footer, { borderTopColor: t.fg }]}>
              <Pressable
                onPress={() => {
                  if (total <= 1) return;
                  triggerHaptic('selection');
                  setNoteIdx((prev) => (prev - 1 + total) % total);
                }}
                accessibilityRole="button"
                accessibilityLabel="Previous note"
                style={[styles.navBtn, { borderRightColor: t.hairline }]}
              >
                <ChevronLeft size={16} color={t.fg} strokeWidth={2} />
                <Text style={[styles.navText, { color: t.fg }]}>Prev</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  if (total <= 1) return;
                  triggerHaptic('selection');
                  setNoteIdx((prev) => (prev + 1) % total);
                }}
                accessibilityRole="button"
                accessibilityLabel="Next note"
                style={[styles.nextBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.nextText, { color: t.onFill }]}>Next note</Text>
                <ChevronRight size={16} color={t.onFill} strokeWidth={2.2} />
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  wrap: { paddingHorizontal: GRID.outerMargin },
  slip: {
    borderWidth: 2,
    position: 'relative',
  },
  tickTL: { position: 'absolute', top: 5, left: 5, width: 9, height: 9, borderTopWidth: 1.5, borderLeftWidth: 1.5 },
  tickTR: { position: 'absolute', top: 5, right: 5, width: 9, height: 9, borderTopWidth: 1.5, borderRightWidth: 1.5 },
  tickBL: { position: 'absolute', bottom: 5, left: 5, width: 9, height: 9, borderBottomWidth: 1.5, borderLeftWidth: 1.5 },
  tickBR: { position: 'absolute', bottom: 5, right: 5, width: 9, height: 9, borderBottomWidth: 1.5, borderRightWidth: 1.5 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 18,
    paddingRight: 8,
    minHeight: 52,
    borderBottomWidth: 1.5,
    gap: 8,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  eyebrow: { flex: 1, fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  iconBtn: { width: 40, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  noteArea: { paddingHorizontal: 22, paddingVertical: 24, gap: 18 },
  noteText: { fontFamily: FONTS.medium, fontSize: 18, lineHeight: 28 },
  stampRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stampLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  noteCount: { fontFamily: FONTS.bold, fontSize: 11, fontVariant: ['tabular-nums'] },
  savedBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderWidth: 1,
    justifyContent: 'center',
  },
  savedText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1.5,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
    paddingHorizontal: 20,
    borderRightWidth: 1,
  },
  navText: { fontFamily: FONTS.semibold, fontSize: 14 },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
