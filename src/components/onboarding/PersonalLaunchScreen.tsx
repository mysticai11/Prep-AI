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
import { TactilePressable } from '../primitives/TactilePressable';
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
          <View style={styles.topBar}>
            <View style={styles.spacer} />
            {canDismiss ? (
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close setup"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={1.9} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 28) + 12 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.hero}>
              <Text style={[styles.brand, { color: t.fg }]}>Welcome to Kuon</Text>
              <Text style={[styles.subtitle, { color: t.inkMuted }]}>
                A calm, offline study notebook. Pick your track to begin.
              </Text>
            </View>

            <View style={styles.cards}>
              <TactilePressable
                haptic="selection"
                onPress={() => setRole('his_competitive')}
                accessibilityRole="radio"
                accessibilityState={{ selected: role === 'his_competitive' }}
                style={[
                  styles.modeCard,
                  {
                    backgroundColor: role === 'his_competitive' ? t.accentSoft : t.plane,
                    borderColor: role === 'his_competitive' ? t.actionFill : t.hairline,
                  },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: t.wash }]}>
                  <BookOpen
                    size={20}
                    color={role === 'his_competitive' ? t.actionText : t.fg}
                    strokeWidth={1.9}
                  />
                </View>
                <View style={styles.modeBody}>
                  <Text style={[styles.modeTitle, { color: t.fg }]}>
                    Competitive Exams
                  </Text>
                  <Text style={[styles.modeSub, { color: t.inkMuted }]}>
                    J&amp;K Bank BA · JKSSB JA · JKP SI · Constable
                  </Text>
                </View>
                {role === 'his_competitive' ? (
                  <View style={[styles.selCircle, { backgroundColor: t.actionFill }]}>
                    <Check size={14} color={t.onFill} strokeWidth={2.6} />
                  </View>
                ) : (
                  <View style={[styles.unselCircle, { borderColor: t.controlOutline }]} />
                )}
              </TactilePressable>

              <TactilePressable
                haptic="selection"
                onPress={() => setRole('her_nursing')}
                accessibilityRole="radio"
                accessibilityState={{ selected: role === 'her_nursing' }}
                style={[
                  styles.modeCard,
                  {
                    backgroundColor: role === 'her_nursing' ? t.accentSoft : t.plane,
                    borderColor: role === 'her_nursing' ? t.nowFill : t.hairline,
                  },
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: t.wash }]}>
                  <Stethoscope
                    size={20}
                    color={role === 'her_nursing' ? t.nowText : t.fg}
                    strokeWidth={1.9}
                  />
                </View>
                <View style={styles.modeBody}>
                  <Text style={[styles.modeTitle, { color: t.fg }]}>
                    B.Sc. Nursing (Sem {nursingSem})
                  </Text>
                  <Text style={[styles.modeSub, { color: t.inkMuted }]}>
                    Full INC syllabus · Calm daily plan · Class tests
                  </Text>
                </View>
                {role === 'her_nursing' ? (
                  <View style={[styles.selCircle, { backgroundColor: t.nowFill }]}>
                    <Check size={14} color={t.onFill} strokeWidth={2.6} />
                  </View>
                ) : (
                  <View style={[styles.unselCircle, { borderColor: t.controlOutline }]} />
                )}
              </TactilePressable>

              {role === 'her_nursing' ? (
                <View style={styles.semBlock}>
                  <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>
                    Choose your semester
                  </Text>
                  <View style={styles.semGrid}>
                    {([1, 2, 3, 4, 5, 6, 7, 8] as const).map((sem) => {
                      const sel = nursingSem === sem;
                      return (
                        <TactilePressable
                          key={sem}
                          haptic="selection"
                          onPress={() => setNursingSem(sem)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: sel }}
                          style={[
                            styles.semCell,
                            {
                              borderColor: sel ? t.nowFill : t.hairline,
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
                            Sem {sem}
                          </Text>
                        </TactilePressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>
                Your name (optional)
              </Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="How should Kuon greet you?"
                placeholderTextColor={t.inkMuted}
                returnKeyType="done"
                style={[
                  styles.input,
                  {
                    backgroundColor: t.plane,
                    borderColor: t.hairline,
                    color: t.fg,
                  },
                ]}
              />
            </View>

            <TactilePressable
              onPress={handleStart}
              accessibilityRole="button"
              accessibilityLabel="Get started with Kuon"
              style={[styles.startBtn, { backgroundColor: accent }]}
            >
              <Text style={[styles.startBtnText, { color: t.onFill }]}>
                Get started
              </Text>
            </TactilePressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    minHeight: 48,
  },
  spacer: { width: 44, height: 44 },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 26,
  },
  hero: { gap: 6 },
  brand: {
    fontFamily: FONTS.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  cards: { gap: 12 },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    gap: 14,
    minHeight: 80,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBody: { flex: 1, gap: 2 },
  modeTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22 },
  modeSub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  selCircle: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unselCircle: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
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
    minHeight: 46,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
  },
  fieldGroup: { gap: 8 },
  fieldLabel: {
    fontFamily: FONTS.medium,
    fontSize: 13,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  startBtn: {
    minHeight: 54,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: {
    fontFamily: FONTS.semibold,
    fontSize: 16,
  },
});
