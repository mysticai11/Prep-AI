import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Check, Edit3, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { OutlineButton, PrimaryButton, SectionRule, Segmented } from '../primitives';
import {
  MangaHalftoneBand,
  SkiaMasteryMatrix,
  type MatrixCellItem,
} from '../manga/MangaPrimitives';
import {
  PandaMicroMark,
  pickAndCropAvatarPhoto,
  PresetAvatarArt,
  UserAvatar,
} from './AvatarArtwork';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import {
  AVATAR_PRESETS,
  getNursingSubtleColophon,
} from '../../core/profile';
import { computeProgressCockpit } from '../../core/progressCockpit';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

type LedgerFilter = 'ALL' | 'DONE' | 'REVISED' | 'LEFT';

const LEDGER_FILTERS: ReadonlyArray<{ value: LedgerFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'DONE', label: 'Done' },
  { value: 'REVISED', label: 'Revised' },
  { value: 'LEFT', label: 'Left' },
];

export function ProfileCockpitModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const userProfile = useExamStore((s) => s.userProfile);
  const updateUserProfile = useExamStore((s) => s.updateUserProfile);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const telemetrySessions = useExamStore((s) => s.telemetrySessions);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);

  const [editing, setEditing] = useState(false);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [nameDraft, setNameDraft] = useState(userProfile.displayName);
  const [subDraft, setSubDraft] = useState(userProfile.subtitle);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('ALL');

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsProfile = useMemo(
    () => parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
    [ws?.profile_json, ws?.typing_benchmark_wpm],
  );
  const isNursing = isNursingWorkspaceProfile(wsProfile);
  const todayIso = getLogicalStudyDate(Date.now());
  const colophon = useMemo(() => getNursingSubtleColophon(todayIso), [todayIso]);

  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["General"]');
    } catch {
      return ['General'];
    }
  }, [ws?.subjects_json]);

  const wsTopics = useMemo(() => {
    const linkedIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics.filter((ct) => linkedIds.has(ct.id));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const wsBlocks = useMemo(
    () => studyBlocks.filter((b) => b.workspace_id === activeWorkspaceId),
    [studyBlocks, activeWorkspaceId],
  );

  const cockpit = useMemo(
    () =>
      computeProgressCockpit({
        subjects,
        topics: wsTopics,
        blocks: wsBlocks,
        telemetrySessions,
        todayDayIndex,
      }),
    [subjects, wsTopics, wsBlocks, telemetrySessions, todayDayIndex],
  );

  const matrixItems = useMemo<MatrixCellItem[]>(
    () =>
      cockpit.topicLedger.map((tp) => ({
        id: tp.id,
        label: `${tp.subject} · ${tp.title}`,
        state:
          tp.status === 'REVISED' || tp.status === 'DONE'
            ? 'done'
            : tp.status === 'IN_PROGRESS'
              ? 'now'
              : 'todo',
      })),
    [cockpit.topicLedger],
  );

  const filteredLedger = useMemo(() => {
    return cockpit.topicLedger.filter((tp) => {
      if (ledgerFilter === 'DONE') return tp.status === 'DONE' || tp.status === 'REVISED';
      if (ledgerFilter === 'REVISED') return tp.status === 'REVISED';
      if (ledgerFilter === 'LEFT') return tp.status === 'TODO' || tp.status === 'IN_PROGRESS';
      return true;
    });
  }, [cockpit.topicLedger, ledgerFilter]);

  const handlePickPhoto = async () => {
    setPickingPhoto(true);
    try {
      const res = await pickAndCropAvatarPhoto();
      if (res.status === 'denied') {
        showKuonAlert(
          'Photo permission needed',
          'Allow Photos access in Android Settings to crop your own avatar, or pick one of the built-in avatars below.',
        );
        return;
      }
      if (res.status !== 'ok') return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      updateUserProfile({ avatarKind: 'PHOTO', avatarPhotoUri: res.uri });
    } catch {
      showKuonAlert('Photo unavailable', 'Could not open the photo cropper on this device.');
    } finally {
      setPickingPhoto(false);
    }
  };

  const handleSaveName = () => {
    updateUserProfile({
      displayName: nameDraft.trim() || 'Student',
      subtitle: subDraft.trim(),
    });
    setEditing(false);
    Haptics.selectionAsync().catch(() => undefined);
  };

  const timedLabel =
    cockpit.totalTimedMinutes === 0
      ? '—'
      : cockpit.totalTimedMinutes >= 60
        ? `${(cockpit.totalTimedMinutes / 60).toFixed(1)}h`
        : `${cockpit.totalTimedMinutes}m`;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.hairline }]}>
          <View style={styles.flex1}>
            <Text style={[TYPE.screenTitle, { color: t.fg }]}>PROFILE</Text>
            <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2 }]}>
              {ws?.name ?? 'STUDY PROGRESS'}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityLabel="Close profile"
            style={styles.closeBtn}
          >
            <X size={22} strokeWidth={2} color={t.fg} />
          </Pressable>
        </View>

        <MangaHalftoneBand color={t.actionFill} height={8} rows={2} opacity={0.14} />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {/* Identity & Avatar Section */}
          <View style={[styles.profileBand, { borderBottomColor: t.hairline }]}>
            <UserAvatar profile={userProfile} size={64} />
            <View style={styles.flex1}>
              <Text style={[TYPE.title, { color: t.fg }]}>{userProfile.displayName}</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                {userProfile.subtitle || ws?.name || 'Daily study ledger'}
              </Text>
              {isNursing && colophon.dateNote ? (
                <Text style={[TYPE.label, { color: t.nowText, marginTop: 4, fontSize: 10 }]}>
                  {colophon.dateNote}
                </Text>
              ) : null}
            </View>
            <OutlineButton
              label={editing ? 'Done' : 'Edit'}
              height={40}
              icon={
                editing ? (
                  <Check size={14} strokeWidth={2.4} color={t.fg} />
                ) : (
                  <Edit3 size={14} strokeWidth={2} color={t.fg} />
                )
              }
              onPress={() => {
                if (editing) {
                  handleSaveName();
                } else {
                  setNameDraft(userProfile.displayName);
                  setSubDraft(userProfile.subtitle);
                  setEditing(true);
                }
              }}
            />
          </View>

          {editing ? (
            <View style={[styles.editorBox, { backgroundColor: t.plane, borderBottomColor: t.hairline }]}>
              <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 4 }]}>NAME</Text>
              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder="Your name"
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Your name"
                returnKeyType="next"
                style={[styles.input, { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.bg }]}
              />
              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 10, marginBottom: 4 }]}>
                GOAL / SUBTITLE
              </Text>
              <TextInput
                value={subDraft}
                onChangeText={setSubDraft}
                placeholder="e.g. B.Sc. Nursing Sem III"
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Goal or subtitle"
                returnKeyType="done"
                style={[styles.input, { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.bg }]}
              />

              <View style={styles.photoRow}>
                <OutlineButton
                  label={pickingPhoto ? 'Opening...' : 'Choose & crop photo'}
                  height={44}
                  disabled={pickingPhoto}
                  variant="action"
                  icon={<Camera size={15} strokeWidth={2} color={t.actionText} />}
                  onPress={handlePickPhoto}
                  style={styles.flex1}
                />
                <OutlineButton
                  label="Initials"
                  height={44}
                  onPress={() => updateUserProfile({ avatarKind: 'INITIALS' })}
                />
              </View>

              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 12, marginBottom: 8 }]}>
                EDITORIAL AVATARS
              </Text>
              <View style={styles.presetGrid}>
                {AVATAR_PRESETS.map((p) => {
                  const selected =
                    userProfile.avatarKind === 'PRESET' && userProfile.avatarPresetId === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        updateUserProfile({ avatarKind: 'PRESET', avatarPresetId: p.id });
                      }}
                      style={[
                        styles.presetCell,
                        {
                          borderColor: selected ? t.actionFill : 'transparent',
                        },
                      ]}
                    >
                      <PresetAvatarArt presetId={p.id} size={44} />
                      <Text style={[TYPE.label, { color: selected ? t.actionText : t.inkMuted, fontSize: 10 }]}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <PrimaryButton label="Save profile" onPress={handleSaveName} style={{ marginTop: 12 }} />
            </View>
          ) : null}

          {/* 2x2 Spacious Overall Telemetry Band (zero clipping on 360dp phones) */}
          <View style={[styles.kpiGrid, { borderBottomColor: t.fg }]}>
            <View style={[styles.kpiRow, { borderBottomColor: t.hairline, borderBottomWidth: GRID.ruleHair }]}>
              <KpiCell value={`${cockpit.doneTopics}/${cockpit.totalTopics}`} label="UNITS DONE" color={t.actionText} />
              <KpiCell value={`${cockpit.revisedTopics}`} label="REVISED" color={t.nowText} last />
            </View>
            <View style={styles.kpiRow}>
              <KpiCell value={`${cockpit.doneSubtopics}/${cockpit.totalSubtopics}`} label="SUBTOPICS" color={t.fg} />
              <KpiCell value={timedLabel} label="TIMED STUDY" color={t.fg} last />
            </View>
          </View>

          {/* Subject-by-Subject 3-Tone Visual Breakdown */}
          <SectionRule label={`SUBJECT PROGRESS · ${cockpit.overallPct}%`} topSpacing={18} />
          <View style={styles.legendStrip}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: t.actionFill }]} />
              <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>DONE</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: t.nowFill }]} />
              <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>REVISED</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: t.hairline }]} />
              <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>LEFT</Text>
            </View>
          </View>
          {cockpit.bySubject.map((row) => {
            const doneFrac = row.total > 0 ? Math.min(1, row.done / row.total) : 0;
            const revFrac = row.total > 0 ? Math.min(1, row.revised / row.total) : 0;
            return (
              <View key={row.subject} style={[styles.subRow, { borderBottomColor: t.hairline }]}>
                <View style={styles.subTop}>
                  <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>{row.subject}</Text>
                  <Text style={[TYPE.label, { color: t.inkMuted }]}>
                    {row.done}/{row.total} DONE
                    {row.revised > 0 ? ` · ${row.revised} revised` : ''}
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: t.hairline }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${doneFrac * 100}%`, backgroundColor: t.actionFill },
                    ]}
                  />
                  {revFrac > 0 ? (
                    <View
                      style={[
                        styles.barRev,
                        { width: `${revFrac * 100}%`, backgroundColor: t.nowFill },
                      ]}
                    />
                  ) : null}
                </View>
              </View>
            );
          })}

          {/* Full Syllabus Interactive Skia Matrix */}
          {matrixItems.length > 0 ? (
            <>
              <SectionRule label={`FULL SYLLABUS MAP · ${matrixItems.length} UNITS`} topSpacing={20} />
              <View style={styles.matrixPad}>
                <SkiaMasteryMatrix items={matrixItems} columns={10} cellSize={24} gap={4} />
              </View>
            </>
          ) : null}

          {/* Filterable Complete Tasked Syllabus Ledger */}
          <SectionRule label={`COMPLETE LEDGER (${filteredLedger.length})`} topSpacing={20} />
          <View style={styles.filterWrap}>
            <Segmented
              options={LEDGER_FILTERS}
              value={ledgerFilter}
              onChange={setLedgerFilter}
            />
          </View>
          {filteredLedger.map((item) => {
            const pillColor =
              item.status === 'REVISED'
                ? t.nowText
                : item.status === 'DONE'
                  ? t.actionText
                  : item.status === 'IN_PROGRESS'
                    ? t.fg
                    : t.inkMuted;
            const pillLabel =
              item.status === 'REVISED'
                ? 'REVISED'
                : item.status === 'DONE'
                  ? 'DONE'
                  : item.status === 'IN_PROGRESS'
                    ? `${item.doneSubtopics}/${item.totalSubtopics}`
                    : 'TODO';
            return (
              <View key={item.id} style={[styles.ledgerRow, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex1}>
                  <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10.5 }]}>
                    {item.subject}
                  </Text>
                  <Text style={[TYPE.body, { color: t.fg, marginTop: 1 }]}>
                    {item.title}
                  </Text>
                </View>
                <Text style={[TYPE.label, { color: pillColor }]}>{pillLabel}</Text>
              </View>
            );
          })}

          {/* Subtle Nursing Editorial Colophon */}
          {isNursing ? (
            <View style={styles.colophon}>
              <PandaMicroMark size={13} color={t.inkMuted} />
              <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10, letterSpacing: 1.2 }]}>
                {colophon.serial}
                {colophon.dateNote ? ` · ${colophon.dateNote}` : ''}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function KpiCell({
  value,
  label,
  color,
  last = false,
}: {
  value: string;
  label: string;
  color: string;
  last?: boolean;
}) {
  const t = useTokens();
  return (
    <View
      style={[
        styles.kpiCell,
        !last ? { borderRightWidth: GRID.ruleHair, borderRightColor: t.hairline } : null,
      ]}
    >
      <Text style={[TYPE.numeral, { fontSize: 24, lineHeight: 26, color }]} allowFontScaling={false}>
        {value}
      </Text>
      <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10, marginTop: 2 }]}>{label}</Text>
    </View>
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
  },
  closeBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  scroll: { paddingBottom: 48 },
  profileBand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 18,
    borderBottomWidth: GRID.ruleHair,
  },
  editorBox: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: FONTS.semibold,
    fontSize: 15,
  },
  photoRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  presetCell: {
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderWidth: 2,
    borderRadius: RADIUS.control,
  },
  kpiGrid: {
    borderBottomWidth: GRID.ruleThick,
  },
  kpiRow: {
    flexDirection: 'row',
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
  },
  legendStrip: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
    paddingBottom: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 6,
  },
  subRow: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
  subTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  barTrack: {
    height: 6,
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  barFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  barRev: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: 2.5,
  },
  matrixPad: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
  },
  filterWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  colophon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 28,
  },
});
