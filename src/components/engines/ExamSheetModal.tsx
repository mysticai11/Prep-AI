import React, { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { Check, Share2, X } from 'lucide-react-native';
import { PrimaryButton, Segmented } from '../primitives';
import { MangaFrame, MangaHalftoneBand } from '../manga/MangaPrimitives';
import { PandaMicroMark } from '../profile/AvatarArtwork';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { getNursingSubtleColophon } from '../../core/profile';
import {
  buildExamSheetModel,
  computeStrokeWidthPx,
  formatMinutesShort,
} from '../../core/examSheet';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useExamStore } from '../../stores/useExamStore';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useTokens } from '../../theme/ThemeProvider';
import {
  AMOLED_SWISS,
  FONTS,
  GRID,
  LIGHT_SWISS,
  MIDNIGHT_SWISS,
  RADIUS,
  TYPE,
  type SwissTokens,
} from '../../theme/tokens';

type PaperFinish = 'LIGHT' | 'MIDNIGHT' | 'AMOLED';

const FINISH_OPTIONS: ReadonlyArray<{ value: PaperFinish; label: string }> = [
  { value: 'LIGHT', label: 'LIGHT' },
  { value: 'MIDNIGHT', label: 'MID' },
  { value: 'AMOLED', label: 'OLED' },
];

const TRACK_MAX_WIDTH = 228;

function getFinishTokens(finish: PaperFinish): SwissTokens {
  if (finish === 'MIDNIGHT') return MIDNIGHT_SWISS;
  if (finish === 'AMOLED') return AMOLED_SWISS;
  return LIGHT_SWISS;
}

