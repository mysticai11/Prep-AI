import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

export default function NotesScreen() {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const dailyNotes = useExamStore((s) => s.dailyNotes);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const saveSimpleDailyNote = useExamStore((s) => s.saveSimpleDailyNote);
  const deleteSimpleDailyNote = useExamStore((s) => s.deleteSimpleDailyNote);
  const logRevisionOrMockEntry = useExamStore((s) => s.logRevisionOrMockEntry);

  const todayIso = useMemo(() => getLogicalStudyDate(Date.now()), []);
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

  const [section, setSection] = useState<'JOURNAL' | 'REVISIONS'>('JOURNAL');
  const [noteBody, setNoteBody] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingDateIso, setEditingDateIso] = useState<string>(todayIso);

  const [revTitle, setRevTitle] = useState('');
  const [revMins, setRevMins] = useState('45');

  const wsNotes = useMemo(
    () =>
      dailyNotes
        .filter((n) => n.workspace_id === activeWorkspaceId)
        .slice()
        .sort((a, b) => (b.date_iso === a.date_iso ? b.updated_at - a.updated_at : b.date_iso.localeCompare(a.date_iso))),
    [dailyNotes, activeWorkspaceId],
  );

  const revisionLog = useMemo(
    () =>
      studyBlocks
        .filter(
          (b) =>
            b.workspace_id === activeWorkspaceId &&
            b.status === 'DONE' &&
            (b.block_kind === 'REVISION' || b.subject === 'Revision & Mock'),
        )
        .slice()
        .sort((a, b) => (b.completed_at ?? 0) - (a.completed_at ?? 0)),
    [studyBlocks, activeWorkspaceId],
  );

  const handleSaveNote = () => {
    const clean = noteBody.trim();
    if (!clean) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    saveSimpleDailyNote({
      id: editingNoteId ?? undefined,
      dateIso: editingNoteId ? editingDateIso : todayIso,
      body: clean,
    });
    setNoteBody('');
    setEditingNoteId(null);
    setEditingDateIso(todayIso);
  };

  const handleDeleteNote = (id: string) => {
    showKuonAlert('Delete note?', 'This note will be removed from your journal.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteSimpleDailyNote(id);
          if (editingNoteId === id) {
            setEditingNoteId(null);
            setNoteBody('');
          }
        },
      },
    ]);
  };

  const handleLogRevision = () => {
    const mins = Math.max(5, Math.min(300, parseInt(revMins, 10) || 45));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    logRevisionOrMockEntry({
      title: revTitle.trim() || 'Revision & Mock',
      subject: 'Revision & Mock',
      mins,
      dateIso: todayIso,
    });
    setRevTitle('');
    setRevMins('45');
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.kicker, { color: t.inkMuted }]}>
            {formatCalendarDayLabel(todayIso).toUpperCase()}
          </Text>
          <Text style={[styles.pageTitle, { color: t.fg }]}>NOTES</Text>
        </View>
      </View>

      <MangaHalftoneBand color={accentFill} height={10} rows={2} opacity={0.18} />

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setSection('JOURNAL')}
          accessibilityRole="button"
          accessibilityLabel="Daily journal"
          accessibilityState={{ selected: section === 'JOURNAL' }}
          style={[
            styles.segBtn,
            {
              borderColor: section === 'JOURNAL' ? accentFill : t.controlOutline,
              backgroundColor: section === 'JOURNAL' ? accentFill : t.plane,
            },
          ]}
        >
          <Text style={[styles.segText, { color: section === 'JOURNAL' ? t.onFill : t.fg }]}>
            DAILY JOURNAL
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSection('REVISIONS')}
          accessibilityRole="button"
          accessibilityLabel="Revisions and mocks log"
          accessibilityState={{ selected: section === 'REVISIONS' }}
          style={[
            styles.segBtn,
            {
              borderColor: section === 'REVISIONS' ? accentFill : t.controlOutline,
              backgroundColor: section === 'REVISIONS' ? accentFill : t.plane,
            },
          ]}
        >
          <Text style={[styles.segText, { color: section === 'REVISIONS' ? t.onFill : t.fg }]}>
            REVISIONS &amp; MOCKS
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {section === 'JOURNAL' ? (
          <>
            <View style={[styles.editorCard, { borderColor: t.fg, backgroundColor: t.plane }]}>
              <Text style={[styles.editorLabel, { color: accentText }]}>
                {editingNoteId ? `EDITING ${formatCalendarDayLabel(editingDateIso).toUpperCase()}` : "TODAY'S NOTE"}
              </Text>
              <TextInput
                value={noteBody}
                onChangeText={setNoteBody}
                multiline
                placeholder="Write today's note..."
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Daily note text"
                style={[styles.textarea, { borderColor: t.hairline, color: t.fg, backgroundColor: t.bg }]}
              />
              <View style={styles.editorActions}>
                {editingNoteId ? (
                  <Pressable
                    onPress={() => {
                      setEditingNoteId(null);
                      setNoteBody('');
                      setEditingDateIso(todayIso);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Cancel editing note"
                    style={[styles.cancelBtn, { borderColor: t.controlOutline }]}
                  >
                    <Text style={[styles.cancelText, { color: t.fg }]}>CANCEL</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={handleSaveNote}
                  disabled={noteBody.trim().length === 0}
                  accessibilityRole="button"
                  accessibilityLabel="Save note"
                  style={[
                    styles.saveBtn,
                    {
                      backgroundColor: accentFill,
                      opacity: noteBody.trim().length === 0 ? 0.45 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.saveText, { color: t.onFill }]}>
                    {editingNoteId ? 'UPDATE NOTE' : 'SAVE NOTE'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {wsNotes.length === 0 ? (
              <Text style={[styles.emptyText, { color: t.inkMuted }]}>
                No notes yet. Jot down anything worth remembering from today.
              </Text>
            ) : (
              <View style={[styles.listWrap, { borderTopColor: t.hairline }]}>
                {wsNotes.map((n) => (
                  <View key={n.id} style={[styles.noteRow, { borderBottomColor: t.hairline }]}>
                    <Pressable
                      onPress={() => {
                        setEditingNoteId(n.id);
                        setEditingDateIso(n.date_iso);
                        setNoteBody(n.body);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit note from ${formatCalendarDayLabel(n.date_iso)}`}
                      style={styles.noteBodyCol}
                    >
                      <Text style={[styles.noteDate, { color: accentText }]}>
                        {formatCalendarDayLabel(n.date_iso).toUpperCase()}
                      </Text>
                      <Text style={[styles.noteText, { color: t.fg }]}>{n.body}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteNote(n.id)}
                      accessibilityRole="button"
                      accessibilityLabel="Delete note"
                      style={styles.delBtn}
                    >
                      <Trash2 size={18} color={t.inkMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            <View style={[styles.editorCard, { borderColor: t.fg, backgroundColor: t.plane }]}>
              <Text style={[styles.editorLabel, { color: accentText }]}>
                LOG REVISION OR MOCK
              </Text>
              <TextInput
                value={revTitle}
                onChangeText={setRevTitle}
                placeholder="e.g. Full Mock #3 or Unit 2 Revision"
                placeholderTextColor={t.inkMuted}
                returnKeyType="next"
                accessibilityLabel="Revision or mock title"
                style={[styles.input, { borderColor: t.hairline, color: t.fg, backgroundColor: t.bg }]}
              />
              <View style={styles.revInputRow}>
                <TextInput
                  value={revMins}
                  onChangeText={(txt) => setRevMins(txt.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  maxLength={3}
                  accessibilityLabel="Duration in minutes"
                  style={[styles.minsInput, { borderColor: t.hairline, color: t.fg, backgroundColor: t.bg }]}
                />
                <Text style={[styles.minsLabel, { color: t.inkMuted }]}>min</Text>
                <Pressable
                  onPress={handleLogRevision}
                  accessibilityRole="button"
                  accessibilityLabel="Log revision or mock"
                  style={[styles.saveBtn, { backgroundColor: accentFill, flex: 1 }]}
                >
                  <Plus size={16} color={t.onFill} strokeWidth={2.5} />
                  <Text style={[styles.saveText, { color: t.onFill }]}>LOG ENTRY</Text>
                </Pressable>
              </View>
            </View>

            {revisionLog.length === 0 ? (
              <Text style={[styles.emptyText, { color: t.inkMuted }]}>
                No revisions or mocks logged yet.
              </Text>
            ) : (
              <View style={[styles.listWrap, { borderTopColor: t.hairline }]}>
                {revisionLog.map((b) => {
                  const dIso = b.completed_at
                    ? getLogicalStudyDate(b.completed_at)
                    : todayIso;
                  return (
                    <View key={b.id} style={[styles.revRow, { borderBottomColor: t.hairline }]}>
                      <View style={styles.noteBodyCol}>
                        <Text style={[styles.noteDate, { color: accentText }]}>
                          {formatCalendarDayLabel(dIso).toUpperCase()} · {b.mins}M
                        </Text>
                        <Text style={[styles.noteText, { color: t.fg }]}>{b.title}</Text>
                      </View>
                      {isHer ? (
                        <MangaHankoStamp size={22} accessibilityLabel="Completed revision stamp" />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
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
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: GRID.ruleThick,
  },
  headerLeft: { flex: 1, gap: 2 },
  kicker: { ...TYPE.label, fontSize: 11, letterSpacing: 1 },
  pageTitle: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 34, letterSpacing: 0.6 },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  segBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  content: { padding: 16, paddingBottom: 32, gap: 16 },
  editorCard: { borderWidth: GRID.ruleThick, padding: 14, gap: 10 },
  editorLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.9 },
  textarea: {
    minHeight: 96,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    padding: 10,
    textAlignVertical: 'top',
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  input: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  revInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  minsInput: {
    width: 72,
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  minsLabel: { fontFamily: FONTS.medium, fontSize: 13 },
  editorActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancelBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.6 },
  saveBtn: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.7 },
  emptyText: { ...TYPE.meta, paddingVertical: 12 },
  listWrap: { borderTopWidth: GRID.ruleHair },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
  revRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  noteBodyCol: { flex: 1, gap: 4 },
  noteDate: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  noteText: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22 },
  delBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
