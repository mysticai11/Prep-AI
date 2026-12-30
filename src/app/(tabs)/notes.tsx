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
import { useRouter } from 'expo-router';
import { Check, Mail, Plus, Search, Trash2, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { TactilePressable } from '../../components/primitives/TactilePressable';
import { PersonalNoteSlipSheet } from '../../components/personal/PersonalNoteSlipSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import {
  buildDailyLoggedHistory,
  computeWeeklyProgressSummary,
} from '../../core/weekly/progressLedger';
import { addDays } from '../../core/time/studyDate';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import {
  buildNursingAtomicTopicId,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { getNursingSubjectTags } from '../../seeds/nursing/nursingIdBridge';
import { TRI_EXAM_TOPICS, type TriExamSubject } from '../../seeds/triExam/triExamSeed';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const HIS_TAGS = ['General', 'Computers', 'English', 'GA & J&K UT', 'Maths', 'Reasoning'] as const;
const HIS_SUBJECT_ORDER: readonly TriExamSubject[] = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Reasoning',
  'Quant & Maths',
];
const WEEK_DOT_DAYS = [
  { offset: 0, label: 'M' },
  { offset: 1, label: 'T' },
  { offset: 2, label: 'W' },
  { offset: 3, label: 'T' },
  { offset: 4, label: 'F' },
  { offset: 5, label: 'S' },
  { offset: 6, label: 'S' },
] as const;

function extractTag(appliedSummary: string | null | undefined): string | null {
  if (!appliedSummary) return null;
  if (appliedSummary.startsWith('tag:')) {
    const val = appliedSummary.slice(4).trim();
    return val || null;
  }
  return null;
}

function formatDateCell(iso: string): { day: string; mon: string } {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return {
    day: String(d),
    mon: dt.toLocaleDateString('en-US', { month: 'short' }),
  };
}

function formatHistoryDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function formatDuration(mins: number): string {
  if (mins <= 0) return '0 min';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export default function LogScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const dailyNotes = useExamStore((s) => s.dailyNotes);
  const saveSimpleDailyNote = useExamStore((s) => s.saveSimpleDailyNote);
  const deleteSimpleDailyNote = useExamStore((s) => s.deleteSimpleDailyNote);

  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const mathsHero = useWeeklyStore((s) => s.mathsHero);
  const reasoning = useWeeklyStore((s) => s.reasoning);

  const { todayIso } = useLiveCalendarDate();
  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );
  const profile = useMemo(
    () =>
      activeWs
        ? parseWorkspaceProfile(activeWs.profile_json, activeWs.typing_benchmark_wpm)
        : null,
    [activeWs],
  );
  const isHer = Boolean(
    profile && (profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile)),
  );
  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;
  const nursingSemester = (profile?.nursingSemester ?? 3) as NursingSemesterNumber;
  const subjectTags = useMemo(
    () => (isHer ? getNursingSubjectTags(nursingSemester) : HIS_TAGS),
    [isHer, nursingSemester],
  );

  const [tab, setTab] = useState<'PROGRESS' | 'NOTES'>('PROGRESS');
  const [query, setQuery] = useState('');
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingDateIso, setEditingDateIso] = useState<string>(todayIso);
  const [initialBody, setInitialBody] = useState('');
  const [initialTag, setInitialTag] = useState<string>('General');
  const [noteBody, setNoteBody] = useState('');
  const [noteTag, setNoteTag] = useState<string>('General');

  // Map studyBlocks to progressLedger shape (DbStudyBlockRow uses `mins`, ledger expects `duration_mins`).
  const ledgerBlocks = useMemo(
    () =>
      studyBlocks.map((b) => ({
        id: b.id,
        workspace_id: b.workspace_id,
        title: b.title,
        subject: b.subject,
        duration_mins: b.mins,
        status: b.status,
        completed_at: b.completed_at,
      })),
    [studyBlocks],
  );

  const weeklySummary = useMemo(
    () =>
      computeWeeklyProgressSummary({
        todayIso,
        cardsByDate,
        mathsHero,
        reasoning,
        studyBlocks: ledgerBlocks,
        workspaceId: activeWorkspaceId,
      }),
    [todayIso, cardsByDate, mathsHero, reasoning, ledgerBlocks, activeWorkspaceId],
  );

  const historyGroups = useMemo(
    () =>
      buildDailyLoggedHistory({
        cardsByDate,
        mathsHero,
        reasoning,
        studyBlocks: ledgerBlocks,
        workspaceId: activeWorkspaceId,
        limitDays: 30,
      }),
    [cardsByDate, mathsHero, reasoning, ledgerBlocks, activeWorkspaceId],
  );

  const weekDots = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    const mondayIso = addDays(todayIso as `${number}-${number}-${number}`, -((dt.getDay() + 6) % 7));
    const activeSet = new Set(weeklySummary.weekActiveDates);
    return WEEK_DOT_DAYS.map((wd) => {
      const iso = addDays(mondayIso, wd.offset);
      return {
        key: iso,
        label: wd.label,
        done: activeSet.has(iso),
        isToday: iso === todayIso,
      };
    });
  }, [todayIso, weeklySummary.weekActiveDates]);

  const subjectBars = useMemo(() => {
    const doneIds = new Set(
      canonicalTopics.filter((ct) => ct.mastery_status === 'SOLID').map((ct) => ct.id),
    );
    if (isHer) {
      const semSeed = getNursingSemesterSeed(nursingSemester);
      return semSeed.courses.map((course) => {
        let total = 0;
        let done = 0;
        for (const u of course.units) {
          const rts = u.topics.length > 0 ? u.topics : [u.title];
          total += rts.length;
          done += rts.filter((_, idx) =>
            doneIds.has(
              buildNursingAtomicTopicId(
                nursingSemester,
                course.courseCode,
                u.unitNumber,
                idx + 1,
              ),
            ),
          ).length;
        }
        return { key: course.courseCode, label: course.shortLabel, done, total };
      });
    }
    return HIS_SUBJECT_ORDER.map((sub) => {
      const items = TRI_EXAM_TOPICS.filter((tp) => tp.subject === sub);
      return {
        key: sub,
        label: sub,
        done: items.filter((tp) => doneIds.has(tp.id)).length,
        total: items.length,
      };
    });
  }, [isHer, nursingSemester, canonicalTopics]);

  const wsNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dailyNotes
      .filter((n) => n.workspace_id === activeWorkspaceId)
      .filter((n) => {
        if (!q) return true;
        const tag = extractTag(n.applied_summary)?.toLowerCase() ?? '';
        return (
          n.body.toLowerCase().includes(q) ||
          n.date_iso.includes(q) ||
          tag.includes(q)
        );
      })
      .slice()
      .sort((a, b) =>
        b.date_iso === a.date_iso
          ? b.updated_at - a.updated_at
          : b.date_iso.localeCompare(a.date_iso),
      );
  }, [dailyNotes, activeWorkspaceId, query]);

  const openNewNote = () => {
    triggerHaptic('selection');
    setEditingNoteId(null);
    setEditingDateIso(todayIso);
    setInitialBody('');
    setInitialTag('General');
    setNoteBody('');
    setNoteTag('General');
    setEditorVisible(true);
  };

  const openEditNote = (
    id: string,
    dateIso: string,
    body: string,
    appliedSummary?: string | null,
  ) => {
    triggerHaptic('selection');
    const existingTag = extractTag(appliedSummary) ?? 'General';
    setEditingNoteId(id);
    setEditingDateIso(dateIso);
    setInitialBody(body);
    setInitialTag(existingTag);
    setNoteBody(body);
    setNoteTag(existingTag);
    setEditorVisible(true);
  };

  const handleCloseEditor = () => {
    const dirty = noteBody.trim() !== initialBody.trim() || noteTag !== initialTag;
    if (!dirty) {
      setEditorVisible(false);
      return;
    }
    showKuonAlert(
      'Discard unsaved note?',
      'Your latest changes have not been saved yet.',
      [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            setEditorVisible(false);
            setEditingNoteId(null);
            setNoteBody('');
          },
        },
      ],
    );
  };

  const handleSave = () => {
    const clean = noteBody.trim();
    if (!clean) return;
    triggerHaptic('success');
    saveSimpleDailyNote({
      id: editingNoteId ?? undefined,
      dateIso: editingNoteId ? editingDateIso : todayIso,
      body: clean,
      tag: noteTag,
    });
    setEditorVisible(false);
    setEditingNoteId(null);
    setNoteBody('');
  };

  const handleDelete = (id: string) => {
    showKuonAlert('Delete note?', 'This note will be removed from your journal.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteSimpleDailyNote(id);
          if (editingNoteId === id) {
            setEditorVisible(false);
            setEditingNoteId(null);
            setNoteBody('');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.pageTitle, { color: t.fg }]}>Log</Text>
        {tab === 'NOTES' ? (
          <TactilePressable
            onPress={openNewNote}
            accessibilityLabel="New note"
            style={[styles.newBtn, { backgroundColor: accentFill }]}
          >
            <Plus size={15} color={t.onFill} strokeWidth={2.4} />
            <Text style={[styles.newBtnText, { color: t.onFill }]}>New note</Text>
          </TactilePressable>
        ) : null}
      </View>

      {/* Progress | Notes Segmented Switcher */}
      <View style={styles.switcherWrap}>
        <View
          style={[
            styles.modeToggle,
            { backgroundColor: t.plane, borderColor: t.hairline },
          ]}
        >
          {(['PROGRESS', 'NOTES'] as const).map((mode) => {
            const active = tab === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => {
                  triggerHaptic('selection');
                  setTab(mode);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.modePill, active && { backgroundColor: accentFill }]}
              >
                <Text
                  style={[
                    styles.modePillText,
                    { color: active ? t.onFill : t.fg },
                  ]}
                >
                  {mode === 'PROGRESS' ? 'Progress' : 'Notes'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'PROGRESS' ? (
          <>
            {/* This week real summary card */}
            <View
              style={[
                styles.card,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              <Text style={[styles.cardHeading, { color: t.fg }]}>This week</Text>
              <View style={styles.statRow}>
                <View style={styles.statCol}>
                  <Text style={[styles.statVal, { color: t.fg }]}>
                    {formatDuration(weeklySummary.totalMinsThisWeek)}
                  </Text>
                  <Text style={[styles.statLabel, { color: t.inkMuted }]}>
                    Study time
                  </Text>
                </View>
                <View style={styles.statCol}>
                  <Text style={[styles.statVal, { color: t.fg }]}>
                    {weeklySummary.activeDaysThisWeek}/7
                  </Text>
                  <Text style={[styles.statLabel, { color: t.inkMuted }]}>
                    Active days
                  </Text>
                </View>
                <View style={styles.statCol}>
                  <Text style={[styles.statVal, { color: t.fg }]}>
                    {weeklySummary.completedSessionsThisWeek}
                  </Text>
                  <Text style={[styles.statLabel, { color: t.inkMuted }]}>
                    Sessions
                  </Text>
                </View>
              </View>
              <View style={styles.dotsRow}>
                {weekDots.map((dot) => (
                  <View key={dot.key} style={styles.dotCol}>
                    <Text
                      style={[
                        styles.dotLabel,
                        { color: dot.isToday ? accentText : t.inkMuted },
                      ]}
                    >
                      {dot.label}
                    </Text>
                    <View
                      style={[
                        styles.dotCircle,
                        {
                          backgroundColor: dot.done
                            ? accentFill
                            : dot.isToday
                              ? t.accentSoft
                              : 'transparent',
                          borderColor: dot.done
                            ? accentFill
                            : dot.isToday
                              ? accentFill
                              : t.hairline,
                        },
                      ]}
                    >
                      {dot.done ? (
                        <Check size={11} color={t.onFill} strokeWidth={3} />
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* By subject progress bars */}
            <View
              style={[
                styles.card,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              <Text style={[styles.cardHeading, { color: t.fg }]}>By subject</Text>
              <View style={styles.barsWrap}>
                {subjectBars.map((sb) => {
                  const pct = sb.total > 0 ? Math.min(1, sb.done / sb.total) : 0;
                  return (
                    <Pressable
                      key={sb.key}
                      onPress={() => {
                        triggerHaptic('selection');
                        router.push('/subjects');
                      }}
                      accessibilityRole="button"
                      style={styles.barRow}
                    >
                      <View style={styles.barTop}>
                        <Text style={[styles.barLabel, { color: t.fg }]}>
                          {sb.label}
                        </Text>
                        <Text style={[styles.barFrac, { color: t.inkMuted }]}>
                          {sb.done}/{sb.total}
                        </Text>
                      </View>
                      <View style={[styles.barTrack, { backgroundColor: t.hairline }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              backgroundColor: accentFill,
                              width: `${Math.round(pct * 100)}%`,
                            },
                          ]}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Real day-by-day study history */}
            <Text style={[styles.sectionTitle, { color: t.inkMuted }]}>
              Study history
            </Text>
            {historyGroups.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: t.fg }]}>
                  No study sessions logged yet
                </Text>
                <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                  Completed classes and tasks from Today and Plan will show up here.
                </Text>
              </View>
            ) : (
              historyGroups.map((grp) => (
                <View
                  key={grp.dateIso}
                  style={[
                    styles.listCard,
                    { backgroundColor: t.plane, borderColor: t.hairline },
                  ]}
                >
                  <View
                    style={[
                      styles.histHead,
                      { borderBottomColor: t.hairline },
                    ]}
                  >
                    <Text style={[styles.histDate, { color: t.fg }]}>
                      {formatHistoryDate(grp.dateIso)}
                    </Text>
                    <Text style={[styles.histDur, { color: accentText }]}>
                      {formatDuration(grp.totalMins)}
                    </Text>
                  </View>
                  {grp.items.map((it, idx) => (
                    <View
                      key={it.id}
                      style={[
                        styles.histRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                      ]}
                    >
                      <View style={styles.flex}>
                        <Text style={[styles.histTitle, { color: t.fg }]}>
                          {it.title}
                        </Text>
                        <Text style={[styles.histMeta, { color: t.inkMuted }]}>
                          {it.subject}
                          {it.partial ? ' · Part done' : ''}
                        </Text>
                      </View>
                      <Text style={[styles.histItemMins, { color: t.inkMuted }]}>
                        {it.mins}m
                      </Text>
                    </View>
                  ))}
                </View>
              ))
            )}
          </>
        ) : (
          <>
            {isHer ? (
              <TactilePressable
                onPress={() => {
                  triggerHaptic('selection');
                  setEnvelopeOpen(true);
                }}
                style={[
                  styles.envelopeCard,
                  { backgroundColor: t.accentSoft, borderColor: t.nowFill },
                ]}
              >
                <Mail size={20} color={accentText} strokeWidth={1.9} />
                <View style={styles.envelopeBody}>
                  <Text style={[styles.envelopeTitle, { color: t.fg }]}>
                    A note for you
                  </Text>
                  <Text style={[styles.envelopeSub, { color: t.inkMuted }]}>
                    Open today&apos;s note slip anytime
                  </Text>
                </View>
                <MangaHankoStamp size={24} color={t.isDark ? t.nowText : t.nowFill} />
              </TactilePressable>
            ) : null}

            {/* Clean search box */}
            <View
              style={[
                styles.searchBox,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              <Search size={16} color={t.inkMuted} strokeWidth={1.9} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search notes or subject..."
                placeholderTextColor={t.inkMuted}
                returnKeyType="search"
                style={[styles.searchInput, { color: t.fg }]}
              />
              {query ? (
                <Pressable
                  onPress={() => setQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  style={styles.clearBtn}
                >
                  <X size={16} color={t.inkMuted} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>

            {wsNotes.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                <Text style={[styles.emptyTitle, { color: t.fg }]}>
                  {query.trim() ? 'No matching notes' : 'No notes yet'}
                </Text>
                <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                  {query.trim()
                    ? 'Try a different search word.'
                    : 'Keep quick study notes, weak areas, or revision reminders here.'}
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.listCard,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                {wsNotes.map((note, idx) => {
                  const lines = note.body
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean);
                  const titleLine = lines[0] ?? 'Untitled note';
                  const preview = lines.slice(1).join(' ');
                  const tag = extractTag(note.applied_summary);
                  const dc = formatDateCell(note.date_iso);
                  return (
                    <Pressable
                      key={note.id}
                      onPress={() =>
                        openEditNote(note.id, note.date_iso, note.body, note.applied_summary)
                      }
                      accessibilityRole="button"
                      style={[
                        styles.noteRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                      ]}
                    >
                      <View style={[styles.dateCol, { borderRightColor: t.hairline }]}>
                        <Text style={[styles.dateColDay, { color: t.fg }]}>{dc.day}</Text>
                        <Text style={[styles.dateColMon, { color: t.inkMuted }]}>
                          {dc.mon}
                        </Text>
                      </View>
                      <View style={styles.noteTextCol}>
                        <Text style={[styles.noteTitle, { color: t.fg }]}>
                          {titleLine}
                        </Text>
                        {preview ? (
                          <Text
                            style={[styles.notePreview, { color: t.inkMuted }]}
                            numberOfLines={2}
                          >
                            {preview}
                          </Text>
                        ) : null}
                        {tag ? (
                          <Text style={[styles.noteTagText, { color: accentText }]}>
                            {tag}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Keyboard-safe Note Editor Modal */}
      <Modal
        visible={editorVisible}
        animationType="slide"
        onRequestClose={handleCloseEditor}
      >
        <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.modalHeader, { borderBottomColor: t.hairline }]}>
              <Pressable
                onPress={handleCloseEditor}
                accessibilityRole="button"
                accessibilityLabel="Close note editor"
                style={styles.closeBtn}
              >
                <X size={21} color={t.fg} strokeWidth={2} />
              </Pressable>
              <Text style={[styles.modalTitle, { color: t.fg }]}>
                {editingNoteId ? 'Edit note' : 'New note'}
              </Text>
              <View style={styles.modalHeaderRight}>
                {editingNoteId ? (
                  <Pressable
                    onPress={() => handleDelete(editingNoteId)}
                    accessibilityRole="button"
                    accessibilityLabel="Delete note"
                    style={styles.closeBtn}
                  >
                    <Trash2 size={19} color={t.nowText} strokeWidth={1.9} />
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={handleSave}
                  disabled={!noteBody.trim()}
                  accessibilityRole="button"
                  style={[
                    styles.headerSaveBtn,
                    { backgroundColor: noteBody.trim() ? accentFill : t.bgSubtle },
                  ]}
                >
                  <Text
                    style={[
                      styles.headerSaveText,
                      { color: noteBody.trim() ? t.onFill : t.inkMuted },
                    ]}
                  >
                    Save
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.tagBarWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tagRow}
              >
                {subjectTags.map((tagName) => {
                  const sel = noteTag === tagName;
                  return (
                    <Pressable
                      key={tagName}
                      onPress={() => {
                        triggerHaptic('selection');
                        setNoteTag(tagName);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                      style={[
                        styles.editorTagPill,
                        {
                          backgroundColor: sel ? accentFill : t.plane,
                          borderColor: sel ? accentFill : t.hairline,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.editorTagText,
                          { color: sel ? t.onFill : t.fg },
                        ]}
                      >
                        {tagName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View
              style={[
                styles.editorWrap,
                { paddingBottom: Math.max(insets.bottom, 16) },
              ]}
            >
              <TextInput
                value={noteBody}
                onChangeText={setNoteBody}
                multiline
                autoFocus
                placeholder="Write a note..."
                placeholderTextColor={t.inkMuted}
                textAlignVertical="top"
                style={[
                  styles.editorInput,
                  {
                    backgroundColor: t.plane,
                    borderColor: t.hairline,
                    color: t.fg,
                  },
                ]}
              />
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {isHer ? (
        <PersonalNoteSlipSheet
          visible={envelopeOpen}
          todayIso={todayIso}
          onClose={() => setEnvelopeOpen(false)}
        />
      ) : null}
    </SafeAreaView>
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
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
  },
  newBtnText: { fontFamily: FONTS.semibold, fontSize: 13 },
  switcherWrap: { paddingHorizontal: GRID.outerMargin, paddingBottom: 10 },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  modePill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillText: { fontFamily: FONTS.semibold, fontSize: 14 },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 4,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  cardHeading: { fontFamily: FONTS.semibold, fontSize: 16 },
  statRow: { flexDirection: 'row', gap: 10 },
  statCol: { flex: 1, gap: 2 },
  statVal: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    lineHeight: 26,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { fontFamily: FONTS.regular, fontSize: 12 },
  dotsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 2 },
  dotCol: { alignItems: 'center', gap: 5, flex: 1 },
  dotLabel: { fontFamily: FONTS.medium, fontSize: 11 },
  dotCircle: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barsWrap: { gap: 12 },
  barRow: { gap: 6 },
  barTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barLabel: { fontFamily: FONTS.medium, fontSize: 14 },
  barFrac: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  barTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  sectionTitle: { fontFamily: FONTS.semibold, fontSize: 13, paddingHorizontal: 2, marginTop: 2 },
  histHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  histDate: { fontFamily: FONTS.semibold, fontSize: 14 },
  histDur: { fontFamily: FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  histTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19 },
  histMeta: { fontFamily: FONTS.regular, fontSize: 12 },
  histItemMins: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  envelopeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  envelopeBody: { flex: 1, gap: 2 },
  envelopeTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  envelopeSub: { fontFamily: FONTS.regular, fontSize: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 15 },
  clearBtn: { width: 38, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  emptyCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 20,
    gap: 4,
  },
  emptyTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  listCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 14,
    paddingVertical: 12,
    gap: 12,
    minHeight: 62,
  },
  dateCol: {
    width: 52,
    paddingRight: 8,
    paddingLeft: 8,
    borderRightWidth: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: 1,
  },
  dateColDay: {
    fontFamily: FONTS.bold,
    fontSize: 19,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  dateColMon: { fontFamily: FONTS.medium, fontSize: 11 },
  noteTextCol: { flex: 1, gap: 2 },
  noteTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  notePreview: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  noteTagText: { fontFamily: FONTS.medium, fontSize: 12, marginTop: 2 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    minHeight: 56,
    borderBottomWidth: 1,
    gap: 8,
  },
  modalTitle: { flex: 1, fontFamily: FONTS.bold, fontSize: 19 },
  modalHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveBtn: {
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveText: { fontFamily: FONTS.semibold, fontSize: 14 },
  tagBarWrap: { paddingHorizontal: GRID.outerMargin, paddingTop: 12 },
  tagRow: { flexDirection: 'row', gap: 6 },
  editorTagPill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorTagText: { fontFamily: FONTS.medium, fontSize: 13 },
  editorWrap: { flex: 1, padding: GRID.outerMargin },
  editorInput: {
    flex: 1,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 24,
  },
});
