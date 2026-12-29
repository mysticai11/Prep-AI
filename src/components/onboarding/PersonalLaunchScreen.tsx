import React, { useState } from 'react';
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
import { BookOpen, Check, Stethoscope, X } from 'lucide-react-native';
import { MangaFrame, MangaHalftoneBand } from '../manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const DEFAULT_SUBJECT_WEEKDAYS: Record<string, number[]> = {
  Maths: [1, 2, 4, 5],
  Reasoning: [1, 2, 4, 5],
  English: [1, 3, 5],
  'GA & J&K UT': [2, 4, 6],
  Computers: [3, 6],
};

export function PersonalLaunchScreen({
  visible,
  canDismiss,
  onClose,
}: {
  visible: boolean;
  canDismiss: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const activatePersonalHisProfile = useExamStore((s) => s.activatePersonalHisProfile);
  const activatePersonalHerProfile = useExamStore((s) => s.activatePersonalHerProfile);

  const [role, setRole] = useState<'his_competitive' | 'her_nursing'>('his_competitive');
  const [nursingSem, setNursingSem] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8>(3);
  const [nameInput, setNameInput] = useState('');

  const accent = role === 'her_nursing' ? t.nowFill : t.actionFill;

  const handleStart = () => {
    triggerHaptic('success');
    const cleanName = nameInput.trim();
    if (role === 'his_competitive') {
      activatePersonalHisProfile({
        displayName: cleanName || (canDismiss ? undefined : 'My Prep'),
        examDates: {
          jkbank_ba: null,
          jkssb_ja: null,
          jkpsi: null,
          jkp_constable: null,
        },
        subjectWeekdays: DEFAULT_SUBJECT_WEEKDAYS,
        revisionWeekday: 0,
      });
    } else {
      activatePersonalHerProfile({
        displayName: cleanName || (canDismiss ? undefined : ''),
        nursingSemester: nursingSem,
        semesterExamDate: null,
      });
    }
    setNameInput('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={canDismiss ? onClose : undefined}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.titlePlate, { borderBottomColor: t.fg }]}>
            <View style={styles.titleRow}>
              <View style={styles.flex}>
                <Text style={[styles.brand, { color: t.fg }]}>KUON</Text>
                <Text style={[styles.subtitle, { color: t.inkMuted }]}>
                  OFFLINE STUDY LEDGER
                </Text>
              </View>
              {canDismiss ? (
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close setup"
                  style={styles.iconBtn}
                >
                  <X size={22} color={t.fg} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>
          </View>
          <MangaHalftoneBand
            color={accent}
            height={8}
            rows={2}
            pitch={10}
            maxRadius={1.9}
            opacity={0.2}
          />

          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 24) + 12 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.cards}>
              <Text style={[styles.sectionKicker, { color: t.inkMuted }]}>
                SELECT STUDY TRACK
              </Text>
              <MangaFrame
                borderColor={role === 'his_competitive' ? t.actionFill : t.fg}
                tickColor={role === 'his_competitive' ? t.actionFill : t.fg}
                showTicks={role === 'his_competitive'}
                style={{ borderWidth: role === 'his_competitive' ? 2 : 1.5 }}
              >
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    setRole('his_competitive');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: role === 'his_competitive' }}
                  style={[
                    styles.modeCard,
                    {
                      backgroundColor:
                        role === 'his_competitive' ? t.accentSoft : t.bg,
                    },
                  ]}
                >
                  <BookOpen
                    size={22}
                    color={role === 'his_competitive' ? t.actionText : t.fg}
                    strokeWidth={2}
                  />
                  <View style={styles.modeBody}>
                    <Text style={[styles.modeTitle, { color: t.fg }]}>
                      COMPETITIVE PREP
                    </Text>
                    <Text style={[styles.modeSub, { color: t.inkMuted }]}>
                      J&amp;K Bank BA · JKSSB JA · JKP SI · Constable
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.selSquare,
                      {
                        borderColor:
                          role === 'his_competitive' ? t.actionFill : t.controlOutline,
                        backgroundColor:
                          role === 'his_competitive' ? t.actionFill : 'transparent',
                      },
                    ]}
                  >
                    {role === 'his_competitive' ? (
                      <Check size={14} color={t.onFill} strokeWidth={3} />
                    ) : null}
                  </View>
                </Pressable>
              </MangaFrame>

              <MangaFrame
                borderColor={role === 'her_nursing' ? t.nowFill : t.fg}
                tickColor={role === 'her_nursing' ? t.nowFill : t.fg}
                showTicks={role === 'her_nursing'}
                style={{ borderWidth: role === 'her_nursing' ? 2 : 1.5 }}
              >
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    setRole('her_nursing');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: role === 'her_nursing' }}
                  style={[
                    styles.modeCard,
                    {
                      backgroundColor: role === 'her_nursing' ? t.accentSoft : t.bg,
                    },
                  ]}
                >
                  <Stethoscope
                    size={22}
                    color={role === 'her_nursing' ? t.nowText : t.fg}
                    strokeWidth={2}
                  />
                  <View style={styles.modeBody}>
                    <Text style={[styles.modeTitle, { color: t.fg }]}>
                      B.SC. NURSING (SEM {nursingSem})
                    </Text>
                    <Text style={[styles.modeSub, { color: t.inkMuted }]}>
                      INC official subtopics · Manual day plan · Class tests
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.selSquare,
                      {
                        borderColor:
                          role === 'her_nursing' ? t.nowFill : t.controlOutline,
                        backgroundColor:
                          role === 'her_nursing' ? t.nowFill : 'transparent',
                      },
                    ]}
                  >
                    {role === 'her_nursing' ? (
                      <Check size={14} color={t.onFill} strokeWidth={3} />
                    ) : null}
                  </View>
                </Pressable>
              </MangaFrame>

              {role === 'her_nursing' ? (
                <View style={styles.semBlock}>
                  <Text style={[styles.sectionKicker, { color: t.inkMuted }]}>
                    SEMESTER
                  </Text>
                  <View style={styles.semGrid}>
                    {([1, 2, 3, 4, 5, 6, 7, 8] as const).map((sem) => {
                      const sel = nursingSem === sem;
                      return (
                        <Pressable
                          key={sem}
                          onPress={() => {
                            triggerHaptic('selection');
                            setNursingSem(sem);
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: sel }}
                          style={[
                            styles.semCell,
                            {
                              borderColor: sel ? t.nowFill : t.fg,
                              backgroundColor: sel ? t.nowFill : t.plane,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.semText,
                              { color: sel ? t.onFill : t.fg },
                            ]}
                          >
                            SEM {sem}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.sectionKicker, { color: t.inkMuted }]}>
                DISPLAY NAME (OPTIONAL)
              </Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Your name or nickname"
                placeholderTextColor={t.inkMuted}
                returnKeyType="done"
                style={[
                  styles.input,
                  {
                    backgroundColor: t.plane,
                    borderColor: t.fg,
                    color: t.fg,
                  },
                ]}
              />
            </View>

            <Pressable
              onPress={handleStart}
              accessibilityRole="button"
              accessibilityLabel="Open Kuon ledger"
              style={[styles.startBtn, { backgroundColor: accent }]}
            >
              <Text style={[styles.startBtnText, { color: t.onFill }]}>
                OPEN LEDGER →
              </Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  titlePlate: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  iconBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 20,
    gap: 24,
  },
  brand: {
    fontFamily: FONTS.condensed,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: 1.6,
  },
  subtitle: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    marginTop: 2,
  },
  sectionKicker: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  cards: { gap: 12 },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
    minHeight: 80,
  },
  modeBody: { flex: 1, gap: 3 },
  modeTitle: { fontFamily: FONTS.condensed, fontSize: 20, letterSpacing: 0.6 },
  modeSub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  selSquare: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semBlock: { gap: 8, paddingTop: 4 },
  semGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  semCell: {
    width: '23%',
    flexGrow: 1,
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semText: {
    fontFamily: FONTS.condensed,
    fontSize: 15,
    letterSpacing: 0.8,
  },
  fieldGroup: { gap: 8 },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  startBtn: {
    minHeight: 56,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: {
    fontFamily: FONTS.condensed,
    fontSize: 20,
    letterSpacing: 1.4,
  },
});