export function ExamSheetModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const telemetrySessions = useExamStore((s) => s.telemetrySessions);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);

  const defaultFinish: PaperFinish =
    t.mode === 'MIDNIGHT' ? 'MIDNIGHT' : t.mode === 'AMOLED' ? 'AMOLED' : 'LIGHT';
  const [finish, setFinish] = useState<PaperFinish>(defaultFinish);
  const [exporting, setExporting] = useState(false);
  const posterRef = useRef<ComponentRef<typeof View>>(null);

  const pt = getFinishTokens(finish);
  const todayIso = getLogicalStudyDate(Date.now());
  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];

  const model = useMemo(() => {
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const activeTopics = canonicalTopics.filter((ct) => linkIds.has(ct.id) && ct.skipped !== 1);
    const topicsDone = activeTopics.filter((ct) => ct.mastery_status === 'SOLID').length;
    return buildExamSheetModel({
      workspace: ws ?? {
        id: activeWorkspaceId,
        name: 'Kuon Study Plan',
        start_date: todayIso,
        exam_date: null,
      },
      blocks: studyBlocks,
      telemetrySessions,
      topicsDone,
      topicsTotal: activeTopics.length,
      todayDayIndex,
      todayIso,
    });
  }, [
    ws,
    activeWorkspaceId,
    studyBlocks,
    telemetrySessions,
    canonicalTopics,
    workspaceTopics,
    todayDayIndex,
    todayIso,
  ]);

  const handleExportPng = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const image = await makeImageFromView(
        posterRef as unknown as Parameters<typeof makeImageFromView>[0],
      );
      if (!image) {
        showKuonAlert('Export failed', 'Could not capture the Exam Sheet poster. Try again.');
        return;
      }
      const bytes = image.encodeToBytes(ImageFormat.PNG, 100);
      const safeWs = (model.workspaceId || 'kuon').replace(/[^a-z0-9_-]/gi, '');
      const file = new FileSystem.File(
        FileSystem.Paths.cache,
        `kuon-exam-sheet-${safeWs}-${todayIso}.png`,
      );
      await file.write(bytes);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'image/png',
          dialogTitle: 'Save Kuon Exam Sheet',
        });
      } else {
        showKuonAlert('Exam Sheet saved', `Saved offline to:\n${file.uri}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to export PNG offline.';
      showKuonAlert('Export failed', msg);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.flex1}>
            <Text style={[TYPE.screenTitle, { color: t.fg }]}>EXAM SHEET</Text>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>
              OFFLINE POSTER · YOUR REAL SESSIONS
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityLabel="Close exam sheet"
            style={styles.closeBtn}
          >
            <X size={22} strokeWidth={2} color={t.fg} />
          </Pressable>
        </View>

        <View style={[styles.finishBar, { borderBottomColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 6 }]}>
            PAPER FINISH
          </Text>
          <Segmented options={FINISH_OPTIONS} value={finish} onChange={setFinish} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          <MangaFrame borderColor={pt.fg} tickColor={pt.actionFill}>
            <View
              ref={posterRef}
              collapsable={false}
              style={[
                styles.poster,
                {
                  backgroundColor: pt.bg,
                  borderColor: pt.fg,
                },
              ]}
            >
              {/* Masthead */}
              <View style={[styles.posterTopRule, { backgroundColor: pt.actionFill }]} />
              <MangaHalftoneBand color={pt.actionFill} height={12} rows={2} opacity={0.2} />
              <View style={styles.posterMasthead}>
              <View style={styles.mastheadRow}>
                <Text style={[styles.wordmark, { color: pt.fg }]}>KUON</Text>
                <Text style={[TYPE.label, { color: pt.actionText }]}>EXAM SHEET</Text>
              </View>
              <Text style={[TYPE.title, { color: pt.fg, marginTop: 6 }]}>
                {model.workspaceName}
              </Text>
              <Text style={[TYPE.label, { color: pt.inkMuted, marginTop: 2 }]}>
                {model.startDateIso} → {model.endDateIso}
              </Text>
            </View>

            {/* 3-Column Ledger Stats */}
            <View
              style={[
                styles.statsBand,
                { borderTopColor: pt.fg, borderBottomColor: pt.fg, backgroundColor: pt.plane },
              ]}
            >
              <View style={styles.statCell}>
                <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 10 }]}>TIMED</Text>
                <Text style={[TYPE.numeral, styles.statNum, { color: pt.fg }]} allowFontScaling={false}>
                  {formatMinutesShort(model.totalTimedMins)}
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: pt.hairline }]} />
              <View style={styles.statCell}>
                <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 10 }]}>TICKED</Text>
                <Text style={[TYPE.numeral, styles.statNum, { color: pt.fg }]} allowFontScaling={false}>
                  {formatMinutesShort(model.totalTickedMins)}
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: pt.hairline }]} />
              <View style={styles.statCell}>
                <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 10 }]}>INKED</Text>
                <Text style={[TYPE.numeral, styles.statNum, { color: pt.actionText }]} allowFontScaling={false}>
                  {model.activeDaysCount}/{model.days.length}
                </Text>
              </View>
            </View>

            {/* Legend */}
            <View style={[styles.legendRow, { borderBottomColor: pt.hairline }]}>
              <View style={styles.legendItem}>
                <View style={[styles.legendSolid, { backgroundColor: pt.actionFill }]} />
                <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 9.5 }]}>TIMED</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendOutline, { borderColor: pt.actionText }]} />
                <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 9.5 }]}>TICKED</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendBlank, { backgroundColor: pt.hairline }]} />
                <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 9.5 }]}>MISSED</Text>
              </View>
              <View style={styles.legendItem}>
                <Check size={11} strokeWidth={2.6} color={pt.actionText} />
                <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 9.5 }]}>CLEARED</Text>
              </View>
            </View>

            {/* Honest empty notice */}
            {model.totalStudyMins === 0 ? (
              <View style={[styles.emptyBanner, { borderBottomColor: pt.hairline }]}>
                <Text style={[TYPE.label, { color: pt.inkMuted, textAlign: 'center' }]}>
                  NO SESSIONS YET — RUN A TIMER OR TICK A BLOCK TO INK THIS SHEET.
                </Text>
              </View>
            ) : null}

            {/* Day-by-Day Ink Rows */}
            <View style={styles.rowsWrap}>
              {model.days.map((row) => {
                const denom = Math.max(model.maxDayMins, 60);
                return (
                  <View
                    key={row.dayIndex}
                    style={[
                      styles.dayRow,
                      { borderBottomColor: pt.hairline },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayLabel,
                        { color: row.isMissed ? pt.nowText : pt.inkMuted },
                      ]}
                      allowFontScaling={false}
                    >
                      D{String(row.dayIndex).padStart(2, '0')}
                    </Text>

                    <View style={[styles.spineRule, { backgroundColor: pt.fg }]} />

                    <View style={styles.track}>
                      {row.strokes.length > 0 ? (
                        <View style={styles.strokeRun}>
                          {row.strokes.map((st, idx) => {
                            const w = computeStrokeWidthPx(
                              st.mins,
                              denom,
                              TRACK_MAX_WIDTH - Math.max(0, row.strokes.length - 1) * 2,
                            );
                            if (st.kind === 'TIMED') {
                              return (
                                <View
                                  key={`${st.blockId ?? 's'}_${idx}`}
                                  style={[
                                    styles.strokeTimed,
                                    { width: w, backgroundColor: pt.actionFill },
                                  ]}
                                />
                              );
                            }
                            return (
                              <View
                                key={`${st.blockId ?? 'b'}_${idx}`}
                                style={[
                                  styles.strokeTicked,
                                  { width: w, borderColor: pt.actionText },
                                ]}
                              />
                            );
                          })}
                        </View>
                      ) : row.isMissed ? (
                        <View style={[styles.missedHair, { backgroundColor: pt.hairline }]} />
                      ) : null}
                    </View>

                    <View style={styles.rowRight}>
                      {row.isCleared ? (
                        <Check size={11} strokeWidth={2.8} color={pt.actionText} />
                      ) : null}
                      <Text
                        style={[
                          styles.rowMins,
                          { color: row.totalMins > 0 ? pt.fg : pt.inkMuted },
                        ]}
                        allowFontScaling={false}
                      >
                        {row.totalMins > 0 ? `${row.totalMins}m` : '—'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Colophon */}
            <View style={[styles.colophon, { borderTopColor: pt.fg }]}>
              <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 10 }]}>
                SYLLABUS {model.topicsDone}/{model.topicsTotal}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                {isNursingWorkspaceProfile(
                  parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
                ) ? (
                  <>
                    <PandaMicroMark size={11} color={pt.inkMuted} />
                    <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 10 }]}>
                      {getNursingSubtleColophon(todayIso).serial}
                    </Text>
                  </>
                ) : (
                  <Text style={[TYPE.label, { color: pt.inkMuted, fontSize: 10 }]}>
                    KUON · {model.generatedDateIso}
                  </Text>
                )}
              </View>
            </View>
            </View>
          </MangaFrame>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.fg, backgroundColor: t.bg }]}>
          <PrimaryButton
            label={exporting ? 'Exporting...' : 'Export PNG'}
            size="lg"
            disabled={exporting}
            icon={<Share2 size={18} strokeWidth={2.2} color={t.onFill} />}
            onPress={handleExportPng}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleThick,
  },
  closeBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBar: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  scrollBody: {
    padding: GRID.outerMargin,
    paddingBottom: 28,
  },
  poster: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.none,
    overflow: 'hidden',
  },
  posterTopRule: {
    height: 4,
    width: '100%',
  },
  posterMasthead: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  mastheadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wordmark: {
    fontFamily: FONTS.condensed,
    fontSize: 22,
    letterSpacing: 2.2,
  },
  statsBand: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderTopWidth: GRID.ruleThick,
    borderBottomWidth: GRID.ruleThick,
  },
  statCell: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNum: {
    fontSize: 24,
    lineHeight: 26,
    marginTop: 2,
  },
  statDivider: {
    width: GRID.ruleHair,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: GRID.ruleHair,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendSolid: {
    width: 14,
    height: 7,
  },
  legendOutline: {
    width: 14,
    height: 7,
    borderWidth: 1.5,
  },
  legendBlank: {
    width: 14,
    height: 1.5,
  },
  emptyBanner: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  rowsWrap: {
    paddingHorizontal: 10,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dayLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    width: 30,
    letterSpacing: 0.4,
  },
  spineRule: {
    width: 1.5,
    height: '100%',
    marginRight: 8,
  },
  track: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  strokeRun: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  strokeTimed: {
    height: 10,
  },
  strokeTicked: {
    height: 10,
    borderWidth: 1.5,
  },
  missedHair: {
    height: 1,
    width: '18%',
  },
  rowRight: {
    width: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
  },
  rowMins: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
  },
  colophon: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: GRID.ruleThick,
  },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: GRID.ruleThick,
  },
});
