import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Grid3X3, SlidersHorizontal } from 'lucide-react-native';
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
import { FONTS, RADIUS, TYPE } from '../../theme/tokens';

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

  const [showMatrix, setShowMatrix] = useState(false);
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

  const topicTitleById = useMemo(
    () => Object.fromEntries(subjectTopics.map((tp) => [tp.id, tp.title])),
    [subjectTopics],
  );

  const nextLinkedLabel = useMemo(() => {
    if (!nextCls) return '';
    if (nextCls.title.trim()) return nextCls.title.trim();
    try {
      const ids = JSON.parse(nextCls.linked_topic_ids_json || '[]');
      if (Array.isArray(ids) && typeof ids[0] === 'string' && topicTitleById[ids[0]]) {
        return topicTitleById[ids[0]];
      }
    } catch {
      // ignore
    }
    return '';
  }, [nextCls, topicTitleById]);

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

  return (
    <>
      {/* Compact Class Progress Strip (NEVER hides the subject's full syllabus topics below!) */}
      <View style={[styles.strip, { backgroundColor: t.surface, borderColor: t.line }]}>
        <View style={styles.stripTop}>
          <View style={styles.flex1}>
            <Text style={[TYPE.meta, { color: t.muted }]}>
              Course tracker · {config.classes_per_day}/day
            </Text>
            <Text style={[styles.stripTitle, { color: t.text }]}>
              {config.course_name || config.subject_id}
            </Text>
          </View>
          <Text style={[TYPE.monoMedium, { color: t.ink }]}>
            {doneCount}/{sorted.length}
          </Text>
        </View>

        <View style={[styles.track, { backgroundColor: t.wash }]}>
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: t.ink }]} />
        </View>

        <View style={styles.stripBottom}>
          <Text style={[TYPE.meta, { color: t.soft, flex: 1 }]}>
            {nextCls
              ? `Next: Class ${String(nextCls.class_number).padStart(2, '0')}${nextLinkedLabel ? ` — ${nextLinkedLabel}` : ''}`
              : 'All classes complete'}
          </Text>
          <Pressable
            onPress={() => setShowMatrix(true)}
            style={[styles.stripBtn, { borderColor: t.line, backgroundColor: t.wash }]}
          >
            <Grid3X3 size={13} strokeWidth={1.7} color={t.text} />
            <Text style={[styles.stripBtnText, { color: t.text }]}>Matrix</Text>
          </Pressable>
          <Pressable
            onPress={onOpenCustomize}
            hitSlop={6}
            accessibilityLabel="Course settings"
            style={[styles.iconBtn, { borderColor: t.line, backgroundColor: t.wash }]}
          >
            <SlidersHorizontal size={14} strokeWidth={1.6} color={t.soft} />
          </Pressable>
        </View>
      </View>

      {/* Class Matrix Sheet */}
      <SheetModal
        visible={showMatrix}
        title={`${config.course_name || config.subject_id} (${doneCount}/${sorted.length})`}
        onClose={() => setShowMatrix(false)}
      >
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: t.donebg, borderColor: t.donebg }]} />
            <Text style={[TYPE.meta, { color: t.soft }]}>Done</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: t.nextBg, borderColor: t.nextBg }]} />
            <Text style={[TYPE.meta, { color: t.soft }]}>Next</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: 'transparent', borderColor: t.rule }]} />
            <Text style={[TYPE.meta, { color: t.soft }]}>Upcoming</Text>
          </View>
          <Text style={[TYPE.meta, { color: t.muted, marginLeft: 'auto' }]}>Tap cell to log</Text>
        </View>

        <View style={styles.matrixGrid}>
          {sorted.map((cls) => {
            const isDone = cls.status === 'DONE';
            const isNext = !isDone && nextCls?.class_number === cls.class_number;
            const bg = isDone ? t.donebg : isNext ? t.nextBg : t.wash;
            const borderColor = isDone ? t.donebg : isNext ? t.nextBg : t.line;
            const fg = isDone || isNext ? t.onDone : t.text;
            const numText = String(cls.class_number).padStart(2, '0');
            return (
              <Pressable
                key={cls.id}
                onPress={() => openCell(cls)}
                accessibilityRole="button"
                accessibilityLabel={`Class ${cls.class_number}${isDone ? ', completed' : isNext ? ', next' : ''}`}
                style={[styles.cell, { backgroundColor: bg, borderColor }]}
              >
                <Text maxFontSizeMultiplier={1.2} style={[styles.cellText, { color: fg }]}>
                  {numText}
                </Text>
                {cls.revised === 1 ? (
                  <Text
                    maxFontSizeMultiplier={1.1}
                    style={[styles.revMark, { color: isDone || isNext ? t.onDone : t.ink }]}
                  >
                    R
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </SheetModal>

      {/* Fast Class Cell Editor Sheet */}
      <SheetModal
        visible={editingRow !== null}
        title={
          editingRow
            ? `Class ${String(editingRow.class_number).padStart(2, '0')}`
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
                    borderColor: editingRow.status === 'DONE' ? t.donebg : t.line,
                    backgroundColor: editingRow.status === 'DONE' ? t.donebg : t.wash,
                  },
                ]}
              >
                {editingRow.status === 'DONE' ? (
                  <Check size={14} strokeWidth={2.2} color={t.onDone} />
                ) : null}
                <Text
                  style={[
                    styles.actionText,
                    { color: editingRow.status === 'DONE' ? t.onDone : t.text },
                  ]}
                >
                  {editingRow.status === 'DONE' ? 'Done' : 'Mark done'}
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
                    borderColor: editingRow.revised === 1 ? t.ink : t.line,
                    backgroundColor: t.wash,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: editingRow.revised === 1 ? t.ink : t.text },
                  ]}
                >
                  {editingRow.revised === 1 ? 'Revised' : 'Mark revised'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.field}>
              <Text style={[TYPE.meta, { color: t.muted }]}>Class title (optional)</Text>
              <TextInput
                value={draftTitle}
                onChangeText={setDraftTitle}
                placeholder="e.g. Successive % & Mixture"
                placeholderTextColor={t.muted}
                style={[styles.input, { borderColor: t.line, color: t.text, backgroundColor: t.wash }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[TYPE.meta, { color: t.muted }]}>Notes (optional)</Text>
              <TextInput
                value={draftNotes}
                onChangeText={setDraftNotes}
                placeholder="Key shortcuts or tricky sums"
                placeholderTextColor={t.muted}
                multiline
                style={[styles.input, styles.notesInput, { borderColor: t.line, color: t.text, backgroundColor: t.wash }]}
              />
            </View>

            <View style={[styles.pdfBox, { borderColor: t.line, backgroundColor: t.paper }]}>
              <Text style={[TYPE.meta, { color: t.muted }]}>
                {editingRow.pdf_uri
                  ? `Local PDF attached${editingRow.pdf_page ? ` · p.${editingRow.pdf_page}` : ''}`
                  : 'Link local PDF page (optional)'}
              </Text>
              <View style={styles.pdfRow}>
                <TextInput
                  placeholder="Page"
                  placeholderTextColor={t.muted}
                  keyboardType="number-pad"
                  value={draftPage}
                  onChangeText={setDraftPage}
                  style={[styles.pageInput, { borderColor: t.line, color: t.text, backgroundColor: t.wash }]}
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
                  style={[styles.stripBtn, { borderColor: t.line, backgroundColor: t.wash }]}
                >
                  <Text style={[styles.stripBtnText, { color: t.ink }]}>
                    {editingRow.pdf_uri ? 'Replace PDF' : 'Add PDF'}
                  </Text>
                </Pressable>
                {editingRow.pdf_uri ? (
                  <Pressable
                    onPress={() =>
                      openPersistedPdf(editingRow.pdf_uri!, Number(draftPage) || editingRow.pdf_page)
                    }
                    style={[styles.stripBtn, { borderColor: t.ink, backgroundColor: t.ink }]}
                  >
                    <Text style={[styles.stripBtnText, { color: t.onInk }]}>Open</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {subjectTopics.length > 0 ? (
              <View style={styles.field}>
                <Text style={[TYPE.meta, { color: t.muted }]}>
                  Link syllabus topic (shows title & subtopics on Today)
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
                            borderColor: active ? t.ink : t.line,
                            backgroundColor: active ? t.ink : t.wash,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: FONTS.medium,
                            fontSize: 12,
                            color: active ? t.onInk : t.text,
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
              style={[styles.saveBtn, { backgroundColor: t.ctaBg }]}
            >
              <Text style={{ fontFamily: FONTS.semibold, fontSize: 14.5, color: t.ctaFg }}>
                Save class
              </Text>
            </Pressable>
          </View>
        ) : null}
      </SheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  strip: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    padding: 14,
    gap: 10,
  },
  stripTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stripTitle: {
    fontFamily: FONTS.semibold,
    fontSize: 15.5,
    marginTop: 1,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  stripBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    height: 32,
    justifyContent: 'center',
  },
  stripBtnText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 11, height: 11, borderRadius: 3, borderWidth: 1 },
  matrixGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: {
    minWidth: 46,
    height: 42,
    paddingHorizontal: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cellText: { fontFamily: FONTS.monoMedium, fontSize: 13 },
  revMark: { position: 'absolute', top: 2, right: 3, fontFamily: FONTS.monoMedium, fontSize: 9 },
  sheetBody: { gap: 12 },
  toggleRow: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    height: 42,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontFamily: FONTS.medium, fontSize: 13.5 },
  field: { gap: 6 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 14,
  },
  notesInput: { minHeight: 70, textAlignVertical: 'top' },
  pdfBox: { borderWidth: 1, borderRadius: RADIUS.md, padding: 12, gap: 8 },
  pdfRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pageInput: {
    width: 68,
    height: 32,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    fontFamily: FONTS.mono,
    fontSize: 13,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  topicChip: { borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: 10, paddingVertical: 6 },
  saveBtn: { height: 44, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
