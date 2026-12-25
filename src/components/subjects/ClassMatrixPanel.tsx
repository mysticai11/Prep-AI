import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SheetModal } from '../SheetModal';
import { getNextPendingClass } from '../../core/schedule';
import { openPersistedPdf, pickAndPersistPdf } from '../../core/native/sfxAndPdf';
import type {
  DbCanonicalTopicRow,
  DbCourseClassRow,
  DbSubjectConfigRow,
} from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export function ClassMatrixPanel({
  config,
  classes,
  subjectTopics,
  onOpenCustomize,
}: {
  config: DbSubjectConfigRow;
  classes: DbCourseClassRow[];
  subjectTopics: DbCanonicalTopicRow[];
  onOpenCustomize: () => void;
}) {
  const t = useTokens();
  const updateCourseClass = useExamStore((s) => s.updateCourseClass);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftPage, setDraftPage] = useState('');
  const [draftTopicIds, setDraftTopicIds] = useState<string[]>([]);

  const sorted = useMemo(
    () =>
      classes
        .filter(
          (c) => c.workspace_id === config.workspace_id && c.subject_id === config.subject_id,
        )
        .sort((a, b) => a.class_number - b.class_number),
    [classes, config.workspace_id, config.subject_id],
  );

  const doneCount = sorted.filter((c) => c.status === 'DONE').length;
  const pct = sorted.length > 0 ? Math.round((doneCount / sorted.length) * 100) : 0;
  const nextCls = useMemo(
    () => getNextPendingClass(sorted, config.workspace_id, config.subject_id),
    [sorted, config.workspace_id, config.subject_id],
  );
  const editingRow = editingId ? sorted.find((c) => c.id === editingId) ?? null : null;

  const notedRows = useMemo(
    () => sorted.filter((c) => c.title.trim().length > 0 || c.notes.trim().length > 0 || c.revised === 1),
    [sorted],
  );

  const openCell = (row: DbCourseClassRow) => {
    Haptics.selectionAsync().catch(() => undefined);
    setEditingId(row.id);
    setDraftTitle(row.title);
    setDraftNotes(row.notes);
    setDraftPage(row.pdf_page ? String(row.pdf_page) : '');
    try {
      setDraftTopicIds(JSON.parse(row.linked_topic_ids_json || '[]'));
    } catch {
      setDraftTopicIds([]);
    }
  };

  const saveMetaAndClose = () => {
    if (!editingRow) return;
    updateCourseClass({
      classId: editingRow.id,
      title: draftTitle,
      notes: draftNotes,
      linkedTopicIds: draftTopicIds,
      pdfPage: Number(draftPage) || null,
    });
    setEditingId(null);
  };

  const topicTitleById = useMemo(
    () => Object.fromEntries(subjectTopics.map((tp) => [tp.id, tp.title])),
    [subjectTopics],
  );

  return (
    <View style={[styles.wrap, { borderBottomColor: t.rule }]}>
      {/* Swiss Header Strip */}
      <View style={[styles.headerRow, { borderBottomColor: t.line }]}>
        <View style={styles.flex1}>
          <Text style={[SWISS_TYPE.eyebrow, { color: t.rose }]}>
            CLASS TRACKER · {config.classes_per_day}/DAY
          </Text>
          <Text style={[SWISS_TYPE.headerTitle, { color: t.text, marginTop: 2 }]}>
            {config.course_name || config.subject_id}
          </Text>
          <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>
            {doneCount} of {sorted.length} done ({pct}%)
            {nextCls ? ` · Next: Class ${String(nextCls.class_number).padStart(2, '0')}` : ' · All done'}
          </Text>
        </View>
        <Pressable
          onPress={onOpenCustomize}
          style={[styles.pillBtn, { borderColor: t.rule }]}
          hitSlop={6}
        >
          <Text style={[styles.pillText, { color: t.text }]}>Settings</Text>
        </Pressable>
      </View>

      {/* Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: t.donebg, borderColor: t.donebg }]} />
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Done</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: t.nextBg, borderColor: t.nextBg }]} />
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Next</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: 'transparent', borderColor: t.rule }]} />
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Upcoming</Text>
        </View>
        <Text style={[SWISS_TYPE.meta, { color: t.ink, marginLeft: 'auto' }]}>Tap any cell</Text>
      </View>

      {/* Swiss-Editorial Class Matrix */}
      <View style={styles.matrixGrid}>
        {sorted.map((cls) => {
          const isDone = cls.status === 'DONE';
          const isNext = !isDone && nextCls?.class_number === cls.class_number;
          const bg = isDone ? t.donebg : isNext ? t.nextBg : 'transparent';
          const borderColor = isDone ? t.donebg : isNext ? t.nextBg : t.rule;
          const fg = isDone || isNext ? '#FFFFFF' : t.text;
          const numText = String(cls.class_number).padStart(2, '0');
          return (
            <Pressable
              key={cls.id}
              onPress={() => openCell(cls)}
              accessibilityRole="button"
              accessibilityLabel={`Class ${cls.class_number}${isDone ? ', completed' : isNext ? ', next' : ''}${cls.revised === 1 ? ', revised' : ''}`}
              style={[styles.cell, { backgroundColor: bg, borderColor }]}
            >
              <Text
                maxFontSizeMultiplier={1.2}
                style={[styles.cellText, { color: fg }]}
              >
                {numText}
              </Text>
              {cls.revised === 1 ? (
                <Text
                  maxFontSizeMultiplier={1.1}
                  style={[styles.revMark, { color: isDone || isNext ? '#FFFFFF' : t.ink }]}
                >
                  R
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {/* Scannable List of Noted / Revised Classes */}
      {notedRows.length > 0 ? (
        <View style={[styles.notesList, { borderTopColor: t.line }]}>
          <Text style={[SWISS_TYPE.eyebrow, { color: t.soft, marginBottom: 6 }]}>
            CLASS NOTES & REVISIONS ({notedRows.length})
          </Text>
          {notedRows.slice(0, 12).map((row) => (
            <Pressable
              key={row.id}
              onPress={() => openCell(row)}
              style={[styles.noteRow, { borderTopColor: t.line }]}
            >
              <Text style={[styles.noteNum, { color: row.status === 'DONE' ? t.ink : t.rose }]}>
                {String(row.class_number).padStart(2, '0')}
              </Text>
              <View style={styles.flex1}>
                <Text style={[SWISS_TYPE.body, { color: t.text, fontFamily: ANEK_FONTS.medium }]}>
                  {row.title.trim() || `Class ${String(row.class_number).padStart(2, '0')}`}
                  {row.revised === 1 ? '  ·  Revised' : ''}
                </Text>
                {row.notes.trim() ? (
                  <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 1 }]}>
                    {row.notes.trim()}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Fast Class Cell Editor Sheet */}
      <SheetModal
        visible={editingRow !== null}
        title={
          editingRow
            ? `${config.course_name || config.subject_id} — Class ${String(editingRow.class_number).padStart(2, '0')}`
            : 'Class'
        }
        onClose={saveMetaAndClose}
      >
        {editingRow ? (
          <View style={styles.sheetBody}>
            <View style={styles.toggleRow}>
              <Pressable
                onPress={() => {
                  const nextStatus = editingRow.status === 'DONE' ? 'PENDING' : 'DONE';
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                  if (nextStatus === 'DONE') {
                    triggerSakuga({ kind: 'BLOCK_DONE', nonce: Date.now() });
                  }
                  updateCourseClass({ classId: editingRow.id, status: nextStatus });
                }}
                style={[
                  styles.actionBtn,
                  {
                    borderColor: editingRow.status === 'DONE' ? t.donebg : t.rule,
                    backgroundColor: editingRow.status === 'DONE' ? t.donebg : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: editingRow.status === 'DONE' ? '#FFFFFF' : t.text },
                  ]}
                >
                  {editingRow.status === 'DONE' ? 'Done ✓' : 'Mark Done'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  updateCourseClass({
                    classId: editingRow.id,
                    revised: editingRow.revised === 1 ? 0 : 1,
                  });
                }}
                style={[
                  styles.actionBtn,
                  {
                    borderColor: editingRow.revised === 1 ? t.ink : t.rule,
                    backgroundColor: editingRow.revised === 1 ? t.wash : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: editingRow.revised === 1 ? t.ink : t.text },
                  ]}
                >
                  {editingRow.revised === 1 ? 'Revised ✓' : 'Mark Revised'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.field}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>1-line class title (optional)</Text>
              <TextInput
                value={draftTitle}
                onChangeText={setDraftTitle}
                placeholder="e.g. Successive % & Mixture"
                placeholderTextColor={t.soft}
                style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Notes (optional)</Text>
              <TextInput
                value={draftNotes}
                onChangeText={setDraftNotes}
                placeholder="Key shortcuts, tricky sums, timestamps..."
                placeholderTextColor={t.soft}
                multiline
                style={[styles.input, styles.notesInput, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>

            {/* Local PDF Page Link */}
            <View style={[styles.pdfBox, { borderColor: t.rule }]}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                {editingRow.pdf_uri
                  ? `Local PDF attached${editingRow.pdf_page ? ` · p.${editingRow.pdf_page}` : ''}`
                  : 'Link local PDF page (optional)'}
              </Text>
              <View style={styles.pdfRow}>
                <TextInput
                  placeholder="Page #"
                  placeholderTextColor={t.soft}
                  keyboardType="number-pad"
                  value={draftPage}
                  onChangeText={setDraftPage}
                  style={[styles.pageInput, { borderColor: t.rule, color: t.text, backgroundColor: t.paper }]}
                />
                <Pressable
                  onPress={async () => {
                    const picked = await pickAndPersistPdf();
                    if (picked) {
                      updateCourseClass({
                        classId: editingRow.id,
                        pdfUri: picked.uri,
                        pdfPage: Number(draftPage) || null,
                      });
                    }
                  }}
                  style={[styles.pillBtn, { borderColor: t.rule }]}
                >
                  <Text style={[styles.pillText, { color: t.ink }]}>
                    {editingRow.pdf_uri ? 'Replace PDF' : '+ PDF'}
                  </Text>
                </Pressable>
                {editingRow.pdf_uri ? (
                  <Pressable
                    onPress={() =>
                      openPersistedPdf(editingRow.pdf_uri!, Number(draftPage) || editingRow.pdf_page)
                    }
                    style={[styles.pillBtn, { borderColor: t.ink, backgroundColor: t.ink }]}
                  >
                    <Text style={[styles.pillText, { color: '#FFFFFF' }]}>Open</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Optional Canonical Syllabus Topic Tagging (Links PYQ Diagnostic Weakness back to Classes) */}
            {subjectTopics.length > 0 ? (
              <View style={styles.field}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                  Tag syllabus topic(s) covered (optional — links PYQ Weakness)
                </Text>
                <View style={styles.chipWrap}>
                  {subjectTopics.map((tp) => {
                    const active = draftTopicIds.includes(tp.id);
                    return (
                      <Pressable
                        key={tp.id}
                        onPress={() =>
                          setDraftTopicIds((prev) =>
                            prev.includes(tp.id) ? prev.filter((x) => x !== tp.id) : [...prev, tp.id],
                          )
                        }
                        style={[
                          styles.topicChip,
                          {
                            borderColor: active ? t.ink : t.rule,
                            backgroundColor: active ? t.ink : 'transparent',
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: ANEK_FONTS.semibold,
                            fontSize: 12,
                            color: active ? '#FFFFFF' : t.text,
                          }}
                        >
                          {topicTitleById[tp.id] ?? tp.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <Pressable
              onPress={saveMetaAndClose}
              style={[styles.saveBtn, { backgroundColor: t.donebg }]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: '#FFFFFF' }}>
                Save Class
              </Text>
            </Pressable>
          </View>
        ) : null}
      </SheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  wrap: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: RULE_WIDTH, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 10, borderBottomWidth: 1 },
  pillBtn: { borderWidth: RULE_WIDTH, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  pillText: { fontFamily: ANEK_FONTS.bold, fontSize: 12 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 12, height: 12, borderWidth: RULE_WIDTH },
  matrixGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: {
    minWidth: 48,
    height: 44,
    paddingHorizontal: 5,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cellText: { fontFamily: ANEK_FONTS.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
  revMark: { position: 'absolute', top: 2, right: 3, fontFamily: ANEK_FONTS.bold, fontSize: 9 },
  notesList: { paddingTop: 10, borderTopWidth: 1 },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8, borderTopWidth: 1 },
  noteNum: { fontFamily: ANEK_FONTS.bold, fontSize: 14, fontVariant: ['tabular-nums'], minWidth: 26 },
  sheetBody: { gap: 14 },
  toggleRow: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, height: 44, borderWidth: RULE_WIDTH, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: ANEK_FONTS.bold, fontSize: 14 },
  field: { gap: 6 },
  input: { borderWidth: RULE_WIDTH, paddingHorizontal: 12, paddingVertical: 10, fontFamily: ANEK_FONTS.regular, fontSize: 15 },
  notesInput: { minHeight: 72, textAlignVertical: 'top' },
  pdfBox: { borderWidth: RULE_WIDTH, padding: 12, gap: 8 },
  pdfRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pageInput: { width: 72, height: 36, borderWidth: RULE_WIDTH, paddingHorizontal: 8, fontFamily: ANEK_FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  topicChip: { borderWidth: RULE_WIDTH, paddingHorizontal: 10, paddingVertical: 6 },
  saveBtn: { height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
