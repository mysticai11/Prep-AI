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
import { Mail, Plus, Search, Trash2, X } from 'lucide-react-native';
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
import { MangaHankoStamp } from '../manga/MangaHankoStamp';
import { PersonalNoteSlipSheet } from './PersonalNoteSlipSheet';
import { triggerHaptic } from '../../core/native/haptics';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import type { NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
import { getNursingSubjectTags } from '../../seeds/nursing/nursingIdBridge';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const HIS_TAGS = ['General', 'Computers', 'English', 'GA & J&K UT', 'Maths', 'Reasoning'] as const;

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
    mon: dt.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
  };
}

/**
 * Bound-book Notes journal opened cleanly from the Today header icon.
 * Preserves Her "A note for you" envelope & offline journal entries.
 */
export function NotesModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { todayIso } = useLiveCalendarDate();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const dailyNotes = useExamStore((s) => s.dailyNotes);
  const saveSimpleDailyNote = useExamStore((s) => s.saveSimpleDailyNote);
  const deleteSimpleDailyNote = useExamStore((s) => s.deleteSimpleDailyNote);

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

  const [query, setQuery] = useState('');
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingDateIso, setEditingDateIso] = useState<string>(todayIso);
  const [initialBody, setInitialBody] = useState('');
  const [initialTag, setInitialTag] = useState<string>('General');
  const [noteBody, setNoteBody] = useState('');
  const [noteTag, setNoteTag] = useState<string>('General');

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
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
        <BoundBookShell>
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <Text style={[styles.title, { color: t.fg }]}>Notes</Text>
            <View style={styles.headerRight}>
              <Pressable
                onPress={openNewNote}
                accessibilityRole="button"
                accessibilityLabel="New note"
                style={[styles.newBtn, { backgroundColor: accentFill }]}
              >
                <Plus size={15} color={t.onFill} strokeWidth={2.4} />
                <Text style={[styles.newBtnText, { color: t.onFill }]}>New</Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close notes"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 12 }}
            showsVerticalScrollIndicator={false}
          >
            {isHer ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setEnvelopeOpen(true);
                }}
                accessibilityRole="button"
                style={[
                  styles.envelopeStrip,
                  {
                    backgroundColor: t.accentSoft,
                    borderBottomColor: t.hairline,
                    borderLeftColor: t.nowFill,
                  },
                ]}
              >
                <Mail size={19} color={accentText} strokeWidth={1.9} />
                <View style={styles.flex}>
                  <Text style={[styles.envTitle, { color: t.fg }]}>A note for you</Text>
                  <Text style={[styles.envSub, { color: t.inkMuted }]}>
                    Open today&apos;s note slip anytime
                  </Text>
                </View>
                <MangaHankoStamp size={24} color={t.isDark ? t.nowText : t.nowFill} />
              </Pressable>
            ) : null}

            <View style={[styles.searchRow, { borderBottomColor: t.hairline }]}>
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
                <Pressable onPress={() => setQuery('')} accessibilityRole="button">
                  <X size={16} color={t.inkMuted} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>

            <BoundSectionRule label={`Journal · ${wsNotes.length}`} />

            {wsNotes.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={[styles.emptyTitle, { color: t.fg }]}>
                  {query.trim() ? 'No matching notes' : 'No notes yet'}
                </Text>
                <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                  Jot mnemonics, weak areas, or revision reminders right here.
                </Text>
              </View>
            ) : (
              wsNotes.map((note) => {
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
                    style={[styles.noteRow, { borderBottomColor: t.hairline }]}
                  >
                    <View style={[styles.dateCol, { borderRightColor: t.hairline }]}>
                      <Text style={[styles.dateDay, { color: t.fg }]}>{dc.day}</Text>
                      <Text style={[styles.dateMon, { color: t.inkMuted }]}>{dc.mon}</Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.noteTitle, { color: t.fg }]}>{titleLine}</Text>
                      {preview ? (
                        <Text
                          style={[styles.notePreview, { color: t.inkMuted }]}
                          numberOfLines={2}
                        >
                          {preview}
                        </Text>
                      ) : null}
                      {tag ? (
                        <Text style={[styles.noteTag, { color: accentText }]}>{tag}</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </BoundBookShell>
      </SafeAreaView>

      {/* Nested Keyboard-safe Editor */}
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
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <Pressable onPress={handleCloseEditor} accessibilityRole="button" style={styles.closeBtn}>
                <X size={21} color={t.fg} strokeWidth={2} />
              </Pressable>
              <Text style={[styles.editorTitle, { color: t.fg }]}>
                {editingNoteId ? 'Edit note' : 'New note'}
              </Text>
              <View style={styles.headerRight}>
                {editingNoteId ? (
                  <Pressable
                    onPress={() => handleDelete(editingNoteId)}
                    accessibilityRole="button"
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
                    styles.saveBtn,
                    { backgroundColor: noteBody.trim() ? accentFill : t.bgSubtle },
                  ]}
                >
                  <Text
                    style={[
                      styles.newBtnText,
                      { color: noteBody.trim() ? t.onFill : t.inkMuted },
                    ]}
                  >
                    Save
                  </Text>
                </Pressable>
              </View>
            </View>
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
                    style={[
                      styles.tagChip,
                      {
                        borderColor: sel ? accentFill : t.hairline,
                        backgroundColor: sel ? accentFill : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.tagChipText, { color: sel ? t.onFill : t.fg }]}>
                      {tagName}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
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
                placeholder="Write on this page..."
                placeholderTextColor={t.inkMuted}
                textAlignVertical="top"
                style={[styles.editorInput, { color: t.fg, borderColor: t.hairline }]}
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
    paddingLeft: 20,
    minHeight: 58,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 22 },
  editorTitle: { flex: 1, fontFamily: FONTS.bold, fontSize: 19 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 38,
    paddingHorizontal: 12,
  },
  saveBtn: {
    minHeight: 38,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBtnText: { fontFamily: FONTS.semibold, fontSize: 13 },
  closeBtn: { width: 42, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  envelopeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderLeftWidth: 3,
  },
  envTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  envSub: { fontFamily: FONTS.regular, fontSize: 12 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    minHeight: 46,
    borderBottomWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 15 },
  emptyWrap: { padding: 22, gap: 4 },
  emptyTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
    minHeight: 62,
  },
  dateCol: {
    width: 56,
    paddingRight: 8,
    paddingLeft: 10,
    borderRightWidth: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  dateDay: { fontFamily: FONTS.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
  dateMon: { fontFamily: FONTS.bold, fontSize: 9, letterSpacing: 0.6 },
  noteTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  notePreview: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18, marginTop: 1 },
  noteTag: { fontFamily: FONTS.medium, fontSize: 11, marginTop: 2 },
  tagRow: { paddingHorizontal: 20, paddingTop: 12, gap: 6 },
  tagChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagChipText: { fontFamily: FONTS.medium, fontSize: 12 },
  editorWrap: { flex: 1, padding: 20 },
  editorInput: {
    flex: 1,
    borderWidth: 1,
    padding: 14,
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 24,
  },
});
