import React, { useEffect, useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Search, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import {
  CURATED_REASONING_TOPICS,
  type CompletedReasoningTopic,
  type ReasoningPickerItem,
} from '../../core/weekly/types';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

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
        label: grp === 'JKSSB CORE' ? 'JKSSB core' : 'Bank only',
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
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
        <View style={[styles.header, { borderBottomColor: t.borderHairline }]}>
          <View>
            <Text style={[styles.title, { color: t.inkPrimary }]}>Reasoning topic</Text>
            <Text style={[styles.headerSub, { color: t.inkSecondary }]}>
              {doneMap.size} of {CURATED_REASONING_TOPICS.length} done
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setQuery('');
              onClose();
            }}
            accessibilityRole="button"
            style={styles.closeBtn}
          >
            <X size={20} color={t.inkSecondary} strokeWidth={2} />
          </Pressable>
        </View>

        <View style={styles.searchWrap}>
          <View style={[styles.searchBox, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
            <Search size={16} color={t.inkSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search topic"
              placeholderTextColor={t.inkSecondary}
              style={[styles.searchInput, { color: t.inkPrimary }]}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} accessibilityRole="button">
                <X size={16} color={t.inkSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
          {groups.map((grp) => (
            <View key={grp.key} style={styles.groupWrap}>
              <Text style={[styles.groupLabel, { color: t.inkSecondary }]}>{grp.label}</Text>
              <View style={[styles.paperCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                {grp.items.map((item, idx) => {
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
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                        isActive && { backgroundColor: t.accentSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.rowTitle,
                          { color: isActive ? t.actionText : t.inkPrimary },
                        ]}
                      >
                        {item.title}
                      </Text>
                      {item.tag ? (
                        <View style={[styles.tagPill, { backgroundColor: t.bgSubtle }]}>
                          <Text style={[styles.tagText, { color: t.inkSecondary }]}>
                            {item.tag}
                          </Text>
                        </View>
                      ) : null}
                      {done ? (
                        <View style={styles.doneMeta}>
                          <Text style={[styles.doneText, { color: t.inkSecondary }]}>
                            Done · {done.classesDone} {done.classesDone === 1 ? 'class' : 'classes'}
                          </Text>
                          <Check size={14} color={t.success} strokeWidth={2.4} />
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
        </KeyboardAvoidingView>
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
    paddingHorizontal: GRID.outerMargin,
    minHeight: 56,
    borderBottomWidth: 1,
  },
  title: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.3 },
  headerSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { paddingHorizontal: GRID.outerMargin, paddingTop: 12, paddingBottom: 4 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 14 },
  content: { padding: GRID.outerMargin, gap: 16, paddingBottom: 32 },
  groupWrap: { gap: 8 },
  groupLabel: { fontFamily: FONTS.semibold, fontSize: 12 },
  paperCard: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 50,
    gap: 8,
  },
  rowTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 15 },
  tagPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill },
  tagText: { fontFamily: FONTS.medium, fontSize: 11 },
  doneMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  doneText: { fontFamily: FONTS.regular, fontSize: 11, fontVariant: ['tabular-nums'] },
});
