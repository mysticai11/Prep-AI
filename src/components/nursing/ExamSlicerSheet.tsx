import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import {
  formatFriendlyDate,
  SimpleCalendarPicker,
} from '../primitives/SimpleCalendarPicker';
import {
  MILESTONE_KIND_LABELS,
  type ExamMilestoneKind,
} from '../../core/nursing/examSlicer';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import type { NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const KIND_OPTIONS: ExamMilestoneKind[] = [
  'CLASS_TEST',
  'SESSIONAL_1',
  'SESSIONAL_2',
  'PRE_SEM',
  'END_SEM',
];

export function ExamSlicerSheet({
  visible,
  semester,
  onClose,
}: {
  visible: boolean;
  semester: NursingSemesterNumber;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const createExamMilestone = useExamStore((s) => s.createExamMilestone);
  const spreadMilestoneToPlan = useExamStore((s) => s.spreadMilestoneToPlan);

  const todayIso = getLogicalStudyDate(Date.now());
  const defaultDate = addDays(todayIso, 7);

  const [kind, setKind] = useState<ExamMilestoneKind>('SESSIONAL_1');
  const [title, setTitle] = useState('');
  const [examDate, setExamDate] = useState<string>(defaultDate);
  const [dateError, setDateError] = useState<string | null>(null);
  const [dailyMins, setDailyMins] = useState('120');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const semesterUnits = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const prefix = `inc_s${semester}_`;
    return canonicalTopics
      .filter((ct) => linked.has(ct.id) && ct.id.startsWith(prefix))
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId, semester]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSave = (spreadNow: boolean) => {
    const cleanDate = examDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || cleanDate < todayIso) {
      setDateError('Choose today or a future date.');
      return;
    }
    setDateError(null);
    if (selectedIds.length === 0) {
      showKuonAlert('Select units', 'Tick at least one unit included in this test.');
      return;
    }
    const label = title.trim() || MILESTONE_KIND_LABELS[kind];
    const row = createExamMilestone({
      title: label,
      kind,
      examDate: cleanDate,
      unitTopicIds: selectedIds,
      dailyMins: Math.max(30, Number(dailyMins) || 120),
      semester,
    });
    if (spreadNow) {
      spreadMilestoneToPlan(row.id);
    }
    setTitle('');
    setSelectedIds([]);
    setDateError(null);
    onClose();
  };

  const isDirty = title.trim().length > 0 || selectedIds.length > 0;

  return (
    <Sheet visible={visible} title="New Test / Pre-Sem Slicer" dirty={isDirty} contentPadding onClose={onClose}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 6 }]}>EXAM TYPE</Text>
        <View style={styles.chipWrap}>
          {KIND_OPTIONS.map((k) => {
            const active = kind === k;
            return (
              <Pressable
                key={k}
                onPress={() => setKind(k)}
                style={[
                  styles.chip,
                  {
                    borderColor: active ? t.actionFill : t.controlOutline,
                    backgroundColor: active ? t.actionFill : t.bg,
                  },
                ]}
              >
                <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                  {MILESTONE_KIND_LABELS[k]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 14, marginBottom: 6 }]}>
          TITLE (OPTIONAL)
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={`e.g. ${MILESTONE_KIND_LABELS[kind]} — AHN-I`}
          placeholderTextColor={t.inkMuted}
          accessibilityLabel="Test title"
          returnKeyType="next"
          style={[
            styles.input,
            { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.plane },
          ]}
        />

        <View style={{ marginTop: 14, gap: 6 }}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            EXAM DATE · {formatFriendlyDate(examDate)}
          </Text>
          <SimpleCalendarPicker
            selectedDate={examDate}
            minDate={todayIso}
            onSelectDate={(iso) => {
              setExamDate(iso);
              setDateError(null);
            }}
          />
          {dateError ? (
            <Text style={[TYPE.meta, { color: t.nowText }]}>{dateError}</Text>
          ) : null}
        </View>

        <View style={{ marginTop: 14, width: 140 }}>
          <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 6 }]}>
            MINS / DAY
          </Text>
          <TextInput
            value={dailyMins}
            onChangeText={setDailyMins}
            keyboardType="numeric"
            returnKeyType="done"
            accessibilityLabel="Minutes per day"
            style={[
              styles.input,
              { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.plane },
            ]}
          />
        </View>

        <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 14, marginBottom: 6 }]}>
          SELECT UNITS ({selectedIds.length}/{semesterUnits.length})
        </Text>
        {semesterUnits.map((u) => {
          const checked = selectedIds.includes(u.id);
          return (
            <Pressable
              key={u.id}
              onPress={() => toggleId(u.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              style={[styles.unitRow, { borderBottomColor: t.hairline }]}
            >
              <View
                style={[
                  styles.checkSq,
                  {
                    borderColor: checked ? t.actionFill : t.controlOutline,
                    backgroundColor: checked ? t.actionFill : 'transparent',
                  },
                ]}
              >
                {checked ? <Check size={12} strokeWidth={2.8} color={t.onFill} /> : null}
              </View>
              <View style={styles.flex1}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>{u.subject}</Text>
                <Text style={[TYPE.body, { color: t.fg }]}>{u.title}</Text>
              </View>
            </Pressable>
          );
        })}

        <View style={styles.actions}>
          <PrimaryButton label="Save & Spread to Plan" onPress={() => handleSave(true)} />
          <OutlineButton label="Save Without Scheduling" onPress={() => handleSave(false)} />
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 500 },
  flex1: { flex: 1 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 46,
    fontFamily: FONTS.semibold,
    fontSize: 15,
  },
  twoCol: { flexDirection: 'row', gap: 10, marginTop: 14 },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: GRID.ruleHair,
  },
  checkSq: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  actions: { gap: 10, marginTop: 18, marginBottom: 12 },
});
