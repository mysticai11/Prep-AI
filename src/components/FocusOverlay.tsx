import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { OmrBubble } from './OmrBubble';
import { PressableScale } from './PressableScale';
import { StudioCard } from './StudioCard';
import { formatClockHms, getLogicalStudyDate } from '../core/time/studyDate';
import { useCoreStore } from '../stores/useCoreStore';
import { useLogsStore } from '../stores/useLogsStore';
import { useTimerStore } from '../stores/useTimerStore';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, TYPE } from '../theme/tokens';

function KeepAwakeActive() {
  useKeepAwake();
  return null;
}

export function FocusOverlay() {
  const t = useTokens();
  const isOpen = useTimerStore((s) => s.isFocusOpen);
  const status = useTimerStore((s) => s.status);
  const mode = useTimerStore((s) => s.mode);
  const activeTitle = useTimerStore((s) => s.activeTitle);
  const activeSubject = useTimerStore((s) => s.activeSubject);
  const activeTaskId = useTimerStore((s) => s.activeTaskId);
  const activeSectionId = useTimerStore((s) => s.activeSectionId);
  const runawayMins = useTimerStore((s) => s.runawayMinutesPending);

  const pauseSession = useTimerStore((s) => s.pauseSession);
  const resumeSession = useTimerStore((s) => s.resumeSession);
  const toggleMode = useTimerStore((s) => s.toggleMode);
  const reset90sSumTimer = useTimerStore((s) => s.reset90sSumTimer);
  const setFocusOpen = useTimerStore((s) => s.setFocusOpen);
  const finishAndGetSeconds = useTimerStore((s) => s.finishAndGetSeconds);
  const resolveRunaway = useTimerStore((s) => s.resolveRunaway);
  const getElapsedSeconds = useTimerStore((s) => s.getElapsedSeconds);
  const getSum90Remaining = useTimerStore((s) => s.getSum90Remaining);

  const activeProfileId = useCoreStore((s) => s.activeProfileId);
  const tasks = useCoreStore((s) => s.tasks);
  const canonicalTopics = useCoreStore((s) => s.canonicalTopics);
  const toggleSubtopic = useCoreStore((s) => s.toggleSubtopic);
  const addTaskLoggedMinutes = useCoreStore((s) => s.addTaskLoggedMinutes);
  const logStudySession = useLogsStore((s) => s.logStudySession);

  const [, setTick] = useState(0);
  const today = useMemo(() => getLogicalStudyDate(), []);

  useEffect(() => {
    if (!isOpen || status !== 'RUNNING') return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [isOpen, status]);

  const activeTask = useMemo(
    () => (activeTaskId ? tasks.find((tk) => tk.id === activeTaskId) : undefined),
    [activeTaskId, tasks],
  );

  const linkedTopics = useMemo(() => {
    if (!activeTask?.topicIds?.length) return [];
    return activeTask.topicIds
      .map((id) => canonicalTopics[id])
      .filter((topic): topic is NonNullable<typeof topic> => Boolean(topic));
  }, [activeTask, canonicalTopics]);

  const elapsedSec = getElapsedSeconds();
  const sum90Rem = getSum90Remaining();
  const sumM = String(Math.floor(sum90Rem / 60)).padStart(2, '0');
  const sumS = String(sum90Rem % 60).padStart(2, '0');

  useEffect(() => {
    if (isOpen && status === 'RUNNING' && sum90Rem === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    }
  }, [isOpen, status, sum90Rem]);

  const handleFinish = () => {
    const totalSec = finishAndGetSeconds();
    const mins = Math.max(1, Math.round(totalSec / 60));
    logStudySession({
      profileId: activeProfileId,
      studyDate: getLogicalStudyDate(),
      sectionId: activeSectionId ?? undefined,
      taskId: activeTaskId ?? undefined,
      startedAtMs: Date.now() - totalSec * 1000,
      endedAtMs: Date.now(),
      durationSeconds: totalSec,
    });
    if (activeTaskId) addTaskLoggedMinutes(activeTaskId, mins);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };

  return (
    <Modal visible={isOpen} animationType="slide" onRequestClose={() => setFocusOpen(false)}>
      {isOpen ? <KeepAwakeActive /> : null}
      <SafeAreaView style={[styles.root, { backgroundColor: t.canvas }]}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              toggleMode();
            }}
            style={[styles.modePill, { backgroundColor: t.subtle }]}
          >
            <Text style={[styles.modePillText, { color: t.text2 }]}>
              {mode === 'EXAM_80M' ? 'Study timer' : '80m Exam Timer'}
            </Text>
          </Pressable>
          <Pressable onPress={() => setFocusOpen(false)} style={styles.minBtn} hitSlop={8}>
            <Text style={[styles.minText, { color: t.muted }]}>Minimize</Text>
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollBody}
        >
          <View style={styles.titleBlock}>
            <Text style={[TYPE.sectionLabel, { color: t.muted }]}>
              {mode === 'EXAM_80M' ? 'Exam-hall order' : activeSubject}
            </Text>
            <Text style={[styles.title, { color: t.text1 }]}>
              {mode === 'EXAM_80M' ? '80-min OMR Section Pacer' : activeTitle}
            </Text>
          </View>

          <StudioCard style={styles.clockCard}>
            <Text style={[styles.clockText, { color: t.studioText }]}>
              {formatClockHms(elapsedSec)}
            </Text>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                reset90sSumTimer();
              }}
              style={[
                styles.sum90Btn,
                { backgroundColor: t.subtle, borderColor: t.hairline },
              ]}
            >
              <Text style={[styles.sum90Text, { color: sum90Rem <= 15 ? t.danger : t.text2 }]}>
                Skip slow Q: {sumM}:{sumS}
              </Text>
              <Text style={[styles.resetChipText, { color: t.accent }]}>Reset 90s</Text>
            </Pressable>
          </StudioCard>

          {mode === 'EXAM_80M' ? (
            <View style={styles.pacerSection}>
              <View style={styles.pacerLabels}>
                <Text style={[styles.pacerLbl, { color: t.muted }]}>Comp 15m</Text>
                <Text style={[styles.pacerLbl, { color: t.muted }]}>Eng 15m</Text>
                <Text style={[styles.pacerLbl, { color: t.muted }]}>GK 15m</Text>
                <Text style={[styles.pacerLbl, { color: t.accent, fontFamily: FONTS.semibold }]}>
                  Maths 30m
                </Text>
                <Text style={[styles.pacerLbl, { color: t.muted }]}>Check 5m</Text>
              </View>
              <View style={[styles.pacerTrack, { backgroundColor: t.subtle }]}>
                <View style={{ flex: 15, backgroundColor: t.charts.comp }} />
                <View style={{ flex: 15, backgroundColor: t.charts.eng }} />
                <View style={{ flex: 15, backgroundColor: t.charts.gk }} />
                <View style={{ flex: 30, backgroundColor: t.charts.math, opacity: 0.7 }} />
                <View style={{ flex: 5, backgroundColor: t.muted, opacity: 0.4 }} />
              </View>
              <Text style={[styles.pacerNote, { color: t.text2 }]}>
                Bubble OMR section-by-section. Skip any sum stuck past 90 seconds.
              </Text>
            </View>
          ) : null}

          {linkedTopics.length > 0 ? (
            <View style={styles.subtopicSection}>
              <Text style={[TYPE.sectionLabel, { color: t.muted }]}>
                Sub-topics in this block
              </Text>
              <View>
                {linkedTopics.map((topic) =>
                  topic.subtopics.map((sub, idx) => {
                    const checked = (topic.completedSubtopics ?? []).includes(sub);
                    return (
                      <View
                        key={`${topic.id}_${sub}`}
                        style={[
                          styles.subRow,
                          idx > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: t.hairline,
                          },
                        ]}
                      >
                        <OmrBubble
                          checked={checked}
                          onToggle={() =>
                            toggleSubtopic(
                              topic.id,
                              sub,
                              today,
                              activeSectionId ?? 'sec_jkssb_comp',
                            )
                          }
                          accessibilityLabel={`Mark sub-topic ${sub} complete`}
                        />
                        <Pressable
                          onPress={() =>
                            toggleSubtopic(
                              topic.id,
                              sub,
                              today,
                              activeSectionId ?? 'sec_jkssb_comp',
                            )
                          }
                          style={styles.flex1}
                        >
                          <Text
                            style={[
                              styles.subText,
                              { color: checked ? t.muted : t.text1 },
                              checked && styles.strike,
                            ]}
                          >
                            {sub}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  }),
                )}
              </View>
            </View>
          ) : null}

          {runawayMins !== null ? (
            <View
              style={[
                styles.runawayBox,
                { borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.warn },
              ]}
            >
              <Text style={[styles.runawayTitle, { color: t.warn }]}>
                Timer ran for {runawayMins} min while away
              </Text>
              <Text style={[styles.runawaySub, { color: t.text2 }]}>
                Cap this session so your daily study logs stay accurate?
              </Text>
              <View style={styles.rowBtns}>
                <Pressable
                  onPress={() => {
                    const mins = resolveRunaway('CAP_90');
                    if (activeTaskId && mins > 0) addTaskLoggedMinutes(activeTaskId, mins);
                  }}
                  style={[styles.smallBtn, { backgroundColor: t.btnBg }]}
                >
                  <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 13 }}>
                    Cap at 90m
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => resolveRunaway('DISCARD')}
                  style={[styles.smallBtn, { backgroundColor: t.subtle }]}
                >
                  <Text style={{ color: t.danger, fontFamily: FONTS.medium, fontSize: 13 }}>
                    Discard
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <PressableScale
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
              if (status === 'RUNNING') pauseSession();
              else resumeSession();
            }}
            style={[styles.footerBtn, { backgroundColor: t.subtle }]}
          >
            <Text style={[styles.footerBtnText, { color: t.text1 }]}>
              {status === 'RUNNING' ? 'Pause' : 'Resume'}
            </Text>
          </PressableScale>
          <PressableScale
            onPress={handleFinish}
            style={[styles.footerBtn, { backgroundColor: t.btnBg }]}
          >
            <Text style={[styles.footerBtnText, { color: t.btnFg }]}>Finish & save</Text>
          </PressableScale>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 20, paddingVertical: 12, justifyContent: 'space-between' },
  flex1: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  modePill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  modePillText: { fontFamily: FONTS.medium, fontSize: 13 },
  minBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  minText: { fontFamily: FONTS.medium, fontSize: 13 },
  scrollBody: { paddingVertical: 16, gap: 22 },
  titleBlock: { alignItems: 'center', gap: 6 },
  title: { fontFamily: FONTS.semibold, fontSize: 20, textAlign: 'center', lineHeight: 26 },
  clockCard: { width: '100%', alignItems: 'center' },
  clockText: {
    fontFamily: FONTS.monoMedium,
    fontVariant: ['tabular-nums'],
    fontSize: 44,
    letterSpacing: -1.2,
    textAlign: 'center',
    marginBottom: 16,
  },
  sum90Btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sum90Text: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 13 },
  resetChipText: { fontFamily: FONTS.semibold, fontSize: 12 },
  pacerSection: { gap: 8 },
  pacerLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  pacerLbl: { fontFamily: FONTS.regular, fontSize: 11 },
  pacerTrack: { height: 6, borderRadius: 3, overflow: 'hidden', flexDirection: 'row', gap: 2 },
  pacerNote: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  subtopicSection: { gap: 8 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  subText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  strike: { textDecorationLine: 'line-through' },
  runawayBox: { paddingTop: 14, gap: 8 },
  runawayTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  runawaySub: { fontFamily: FONTS.regular, fontSize: 13 },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  smallBtn: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: 10, paddingTop: 8, paddingBottom: 4 },
  footerBtn: { flex: 1, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  footerBtnText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
