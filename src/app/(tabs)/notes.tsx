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
import { ChevronRight, Mail, Plus, Search, Trash2, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { MangaFrame, MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { PersonalNoteSlipSheet } from '../../components/personal/PersonalNoteSlipSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { getNursingSubjectTags } from '../../seeds/nursing/nursingIdBridge';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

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

export default function NotesScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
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
  const nursingSemester = (profile?.nursingSemester ?? 3) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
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

  const openEditNote = (id: string, dateIso: string, body: string, appliedSummary?: string | null) => {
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
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.flex}>
          <Text style={[styles.pageTitle, { color: t.fg }]}>NOTES</Text>
          <Text style={[styles.headerSub, { color: t.inkMuted }]}>
            {wsNotes.length} {wsNotes.length === 1 ? 'ENTRY' : 'ENTRIES'} · OFFLINE JOURNAL
          </Text>
        </View>
        <Pressable
          onPress={openNewNote}
          accessibilityRole="button"
          accessibilityLabel="New note"
          style={[styles.newBtn, { backgroundColor: accentFill }]}
        >
          <Plus size={15} color={t.onFill} strokeWidth={2.5} />
          <Text style={[styles.newBtnText, { color: t.onFill }]}>NEW NOTE</Text>
        </Pressable>
      </View>
      <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {isHer ? (
          <MangaFrame borderColor={t.nowFill} tickColor={t.nowFill} style={{ backgroundColor: t.accentSoft }}>
            <MangaHalftoneBand color={t.nowFill} height={6} rows={2} opacity={0.2} />
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setEnvelopeOpen(true);
              }}
              accessibilityRole="button"
              style={styles.envelopeCard}
            >
              <Mail size={20} color={accentText} strokeWidth={2} />
              <View style={styles.envelopeBody}>
                <Text style={[styles.envelopeTitle, { color: t.fg }]}>
                  A NOTE FOR YOU
                </Text>
                <Text style={[styles.envelopeSub, { color: t.inkMuted }]}>
                  Open today&apos;s note slip anytime
                </Text>
              </View>
              <MangaHankoStamp size={24} color={t.isDark ? t.nowText : t.nowFill} />
              <ChevronRight size={18} color={accentText} strokeWidth={2.2} />
            </Pressable>
          </MangaFrame>
        ) : null}

        {/* Crisp 1.5dp Search Bar matching Syllabus */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: t.bg, borderColor: t.fg },
          ]}
        >
          <Search size={16} color={t.inkMuted} strokeWidth={2} />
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
              <X size={16} color={t.fg} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        {wsNotes.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: t.plane, borderColor: t.fg },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: t.fg }]}>
              {query.trim() ? 'NO MATCHING NOTES' : 'NO NOTES YET'}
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
              { backgroundColor: t.bg, borderColor: t.fg },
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
                  onPress={() => openEditNote(note.id, note.date_iso, note.body, note.applied_summary)}
                  accessibilityRole="button"
                  style={[
                    styles.noteRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                  ]}
                >
                  <View style={[styles.dateCol, { borderRightColor: t.hairline }]}>
                    <Text style={[styles.dateColDay, { color: t.fg }]}>{dc.day}</Text>
                    <Text style={[styles.dateColMon, { color: t.inkMuted }]}>{dc.mon}</Text>
                  </View>
                  <View style={styles.noteTextCol}>
                    <Text style={[styles.noteTitle, { color: t.fg }]}>
                      {titleLine}
                    </Text>
                    {preview ? (
                      <Text style={[styles.notePreview, { color: t.inkMuted }]} numberOfLines={2}>
                        {preview}
                      </Text>
                    ) : null}
                    {tag ? (
                      <View style={styles.noteMetaRow}>
                        <View style={[styles.tagStamp, { borderColor: t.hairline }]}>
                          <Text style={[styles.tagStampText, { color: accentText }]}>
                            {tag.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                  <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Swiss-Manga Note Editor Modal (top-right SAVE + Delete, keyboard-safe) */}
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
            <View style={[styles.modalHeader, { borderBottomColor: t.fg }]}>
              <Pressable
                onPress={handleCloseEditor}
                accessibilityRole="button"
                accessibilityLabel="Close note editor"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2.2} />
              </Pressable>
              <Text style={[styles.modalTitle, { color: t.fg }]}>
                {editingNoteId ? 'EDIT NOTE' : 'NEW NOTE'}
              </Text>
              <View style={styles.modalHeaderRight}>
                {editingNoteId ? (
                  <Pressable
                    onPress={() => handleDelete(editingNoteId)}
                    accessibilityRole="button"
                    accessibilityLabel="Delete note"
                    style={styles.closeBtn}
                  >
                    <Trash2 size={20} color={t.nowText} strokeWidth={2} />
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
                    SAVE
                  </Text>
                </Pressable>
              </View>
            </View>
            <MangaHalftoneBand color={accentFill} height={6} rows={2} opacity={0.16} />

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
                          borderColor: sel ? accentFill : t.fg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.editorTagText,
                          { color: sel ? t.onFill : t.fg },
                        ]}
                      >
                        {tagName.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={[styles.editorWrap, { paddingBottom: Math.max(insets.bottom, 16) }]}>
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
                    borderColor: t.fg,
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
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 2,
    gap: 10,
  },
  pageTitle: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 33, letterSpacing: 0.6 },
  headerSub: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  newBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  content: { paddingHorizontal: GRID.outerMargin, paddingTop: 12, paddingBottom: 32, gap: 14 },
  envelopeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  envelopeBody: { flex: 1, gap: 2 },
  envelopeTitle: { fontFamily: FONTS.condensed, fontSize: 19, letterSpacing: 0.6 },
  envelopeSub: { fontFamily: FONTS.regular, fontSize: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
  },
  searchInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  clearBtn: { width: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  emptyCard: {
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    padding: 20,
    gap: 4,
  },
  emptyTitle: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.5 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19 },
  listCard: {
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 12,
    paddingVertical: 12,
    gap: 10,
    minHeight: 64,
  },
  dateCol: {
    width: 56,
    paddingRight: 8,
    paddingLeft: 4,
    borderRightWidth: 1.5,
    alignItems: 'flex-end',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: 1,
  },
  dateColDay: {
    fontFamily: FONTS.condensed,
    fontSize: 22,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
  dateColMon: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  noteTextCol: { flex: 1, gap: 3 },
  noteTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  notePreview: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  noteMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  tagStamp: { borderWidth: 1, borderRadius: RADIUS.none, paddingHorizontal: 6, paddingVertical: 1 },
  tagStampText: { fontFamily: FONTS.bold, fontSize: 9, letterSpacing: 0.5 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    minHeight: 56,
    borderBottomWidth: 2,
    gap: 8,
  },
  modalTitle: { flex: 1, fontFamily: FONTS.condensed, fontSize: 24, letterSpacing: 0.6 },
  modalHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  closeBtn: { width: GRID.touchMin, minHeight: GRID.touchMin, alignItems: 'center', justifyContent: 'center' },
  headerSaveBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveText: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.8 },
  tagBarWrap: { paddingHorizontal: GRID.outerMargin, paddingTop: 12 },
  tagRow: { flexDirection: 'row', gap: 6 },
  editorTagPill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorTagText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  editorWrap: { flex: 1, padding: GRID.outerMargin },
  editorInput: {
    flex: 1,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    padding: 14,
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 24,
  },
});
