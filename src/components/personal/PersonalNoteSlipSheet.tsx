import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Heart, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { getPref, setPref } from '../../db/repository';
import { MangaHankoStamp } from '../manga/MangaHankoStamp';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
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
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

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
  const displayIndices = favsOnly && favList.length > 0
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close note" />
        <SafeAreaView edges={['bottom']} style={styles.wrap}>
          <View
            style={[
              styles.slip,
              { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
            ]}
          >
            <View style={[styles.header, { borderBottomColor: t.nowFill }]}>
              <Text style={[styles.eyebrow, { color: t.nowText }]}>
                {isPinnedToday ? 'FOR TODAY · ' : 'A NOTE FOR YOU · '}
                {formatCalendarDayLabel(todayIso).toUpperCase()}
              </Text>
              <View style={styles.headerRight}>
                <Pressable
                  onPress={toggleFavorite}
                  accessibilityRole="button"
                  accessibilityLabel={isFav ? 'Remove from favorites' : 'Save note as favorite'}
                  style={styles.closeBtn}
                >
                  <Heart
                    size={18}
                    color={isFav ? roseColor : t.inkSecondary}
                    fill={isFav ? roseColor : 'transparent'}
                    strokeWidth={2}
                  />
                </Pressable>
                <Pressable onPress={onClose} accessibilityRole="button" style={styles.closeBtn}>
                  <X size={20} color={t.inkSecondary} strokeWidth={2} />
                </Pressable>
              </View>
            </View>
            <MangaHalftoneBand color={t.nowFill} height={8} rows={2} opacity={0.18} />

            <View style={styles.noteArea}>
              <Text style={[styles.noteText, { color: t.inkPrimary }]}>{currentNote}</Text>
              <View style={styles.stampRow}>
                <Pressable
                  onPress={() => {
                    if (favList.length === 0) return;
                    triggerHaptic('selection');
                    setFavsOnly((v) => !v);
                    setNoteIdx(0);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={[styles.noteCount, { color: favsOnly ? roseColor : t.inkSecondary }]}>
                    {safePos + 1} / {total}
                    {favList.length > 0
                      ? favsOnly
                        ? ' · Saved only (tap for all)'
                        : ` · ${favList.length} saved`
                      : ''}
                  </Text>
                </Pressable>
                <MangaHankoStamp size={26} color={roseColor} accessibilityLabel="Rose seal" />
              </View>
            </View>

            <View style={[styles.footer, { borderTopColor: t.borderHairline }]}>
              <Pressable
                onPress={() => {
                  if (total <= 1) return;
                  triggerHaptic('selection');
                  setNoteIdx((prev) => (prev - 1 + total) % total);
                }}
                accessibilityRole="button"
                accessibilityLabel="Previous note"
                style={[styles.navBtn, { borderColor: t.borderHairline }]}
              >
                <ChevronLeft size={16} color={t.inkPrimary} strokeWidth={2} />
                <Text style={[styles.secondaryText, { color: t.inkPrimary }]}>Prev</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  if (total <= 1) return;
                  triggerHaptic('selection');
                  setNoteIdx((prev) => (prev + 1) % total);
                }}
                accessibilityRole="button"
                accessibilityLabel="Next note"
                style={[styles.navBtn, { borderColor: t.borderHairline }]}
              >
                <Text style={[styles.secondaryText, { color: t.inkPrimary }]}>Next</Text>
                <ChevronRight size={16} color={t.inkPrimary} strokeWidth={2} />
              </Pressable>

              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>Close</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  wrap: { paddingHorizontal: GRID.outerMargin, paddingBottom: 24 },
  slip: {
    borderRadius: RADIUS.sheet,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 4,
    minHeight: 50,
    borderBottomWidth: 1,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  eyebrow: { fontFamily: FONTS.semibold, fontSize: 12 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  noteArea: { paddingHorizontal: 20, paddingVertical: 24, gap: 18 },
  noteText: { fontFamily: FONTS.medium, fontSize: 18, lineHeight: 27 },
  stampRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  noteCount: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  footer: {
    flexDirection: 'row',
    gap: 8,
    padding: 14,
    borderTopWidth: 1,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: RADIUS.card,
  },
  secondaryText: { fontFamily: FONTS.medium, fontSize: 13 },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
