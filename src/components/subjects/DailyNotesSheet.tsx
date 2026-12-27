import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import { formatFriendlyDate } from '../primitives/SimpleCalendarPicker';
import {
  parseDailyNoteIntoProposals,
} from '../../core/dailyNotesEngine';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

export function DailyNotesSheet({
  visible,
  initialDayIndex,
  subjects,
  onClose,
}: {
  visible: boolean;
  initialDayIndex: number;
  subjects: string[];
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const dailyNotes = useExamStore((s) => s.dailyNotes);
  const saveAndApplyDailyNote = useExamStore((s) => s.saveAndApplyDailyNote);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const todayIso = getLogicalStudyDate(Date.now()) as StudyDate;
  const wsStart = (
    ws?.start_date && /^\d{4}-\d{2}-\d{2}$/.test(ws.start_date)
      ? ws.start_date
      : todayIso
  ) as StudyDate;

  const [viewingDay, setViewingDay] = useState(initialDayIndex);
  const [body, setBody] = useState('');
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});

  const existingNote = useMemo(
    () =>
      dailyNotes.find(
        (n) => n.workspace_id === activeWorkspaceId && n.day_index === viewingDay,
      ) ?? null,
    [dailyNotes, activeWorkspaceId, viewingDay],
  );

  useEffect(() => {
    if (!visible) return;
    setViewingDay(initialDayIndex);
  }, [visible, initialDayIndex]);

  useEffect(() => {
    if (!visible) return;
    setBody(existingNote?.body ?? '');
    setCheckedMap({});
  }, [visible, viewingDay, existingNote?.id]);

  const linkedTopics = useMemo(() => {
    const ids = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics.filter((ct) => ids.has(ct.id));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const dayBlocks = useMemo(
    () =>
      studyBlocks.filter(
        (b) => b.workspace_id === activeWorkspaceId && b.day_index === viewingDay,
      ),
    [studyBlocks, activeWorkspaceId, viewingDay],
  );

  const analysis = useMemo(
    () =>
      parseDailyNoteIntoProposals({
        text: body,
        topics: linkedTopics,
        todayBlocks: dayBlocks,
        subjects,
        dayIndex: viewingDay,
      }),
    [body, linkedTopics, dayBlocks, subjects, viewingDay],
  );

  const isActionChecked = (id: string, defaultVal: boolean): boolean =>
    checkedMap[id] !== undefined ? checkedMap[id] : defaultVal;

  const selectedActions = useMemo(
    () => analysis.proposals.filter((p) => isActionChecked(p.id, p.defaultChecked)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis.proposals, checkedMap],
  );

  const dateIso = addDays(wsStart, Math.max(0, viewingDay - 1));

  const toggleAction = (id: string, current: boolean) => {
    Haptics.selectionAsync().catch(() => undefined);
    setCheckedMap((prev) => ({ ...prev, [id]: !current }));
  };

  const handleSaveOnly = () => {
    if (!body.trim()) {
      onClose();
      return;
    }
    Haptics.selectionAsync().catch(() => undefined);
    saveAndApplyDailyNote({
      dayIndex: viewingDay,
      dateIso,
      body,
      actions: [],
    });
    onClose();
  };

  const handleApply = () => {
    if (!body.trim()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    saveAndApplyDailyNote({
      dayIndex: viewingDay,
      dateIso,
      body,
      actions: selectedActions,
    });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title="Daily notes"
      subtitle={`Day ${viewingDay} · ${formatFriendlyDate(dateIso)}`}
      onClose={onClose}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Day switcher for browsing saved notes history */}
        <View style={[styles.dayBar, { borderBottomColor: t.hairline }]}>
          <Pressable
            onPress={() => setViewingDay((d) => Math.max(1, d - 1))}
            accessibilityRole="button"
            accessibilityLabel="Previous day note"
            style={[styles.dayBtn, { borderColor: t.controlOutline }]}
          >
            <ChevronLeft size={18} strokeWidth={2} color={t.fg} />
          </Pressable>
          <View style={styles.dayCenter}>
            <Text style={[TYPE.body, { color: t.fg }]}>
              Day {viewingDay} · {formatFriendlyDate(dateIso)}
            </Text>
            {existingNote?.applied_summary ? (
              <Text style={[TYPE.meta, { color: t.actionText, fontSize: 12 }]}>
                Saved · {existingNote.applied_summary}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={() => setViewingDay((d) => d + 1)}
            accessibilityRole="button"
            accessibilityLabel="Next day note"
            style={[styles.dayBtn, { borderColor: t.controlOutline }]}
          >
            <ChevronRight size={18} strokeWidth={2} color={t.fg} />
          </Pressable>
        </View>

        <TextInput
          value={body}
          onChangeText={setBody}
          multiline
          textAlignVertical="top"
          placeholder="Example: Did 45m syllogism, watched mh14 1h, struggled with mail merge, read banking act 2026 20m"
          placeholderTextColor={t.inkMuted}
          accessibilityLabel="What did you study today"
          style={[
            styles.textArea,
            {
              color: t.fg,
              backgroundColor: t.plane,
              borderColor: t.controlOutline,
            },
          ]}
        />

        {/* Contradictions */}
        {analysis.contradictions.length > 0 ? (
          <View
            style={[
              styles.alertBox,
              { backgroundColor: t.plane, borderLeftColor: t.nowFill },
            ]}
          >
            <View style={styles.alertHead}>
              <AlertTriangle size={15} strokeWidth={2} color={t.nowText} />
              <Text style={[styles.sectionLabel, { color: t.nowText }]}>
                Check before saving ({analysis.contradictions.length})
              </Text>
            </View>
            {analysis.contradictions.map((c) => (
              <Text key={c.id} style={[TYPE.meta, { color: t.fg }]}>
                {c.message}
              </Text>
            ))}
          </View>
        ) : null}

        {/* Parsed Actions Preview */}
        {analysis.proposals.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>
              Updates to apply
              {analysis.detectedMinutesTotal > 0
                ? ` · ${analysis.detectedMinutesTotal} min noted`
                : ''}
            </Text>
            <View style={[styles.list, { borderTopColor: t.hairline }]}>
              {analysis.proposals.map((p) => {
                const checked = isActionChecked(p.id, p.defaultChecked);
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => toggleAction(p.id, checked)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    style={[
                      styles.actionRow,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor: checked ? t.plane : t.bg,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: checked ? t.actionFill : t.controlOutline,
                          backgroundColor: checked ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      {checked ? (
                        <Check size={12} strokeWidth={3} color={t.onFill} />
                      ) : null}
                    </View>
                    <View style={styles.flex1}>
                      <Text style={[TYPE.body, { color: t.fg, fontSize: 15 }]}>
                        {p.label}
                      </Text>
                      <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 12 }]}>
                        {p.detail}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : body.trim().length >= 4 ? (
          <Text style={[TYPE.meta, { color: t.inkMuted }]}>
            No plan changes detected yet — you can still save this note.
          </Text>
        ) : null}

        {/* Calm suggestions */}
        {analysis.recommendations.length > 0 ? (
          <View style={[styles.recBox, { borderColor: t.hairline, backgroundColor: t.bg }]}>
            <Text style={[styles.sectionLabel, { color: t.actionText }]}>
              Suggestions
            </Text>
            {analysis.recommendations.map((r) => (
              <Text key={r.id} style={[TYPE.meta, { color: t.fg }]}>
                • {r.message}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.footer}>
          <OutlineButton
            label="Save note"
            height={GRID.ctaHeight}
            onPress={handleSaveOnly}
            style={{ minWidth: 112 }}
          />
          <PrimaryButton
            label={
              selectedActions.length > 0
                ? `Apply ${selectedActions.length} selected`
                : 'Save & close'
            }
            disabled={!body.trim()}
            onPress={selectedActions.length > 0 ? handleApply : handleSaveOnly}
            style={styles.flex1}
          />
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 14,
  },
  flex1: { flex: 1 },
  dayBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
  dayBtn: {
    minWidth: 44,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCenter: {
    flex: 1,
    alignItems: 'center',
  },
  textArea: {
    minHeight: 116,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 22,
  },
  alertBox: {
    borderLeftWidth: 3,
    padding: 12,
    gap: 4,
  },
  alertHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  section: { gap: 6 },
  sectionLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    lineHeight: 16,
  },
  list: { borderTopWidth: GRID.ruleHair },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 48,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  recBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
    gap: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
});
