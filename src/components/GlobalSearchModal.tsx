import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  searchOfflineVault,
  type SearchDocKind,
  type SearchHit,
} from '../db/searchRepository';
import { RichAtlasBody, RichQuestionStem } from './RichEditorialText';
import { useExamStore } from '../stores/useExamStore';
import { useTokens } from '../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../theme/tokens';

const KINDS: Array<{ id: 'ALL' | SearchDocKind; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'TOPIC', label: 'Topics' },
  { id: 'ATLAS', label: 'Notes' },
];

export function GlobalSearchModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const atlasChapters = useExamStore((s) => s.atlasChapters);
  const blackbookItems = useExamStore((s) => s.blackbookItems);
  const pyqQuestions = useExamStore((s) => s.pyqQuestions);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);

  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'ALL' | SearchDocKind>('ALL');
  const [selectedHit, setSelectedHit] = useState<SearchHit | null>(null);

  const hits = useMemo(() => {
    if (!visible || query.trim().length < 2) return [];
    return searchOfflineVault(query, kindFilter, 40);
  }, [visible, query, kindFilter]);

  const detailBody = useMemo(() => {
    if (!selectedHit) return null;
    if (selectedHit.kind === 'ATLAS') {
      return atlasChapters.find((c) => c.id === selectedHit.docId)?.markdown_body ?? selectedHit.snippet;
    }
    if (selectedHit.kind === 'BLACKBOOK') {
      const bb = blackbookItems.find((b) => b.id === selectedHit.docId);
      if (!bb) return selectedHit.snippet;
      return [bb.meaning, bb.synonyms_antonyms, `Ex: ${bb.exam_example}`].filter(Boolean).join('\n');
    }
    if (selectedHit.kind === 'PYQ') {
      const q = pyqQuestions.find((x) => x.id === selectedHit.docId);
      if (!q) return selectedHit.snippet;
      let opts: string[] = [];
      try {
        opts = JSON.parse(q.options_json);
      } catch {
        opts = [];
      }
      return `${q.stem}\n\nCorrect: ${opts[q.correct_index] ?? ''}\n${q.explanation}\nShortcut: ${q.shortcut_tip}`;
    }
    const ct = canonicalTopics.find((c) => c.id === selectedHit.docId);
    if (!ct) return selectedHit.snippet;
    let subs: string[] = [];
    try {
      subs = JSON.parse(ct.subtopics_json ?? '[]');
    } catch {
      subs = [];
    }
    return [
      ct.pyq_frequency_label ? `PYQ: ${ct.pyq_frequency_label}` : null,
      ct.trap_2026_note ? `2026 Trap: ${ct.trap_2026_note}` : null,
      ct.course_guidance ? `Guidance: ${ct.course_guidance}` : null,
      subs.length > 0 ? `Subtopics:\n• ${subs.join('\n• ')}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }, [selectedHit, atlasChapters, blackbookItems, pyqQuestions, canonicalTopics]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
        <View style={[styles.header, { borderBottomColor: t.rule }]}>
          <Text style={[SWISS_TYPE.wordmark, { color: t.text }]}>KUON SEARCH</Text>
          <Pressable
            onPress={() => {
              setSelectedHit(null);
              onClose();
            }}
            style={styles.closeBtn}
            hitSlop={8}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.soft }}>Close</Text>
          </Pressable>
        </View>

        <View style={[styles.inputWrap, { borderBottomColor: t.rule }]}>
          <TextInput
            value={query}
            onChangeText={(val) => {
              setSelectedHit(null);
              setQuery(val);
            }}
            placeholder="Search topics, notes, or words..."
            placeholderTextColor={t.inkMuted}
            accessibilityLabel="Search topics, notes, or words"
            returnKeyType="search"
            autoFocus
            style={[styles.input, { color: t.text, borderColor: t.rule, backgroundColor: t.wash }]}
          />
          <ScrollView horizontal style={{ flexGrow: 0, flexShrink: 0, alignSelf: 'stretch' }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {KINDS.map((k) => {
              const active = kindFilter === k.id;
              return (
                <Pressable
                  key={k.id}
                  onPress={() => setKindFilter(k.id)}
                  style={[
                    styles.pill,
                    { borderColor: t.rule, backgroundColor: active ? t.ink : 'transparent' },
                  ]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: active ? t.onInk : t.text }}>
                    {k.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {selectedHit ? (
            <View style={styles.detailBox}>
              <Pressable onPress={() => setSelectedHit(null)} style={styles.backBtn}>
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: t.ink }}>
                  ← Back to {hits.length} results
                </Text>
              </Pressable>
              <Text style={[SWISS_TYPE.eyebrow, { color: t.rose }]}>
                {selectedHit.kind} · {selectedHit.subject.toUpperCase()}
              </Text>
              {selectedHit.kind === 'PYQ' ? (
                <RichQuestionStem stem={selectedHit.title} />
              ) : (
                <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>{selectedHit.title}</Text>
              )}
              {selectedHit.kind === 'ATLAS' ? (
                <RichAtlasBody text={detailBody ?? ''} />
              ) : (
                <Text style={[SWISS_TYPE.body, { color: t.text, lineHeight: 24 }]}>{detailBody}</Text>
              )}
            </View>
          ) : query.trim().length < 2 ? (
            <View style={styles.emptyBox}>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
                Instant Offline Vault Search (SQLite FTS5)
              </Text>
              <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
                Searches your active syllabus topics, classes, and personal subject notes offline.
              </Text>
            </View>
          ) : hits.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[SWISS_TYPE.body, { color: t.inkMuted }]}>No offline matches for “{query}”.</Text>
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={{
                  marginTop: 12,
                  borderWidth: 1.5,
                  borderColor: t.controlOutline,
                  minHeight: 48,
                  paddingHorizontal: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  alignSelf: 'flex-start',
                }}
              >
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.fg }}>
                  CLEAR SEARCH
                </Text>
              </Pressable>
            </View>
          ) : (
            hits.map((hit, idx) => (
              <Pressable
                key={`${hit.kind}_${hit.docId}`}
                onPress={() => setSelectedHit(hit)}
                style={[
                  styles.row,
                  idx > 0 && { borderTopWidth: RULE_WIDTH, borderTopColor: t.line },
                ]}
              >
                <Text style={[SWISS_TYPE.eyebrow, { color: t.rose }]}>
                  {hit.kind} · {hit.subject.toUpperCase()}
                </Text>
                <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>{hit.title}</Text>
                <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
                  {hit.snippet}
                </Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: RULE_WIDTH,
  },
  closeBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  inputWrap: { padding: 14, gap: 10, borderBottomWidth: RULE_WIDTH },
  input: {
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: ANEK_FONTS.medium,
    fontSize: 15,
  },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { borderWidth: RULE_WIDTH, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, minHeight: 34, justifyContent: 'center' },
  list: { paddingBottom: 40 },
  row: { paddingHorizontal: 16, paddingVertical: 14, gap: 3 },
  emptyBox: { padding: 24, gap: 8 },
  detailBox: { padding: 18, gap: 10 },
  backBtn: { paddingVertical: 6, alignSelf: 'flex-start' },
});
