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
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Mail, Plus, Trash2, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { PersonalNoteSlipSheet } from '../../components/personal/PersonalNoteSlipSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

export default function NotesScreen() {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const dailyNotes = useExamStore((s) => s.dailyNotes);
  const saveSimpleDailyNote = useExamStore((s) => s.saveSimpleDailyNote);
  const deleteSimpleDailyNote = useExamStore((s) => s.deleteSimpleDailyNote);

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

  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingDateIso, setEditingDateIso] = useState<string>(todayIso);
  const [noteBody, setNoteBody] = useState('');

  const wsNotes = useMemo(
    () =>
      dailyNotes
        .filter((n) => n.workspace_id === activeWorkspaceId)
        .slice()
        .sort((a, b) =>
          b.date_iso === a.date_iso
            ? b.updated_at - a.updated_at
            : b.date_iso.localeCompare(a.date_iso),
        ),
    [dailyNotes, activeWorkspaceId],
  );

  const openNewNote = () => {
    triggerHaptic('selection');
    setEditingNoteId(null);
    setEditingDateIso(todayIso);
    setNoteBody('');
    setEditorVisible(true);
  };

  const openEditNote = (id: string, dateIso: string, body: string) => {
    triggerHaptic('selection');
    setEditingNoteId(id);
    setEditingDateIso(dateIso);
    setNoteBody(body);
    setEditorVisible(true);
  };

  const handleSave = () => {
    const clean = noteBody.trim();
    if (!clean) return;
    triggerHaptic('success');
    saveSimpleDailyNote({
      id: editingNoteId ?? undefined,
      dateIso: editingNoteId ? editingDateIso : todayIso,
      body: clean,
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
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bgPaper }]}>
      <View style={styles.header}>
        <Text style={[styles.pageTitle, { color: t.inkPrimary }]}>Notes</Text>
        <Pressable
          onPress={openNewNote}
          accessibilityRole="button"
          accessibilityLabel="New note"
          style={[styles.newBtn, { backgroundColor: accentFill }]}
        >
          <Plus size={16} color={t.onFill} strokeWidth={2.4} />
          <Text style={[styles.newBtnText, { color: t.onFill }]}>New Note</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {isHer ? (
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setEnvelopeOpen(true);
            }}
            accessibilityRole="button"
            style={[
              styles.envelopeCard,
              { backgroundColor: t.accentSoft, borderColor: t.borderHairline },
            ]}
          >
            <Mail size={20} color={accentText} strokeWidth={1.8} />
            <View style={styles.envelopeBody}>
              <Text style={[styles.envelopeTitle, { color: t.inkPrimary }]}>
                A note for you
              </Text>
              <Text style={[styles.envelopeSub, { color: t.inkSecondary }]}>
                Open today&apos;s note slip anytime
              </Text>
            </View>
            <MangaHankoStamp size={22} color={t.isDark ? t.nowText : t.nowFill} />
            <ChevronRight size={16} color={accentText} />
          </Pressable>
        ) : null}

        {wsNotes.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
            <Text style={[styles.emptyTitle, { color: t.inkPrimary }]}>No notes yet</Text>
            <Text style={[styles.emptySub, { color: t.inkSecondary }]}>
              Keep quick study notes, weak areas, or revision reminders here.
            </Text>
          </View>
        ) : (
          <View style={[styles.listCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
            {wsNotes.map((note, idx) => {
              const lines = note.body.split('\n').map((l) => l.trim()).filter(Boolean);
              const titleLine = lines[0] ?? 'Untitled note';
              const preview = lines.slice(1).join(' ');
              return (
                <Pressable
                  key={note.id}
                  onPress={() => openEditNote(note.id, note.date_iso, note.body)}
                  accessibilityRole="button"
                  style={[
                    styles.noteRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                  ]}
                >
                  <View style={styles.noteTextCol}>
                    <Text style={[styles.noteTitle, { color: t.inkPrimary }]} numberOfLines={1}>
                      {titleLine}
                    </Text>
                    {preview ? (
                      <Text style={[styles.notePreview, { color: t.inkSecondary }]} numberOfLines={2}>
                        {preview}
                      </Text>
                    ) : null}
                    <Text style={[styles.noteDate, { color: t.inkSecondary }]}>
                      {formatCalendarDayLabel(note.date_iso)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleDelete(note.id)}
                    accessibilityRole="button"
                    accessibilityLabel="Delete note"
                    style={styles.delBtn}
                  >
                    <Trash2 size={16} color={t.inkSecondary} strokeWidth={1.8} />
                  </Pressable>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Calm Paper Note Editor Modal */}
      <Modal
        visible={editorVisible}
        animationType="slide"
        onRequestClose={() => setEditorVisible(false)}
      >
        <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.modalHeader, { borderBottomColor: t.borderHairline }]}>
              <Text style={[styles.modalTitle, { color: t.inkPrimary }]}>
                {editingNoteId ? 'Edit note' : 'New note'}
              </Text>
              <Pressable
                onPress={() => setEditorVisible(false)}
                accessibilityRole="button"
                style={styles.closeBtn}
              >
                <X size={20} color={t.inkSecondary} strokeWidth={2} />
              </Pressable>
            </View>
            <View style={styles.editorWrap}>
              <TextInput
                value={noteBody}
                onChangeText={setNoteBody}
                multiline
                autoFocus
                placeholder="Write a note..."
                placeholderTextColor={t.inkSecondary}
                textAlignVertical="top"
                style={[
                  styles.editorInput,
                  {
                    backgroundColor: t.bgSurface,
                    borderColor: t.borderHairline,
                    color: t.inkPrimary,
                  },
                ]}
              />
            </View>
            <View style={[styles.footer, { borderTopColor: t.borderHairline }]}>
              <Pressable
                onPress={handleSave}
                disabled={!noteBody.trim()}
                accessibilityRole="button"
                style={[
                  styles.saveBtn,
                  { backgroundColor: noteBody.trim() ? accentFill : t.bgSubtle },
                ]}
              >
                <Text
                  style={[
                    styles.saveBtnText,
                    { color: noteBody.trim() ? t.onFill : t.inkSecondary },
                  ]}
                >
                  Save note
                </Text>
              </Pressable>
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
    paddingBottom: 12,
    gap: 12,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
  },
  newBtnText: { fontFamily: FONTS.semibold, fontSize: 13 },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 4,
    paddingBottom: 32,
    gap: 16,
  },
  envelopeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 12,
  },
  envelopeBody: { flex: 1, gap: 2 },
  envelopeTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  envelopeSub: { fontFamily: FONTS.regular, fontSize: 12 },
  emptyCard: {
    padding: 20,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 4,
  },
  emptyTitle: { fontFamily: FONTS.medium, fontSize: 15 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19 },
  listCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  noteTextCol: { flex: 1, gap: 3 },
  noteTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  notePreview: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  noteDate: { fontFamily: FONTS.regular, fontSize: 11, fontVariant: ['tabular-nums'] },
  delBtn: { width: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    minHeight: 56,
    borderBottomWidth: 1,
  },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 20 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  editorWrap: { flex: 1, padding: GRID.outerMargin },
  editorInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.card,
    padding: 16,
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
