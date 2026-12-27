import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarPlus, Check, SlidersHorizontal, Trash2 } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Segmented, Sheet } from '../primitives';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { PandaMicroMark } from '../profile/AvatarArtwork';
import { getNursingSubtleColophon } from '../../core/profile';
import { ClinicalLogbookView } from './ClinicalLogbookView';
import { InternalsSgpaView } from './InternalsSgpaView';
import { Sem3PyqVaultView } from './Sem3PyqVaultView';
import { MicroTargetSearchModal } from '../syllabus/MicroTargetSearchModal';
import {
  computeMilestoneProgress,
  MILESTONE_KIND_LABELS,
} from '../../core/nursing/examSlicer';
import {
  parseWorkspaceProfile,
  type WorkspaceProfileConfig,
} from '../../core/onboarding/onboardingGuard';
import { diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { computeTopicProgress, parseStringList } from '../../core/trustAudit';
import type { NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

type HubTab = 'TESTS' | 'PYQS' | 'INTERNALS' | 'LOGBOOK';

export function NursingHubView() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const deleteExamMilestone = useExamStore((s) => s.deleteExamMilestone);
  const spreadMilestoneToPlan = useExamStore((s) => s.spreadMilestoneToPlan);
  const updateWorkspaceProfile = useExamStore((s) => s.updateWorkspaceProfile);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const profile: WorkspaceProfileConfig = useMemo(
    () => parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
    [ws?.profile_json, ws?.typing_benchmark_wpm],
  );
  const semester = (profile.nursingSemester ?? 3) as NursingSemesterNumber;

  const showTests = profile.enableNursingTestSlicer !== false;
  const showPyqs = profile.enableNursingPyqVault !== false;
  const showInternals = profile.enableNursingInternals !== false;
  const showLogbook = profile.enableNursingClinicalLogbook !== false;

  const tabOptions = useMemo(() => {
    const out: Array<{ value: HubTab; label: string }> = [];
    if (showTests) out.push({ value: 'TESTS', label: 'Tests' });
    if (showPyqs) out.push({ value: 'PYQS', label: 'PYQs' });
    if (showInternals) out.push({ value: 'INTERNALS', label: 'Internals' });
    if (showLogbook) out.push({ value: 'LOGBOOK', label: 'Logbook' });
    return out;
  }, [showTests, showPyqs, showInternals, showLogbook]);

  const [activeTab, setActiveTab] = useState<HubTab>('TESTS');
  const [showSlicer, setShowSlicer] = useState(false);
  const [showModulesSheet, setShowModulesSheet] = useState(false);

  const effectiveTab = tabOptions.some((o) => o.value === activeTab)
    ? activeTab
    : tabOptions[0]?.value ?? null;

  const todayIso = getLogicalStudyDate(Date.now());
  const colophon = useMemo(() => getNursingSubtleColophon(todayIso), [todayIso]);
  const milestones = useMemo(
    () =>
      examMilestones.filter(
        (m) => m.workspace_id === activeWorkspaceId && m.semester === semester,
      ),
    [examMilestones, activeWorkspaceId, semester],
  );

  const topicRefs = useMemo(
    () =>
      canonicalTopics.map((ct) => {
        const prog = computeTopicProgress(ct);
        return {
          id: ct.id,
          subject: ct.subject,
          title: ct.title,
          estHours: ct.est_hours,
          isDone: prog.isStrictlyDone,
          doneSubtopics: prog.doneSubtopics,
          totalSubtopics: prog.totalSubtopics,
        };
      }),
    [canonicalTopics],
  );

  const toggleModule = (
    key:
      | 'enableNursingTestSlicer'
      | 'enableNursingPyqVault'
      | 'enableNursingInternals'
      | 'enableNursingClinicalLogbook',
    current: boolean,
  ) => {
    updateWorkspaceProfile({ [key]: !current });
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: t.hairline }]}>
        <View style={styles.flex1}>
          <Text style={[TYPE.screenTitle, { color: t.fg }]}>NURSING</Text>
          <Text style={[TYPE.label, { color: t.actionText, marginTop: 2 }]}>
            SEM {semester} · INC / JAMMU UNIV.
          </Text>
        </View>
        <OutlineButton
          label="Modules"
          height={40}
          icon={<SlidersHorizontal size={14} strokeWidth={2} color={t.fg} />}
          onPress={() => setShowModulesSheet(true)}
        />
      </View>

      <MangaHalftoneBand color={t.actionFill} height={10} rows={2} opacity={0.16} />

      {tabOptions.length > 0 ? (
        <View style={styles.segWrap}>
          <Segmented
            options={tabOptions}
            value={effectiveTab ?? tabOptions[0].value}
            onChange={(v) => setActiveTab(v)}
          />
        </View>
      ) : null}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {effectiveTab === null ? (
          <View style={styles.emptyWrap}>
            <Text style={[TYPE.title, { color: t.fg }]}>All modules hidden</Text>
            <Text style={[TYPE.bodyMuted, { color: t.inkMuted, marginTop: 6, marginBottom: 14 }]}>
              Turn on only what you need for a clean, distraction-free workspace.
            </Text>
            <PrimaryButton
              label="Choose modules"
              onPress={() => setShowModulesSheet(true)}
            />
          </View>
        ) : effectiveTab === 'TESTS' ? (
          <View>
            <View style={styles.ctaWrap}>
              <PrimaryButton
                label="Plan Study / New Test"
                icon={<CalendarPlus size={16} strokeWidth={2.2} color={t.onFill} />}
                onPress={() => setShowSlicer(true)}
              />
            </View>
            {milestones.length === 0 ? (
              <View style={[styles.emptyCard, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>NO UPCOMING TESTS</Text>
                <Text style={[TYPE.bodyMuted, { color: t.fg, marginTop: 4 }]}>
                  Pick exact units coming in your Class Test, Sessional, or Pre-Sem to build a focused countdown plan.
                </Text>
              </View>
            ) : (
              milestones.map((m) => {
                const unitIds = parseStringList(m.unit_topic_ids_json);
                const prog = computeMilestoneProgress(unitIds, topicRefs);
                const daysLeft = diffDays(todayIso as StudyDate, m.exam_date as StudyDate);
                return (
                  <View key={m.id} style={[styles.msRow, { borderBottomColor: t.hairline }]}>
                    <View style={styles.msTop}>
                      <View style={styles.flex1}>
                        <Text style={[TYPE.label, { color: daysLeft <= 3 ? t.nowText : t.actionText }]}>
                          {MILESTONE_KIND_LABELS[m.kind]} · {daysLeft >= 0 ? `D−${daysLeft}` : 'PAST'} · {m.exam_date}
                        </Text>
                        <Text style={[TYPE.title, { color: t.fg, marginTop: 2 }]}>{m.title}</Text>
                        <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                          {prog.doneUnits}/{prog.totalUnits} units done · {prog.readinessPct}% ready · {prog.remainingHours}h left
                        </Text>
                      </View>
                      <Pressable
                        onPress={() =>
                          showKuonAlert('Delete test?', `Remove "${m.title}"?`, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () => deleteExamMilestone(m.id),
                            },
                          ])
                        }
                        hitSlop={8}
                        style={styles.trashBtn}
                      >
                        <Trash2 size={17} strokeWidth={2} color={t.nowText} />
                      </Pressable>
                    </View>
                    <OutlineButton
                      label="Spread into Plan"
                      height={42}
                      variant="action"
                      onPress={() => {
                        const res = spreadMilestoneToPlan(m.id);
                        showKuonAlert(
                          'Scheduled',
                          `Added ${res.addedBlocks} focused blocks (${res.paceStatus.replace('_', ' ')}).`,
                        );
                      }}
                    />
                  </View>
                );
              })
            )}
          </View>
        ) : effectiveTab === 'PYQS' ? (
          <Sem3PyqVaultView semester={semester} />
        ) : effectiveTab === 'INTERNALS' ? (
          <InternalsSgpaView semester={semester} />
        ) : (
          <ClinicalLogbookView semester={semester} />
        )}

        {/* Quiet private editorial colophon */}
        <View style={styles.colophon}>
          <PandaMicroMark size={13} color={t.inkMuted} />
          <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10, letterSpacing: 1.2 }]}>
            {colophon.serial}
            {colophon.dateNote ? ` · ${colophon.dateNote}` : ''}
          </Text>
        </View>
      </ScrollView>

      <MicroTargetSearchModal
        visible={showSlicer}
        onClose={() => setShowSlicer(false)}
      />

      <Sheet
        visible={showModulesSheet}
        title="Nursing Modules"
        contentPadding
        onClose={() => setShowModulesSheet(false)}
      >
        <Text style={[TYPE.meta, { color: t.inkMuted, marginBottom: 12 }]}>
          Turn modules on or off anytime so only what you need appears.
        </Text>
        {(
          [
            ['enableNursingTestSlicer', 'Test & Pre-Sem Slicer', showTests],
            ['enableNursingPyqVault', 'Sem III PYQ & Answer Vault', showPyqs],
            ['enableNursingInternals', 'Internals, Attendance & SGPA', showInternals],
            ['enableNursingClinicalLogbook', 'Clinical Logbook & Modules', showLogbook],
          ] as const
        ).map(([key, label, enabled]) => (
          <Pressable
            key={key}
            onPress={() => toggleModule(key, enabled)}
            style={[styles.toggleRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>{label}</Text>
            <View
              style={[
                styles.togglePill,
                {
                  borderColor: enabled ? t.actionFill : t.controlOutline,
                  backgroundColor: enabled ? t.actionFill : t.bg,
                },
              ]}
            >
              {enabled ? <Check size={12} strokeWidth={2.8} color={t.onFill} /> : null}
              <Text style={[TYPE.label, { color: enabled ? t.onFill : t.inkMuted, fontSize: 10 }]}>
                {enabled ? 'ON' : 'OFF'}
              </Text>
            </View>
          </Pressable>
        ))}
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  segWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
  },
  scroll: { paddingBottom: 40 },
  ctaWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
  },
  emptyWrap: {
    padding: GRID.outerMargin,
  },
  emptyCard: {
    marginHorizontal: GRID.outerMargin,
    padding: 16,
    borderTopWidth: GRID.ruleHair,
    borderBottomWidth: GRID.ruleHair,
  },
  msRow: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  msTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  trashBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
    gap: 12,
    minHeight: 52,
  },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 40,
    minWidth: 58,
  },
  colophon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 28,
  },
});
