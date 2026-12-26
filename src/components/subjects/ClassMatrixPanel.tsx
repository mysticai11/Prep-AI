import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Grid3X3, SlidersHorizontal } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet, Tally, type TallyCellState } from '../primitives';
import { LocalInkSlash } from '../LocalInkSlash';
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
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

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
  const [cellFlash, setCellFlash] = useState<{ id: string; key: number } | null>(null);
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
  const nextCls = useMemo(
    () => getNextPendingClass(sorted, config.workspace_id, config.subject_id),
    [sorted, config.workspace_id, config.subject_id],
  );
  const editingRow = editingId ? sorted.find((c) => c.id === editingId) ?? null : null;

  const tallyCells: TallyCellState[] = useMemo(
    () =>
      sorted.map((cls) => {
        if (cls.status === 'DONE') return 'done';
        if (nextCls?.class_number === cls.class_number) return 'now';
        return 'todo';
      }),
    [sorted, nextCls?.class_number],
  );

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
      {/* Flat Swiss Tally Panel (Shows exact 90-cell progress at a glance) */}
      <View style={[styles.panel, { backgroundColor: t.plane, borderColor: t.hairline }]}>
        <View style={styles.topRow}>
          <View style={styles.flex1}>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>
              CLASS TRACKER · {config.classes_per_day}/DAY
            </Text>
            <Text style={[TYPE.title, { color: t.fg, marginTop: 2 }]}>
              {config.course_name || config.subject_id}
            </Text>
          </View>
          <View style={styles.countCol}>
            <Text style={[TYPE.numeral, { color: t.actionText }]}>{doneCount}</Text>
            <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10, lineHeight: 12 }]}>
              OF {sorted.length}
            </Text>
          </View>
        </View>

        {/* 90-Cell Drawn Coverage Tally */}
        <View style={styles.tallyWrap}>
          <Tally cells={tallyCells} cellSize={9} gap={3} />
        </View>

        <View style={styles.bottomRow}>
          <Text style={[TYPE.meta, { color: t.inkMuted, flex: 1 }]}>
            {nextCls
              ? `Next: C${String(nextCls.class_number).padStart(2, '0')}${nextLinkedLabel ? ` — ${nextLinkedLabel}` : ''}`
              : 'All classes complete'}
          </Text>
          <OutlineButton
            label="Matrix"
            height={40}
            icon={<Grid3X3 size={14} strokeWidth={2} color={t.fg} />}
            onPress={() => setShowMatrix(true)}
          />
          <Pressable
            onPress={onOpenCustomize}
            hitSlop={6}
            accessibilityLabel="Course settings"
            style={[styles.iconBtn, { borderColor: t.controlOutline }]}
          >
            <SlidersHorizontal size={16} strokeWidth={2} color={t.fg} />
          </Pressable>
        </View>
      </View>

      {/* Class Matrix Sheet */}
      <Sheet
        visible={showMatrix}
        title={config.course_name || config.subject_id}
        subtitle={`${doneCount} of ${sorted.length} completed · tap any cell to log`}
        onClose={() => setShowMatrix(false)}
      >
        <ScrollView contentContainerStyle={styles.sheetBody}>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: t.actionFill }]} />
              <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>DONE</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: t.nowFill }]} />
              <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>NEXT</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: t.plane, borderWidth: 1, borderColor: t.hairline }]} />
              <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>UPCOMING</Text>
            </View>
          </View>

          <View style={styles.matrixGrid}>
            {sorted.map((cls) => {
              const isDone = cls.status === 'DONE';
              const isNext = !isDone && nextCls?.class_number === cls.class_number;
              const bg = isDone ? t.actionFill : isNext ? t.nowFill : t.bg;
              const borderColor = isDone ? t.actionFill : isNext ? t.nowFill : t.hairline;
              const fg = isDone || isNext ? t.onFill : t.fg;
              const numText = String(cls.class_number).padStart(2, '0');
              return (
                <Pressable
                  key={cls.id}
                  onPress={() => openCell(cls)}
                  accessibilityRole="button"
                  accessibilityLabel={`Class ${cls.class_number}${isDone ? ', completed' : isNext ? ', next' : ''}`}
                  style={[styles.cell, { backgroundColor: bg, borderColor, overflow: 'hidden' }]}
                >
                  {cellFlash?.id === cls.id ? (
                    <LocalInkSlash
                      triggerKey={cellFlash.key}
                      surface={isDone || isNext ? 'cobalt' : t.isDark ? 'dark' : 'light'}
                    />
                  ) : null}
                  <Text
                    style={[
                      TYPE.numeral,
                      { fontSize: 18, lineHeight: 20, color: fg },
                    ]}
                    allowFontScaling={false}
                  >
                    {numText}
                  </Text>
                  {cls.revised === 1 ? (
                    <Text
                      style={[
                        styles.revMark,
                        { color: isDone || isNext ? t.onFill : t.actionText },
                      ]}
                      allowFontScaling={false}
                    >
                      R
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </Sheet>

      {/* Fast Class Cell Editor Sheet */}
      <Sheet
        visible={editingRow !== null}
        title={editingRow ? `CLASS ${String(editingRow.class_number).padStart(2, '0')}` : 'CLASS'}
        onClose={saveMetaAndClose}
      >
        {editingRow ? (
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <View style={styles.toggleRow}>
              <PrimaryButton
                label={editingRow.status === 'DONE' ? 'Done' : 'Mark done'}
                variant={editingRow.status === 'DONE' ? 'action' : 'now'}
                icon={
                  editingRow.status === 'DONE' ? (
                    <Check size={16} strokeWidth={2.4} color={t.onFill} />
                  ) : undefined
                }
                onPress={() => {
                  const nextStatus = editingRow.status === 'DONE' ? 'PENDING' : 'DONE';
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                  if (nextStatus === 'DONE') {
                    setCellFlash({ id: editingRow.id, key: Date.now() });
                  }
                  updateCourseClass({ classId: editingRow.id, status: nextStatus });
                }}
                style={styles.flex1}
              />
              <OutlineButton
                label={editingRow.revised === 1 ? 'Revised' : 'Mark revised'}
                variant={editingRow.revised === 1 ? 'action' : 'default'}
                height={GRID.ctaHeight}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  updateCourseClass({
                    classId: editingRow.id,
                    revised: editingRow.revised === 1 ? 0 : 1,
                  });
                }}
                style={styles.flex1}
              />
            </View>

            <View style={styles.field}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>CLASS TITLE</Text>
              <TextInput
                value={draftTitle}
                onChangeText={setDraftTitle}
                placeholder="e.g. Successive % & Mixture"
                placeholderTextColor={t.inkMuted}
                style={[
                  styles.input,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>NOTES</Text>
              <TextInput
                value={draftNotes}
                onChangeText={setDraftNotes}
                placeholder="Key shortcuts or tricky sums"
                placeholderTextColor={t.inkMuted}
                multiline
                style={[
                  styles.input,
                  styles.notesInput,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />
            </View>

            <View style={[styles.pdfBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                {editingRow.pdf_uri
                  ? `PDF ATTACHED${editingRow.pdf_page ? ` · P.${editingRow.pdf_page}` : ''}`
                  : 'LINK LOCAL PDF (OPTIONAL)'}
              </Text>
              <View style={styles.pdfRow}>
                <TextInput
                  placeholder="Page"
                  placeholderTextColor={t.inkMuted}
                  keyboardType="number-pad"
                  value={draftPage}
                  onChangeText={setDraftPage}
                  style={[
                    styles.pageInput,
                    { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg },
                  ]}
                />
                <OutlineButton
                  label={editingRow.pdf_uri ? 'Replace PDF' : 'Add PDF'}
                  height={40}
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
                />
                {editingRow.pdf_uri ? (
                  <OutlineButton
                    label="Open"
                    variant="action"
                    height={40}
                    onPress={() =>
                      openPersistedPdf(
                        editingRow.pdf_uri!,
                        Number(draftPage) || editingRow.pdf_page,
                      )
                    }
                  />
                ) : null}
              </View>
            </View>

            {subjectTopics.length > 0 ? (
              <View style={styles.field}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>
                  LINK SYLLABUS TOPIC
                </Text>
                <View style={styles.chipWrap}>
                  {subjectTopics.map((tp) => {
                    const active = draftTopicIds.includes(tp.id);
                    return (
                      <Pressable
                        key={tp.id}
                        onPress={() =>
                          setDraftTopicIds((prev) =>
                            prev.includes(tp.id)
                              ? prev.filter((x) => x !== tp.id)
                              : [...prev, tp.id],
                          )
                        }
                        style={[
                          styles.topicChip,
                          {
                            borderColor: active ? t.actionFill : t.controlOutline,
                            backgroundColor: active ? t.actionFill : t.bg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPE.meta,
                            { color: active ? t.onFill : t.fg },
                          ]}
                        >
                          {topicTitleById[tp.id] ?? tp.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <PrimaryButton label="Save class" onPress={saveMetaAndClose} />
          </ScrollView>
        ) : null}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  panel: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.none,
    padding: 14,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  countCol: {
    alignItems: 'flex-end',
  },
  tallyWrap: {
    paddingVertical: 2,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    padding: GRID.outerMargin,
    gap: 14,
    paddingBottom: 32,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  swatch: {
    width: 11,
    height: 11,
  },
  matrixGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  cell: {
    minWidth: 46,
    height: 44,
    paddingHorizontal: 5,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  revMark: {
    position: 'absolute',
    top: 2,
    right: 3,
    fontFamily: FONTS.bold,
    fontSize: 9,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  field: {
    gap: 6,
  },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  pdfBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
    gap: 8,
  },
  pdfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  pageInput: {
    width: 68,
    height: 40,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 8,
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  topicChip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
