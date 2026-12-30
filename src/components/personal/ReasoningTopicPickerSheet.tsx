import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, X } from 'lucide-react-native';
import {
  BoundBookShell,
  BoundSectionRule,
  CelInkSlashText,
} from '../book/BoundBookPrimitives';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import {
  CURATED_REASONING_TOPICS,
  type CompletedReasoningTopic,
  type ReasoningPickerItem,
} from '../../core/weekly/types';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

export { CURATED_REASONING_TOPICS, type ReasoningPickerItem };

export function ReasoningTopicPickerSheet({
  visible,
  activeTopicId,
  completedTopics,
  onSelect,
  onClose,
}: {
  visible: boolean;
  activeTopicId: string | null;
  completedTopics: readonly CompletedReasoningTopic[];
  onSelect: (topic: { id: string; title: string }) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const doneMap = useMemo(() => {
    const map = new Map<string, CompletedReasoningTopic>();
    for (const c of completedTopics) map.set(c.topicId, c);
    return map;
  }, [completedTopics]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (['JKSSB CORE', 'BANK ONLY'] as const)
      .map((grp) => ({
        key: grp,
        label: grp === 'JKSSB CORE' ? 'JKSSB CORE' : 'BANK ONLY',
        items: CURATED_REASONING_TOPICS.filter(
          (i) => i.group === grp && (!q || i.title.toLowerCase().includes(q)),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        setQuery('');
        onClose();
      }}
    >
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <BoundBookShell>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.flex}>
                <Text style={[styles.title, { color: t.fg }]}>REASONING INDEX</Text>
                <Text style={[styles.headerSub, { color: t.inkMuted }]}>
                  {doneMap.size} / {CURATED_REASONING_TOPICS.length} TOPICS LOGGED
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setQuery('');
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Close Reasoning topic picker"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2.2} />
              </Pressable>
            </View>
            <MangaHalftoneBand color={t.actionFill} height={6} rows={2} opacity={0.2} />

            <View style={[styles.searchRow, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
              <Search size={16} color={t.inkMuted} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search or enter a Reasoning topic..."
                placeholderTextColor={t.inkMuted}
                returnKeyType="search"
                style={[styles.searchInput, { color: t.fg }]}
              />
              {query ? (
                <Pressable
                  onPress={() => setQuery('')}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  style={styles.clearSearchBtn}
                >
                  <X size={16} color={t.fg} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: Math.max(insets.bottom, 24) + 12 },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              {groups.length === 0 && query.trim() ? (
                <View style={[styles.emptyBlock, { borderBottomColor: t.fg, borderTopColor: t.fg, backgroundColor: t.plane }]}>
                  <Text style={[styles.emptyTitle, { color: t.fg }]}>NO LISTED MATCH</Text>
                  <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                    Use your search text as a custom Reasoning topic.
                  </Text>
                  <Pressable
                    onPress={() => {
                      const clean = query.trim();
                      const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
                      triggerHaptic('selection');
                      onSelect({ id: `rs_custom_${slug || Date.now()}`, title: clean });
                      setQuery('');
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={[styles.useCustomBtn, { backgroundColor: t.actionFill }]}
                  >
                    <Text style={[styles.useCustomText, { color: t.onFill }]}>
                      USE &ldquo;{query.trim().toUpperCase()}&rdquo;
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {groups.map((grp) => (
                <View key={grp.key}>
                  <BoundSectionRule label={grp.label} style={styles.ruleNoPad} />
                  {grp.items.map((item) => {
                    const isActive = activeTopicId === item.id;
                    const done = doneMap.get(item.id);
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          onSelect({ id: item.id, title: item.title });
                          setQuery('');
                          onClose();
                        }}
                        accessibilityRole="button"
                        style={[
                          styles.row,
                          { borderBottomColor: t.hairline },
                          isActive && {
                            backgroundColor: t.accentSoft,
                            borderLeftWidth: 4,
                            borderLeftColor: t.actionFill,
                          },
                        ]}
                      >
                        <View style={styles.rowBody}>
                          <CelInkSlashText
                            slashed={Boolean(done) && !isActive}
                            color={isActive ? t.actionText : done ? t.inkMuted : t.fg}
                            slashColor={t.actionFill}
                            style={styles.rowTitle}
                          >
                            {item.title}
                          </CelInkSlashText>
                        </View>
                        {item.tag ? (
                          <Text style={[styles.tagText, { color: t.inkMuted }]}>
                            {item.tag.toUpperCase()}
                          </Text>
                        ) : null}
                        {done ? (
                          <Text style={[styles.doneText, { color: t.actionText }]}>
                            {done.classesDone}C
                          </Text>
                        ) : isActive ? (
                          <Text style={[styles.doneText, { color: t.actionText }]}>NOW</Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </KeyboardAvoidingView>
        </BoundBookShell>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  headerSub: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    minHeight: 48,
    borderBottomWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 15, minHeight: 44 },
  clearSearchBtn: { width: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  content: {
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    paddingTop: 6,
    gap: 10,
  },
  ruleNoPad: { paddingHorizontal: 0, marginTop: 8 },
  emptyBlock: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 10,
    gap: 8,
    marginTop: 8,
  },
  emptyTitle: { fontFamily: FONTS.condensed, fontSize: 20, letterSpacing: 0.5 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13 },
  useCustomBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  useCustomText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    minHeight: 52,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowBody: { flex: 1 },
  rowTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 20 },
  tagText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  doneText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
});
