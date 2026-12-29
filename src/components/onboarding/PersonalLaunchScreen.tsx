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
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookOpen, Check, Stethoscope, X } from 'lucide-react-native';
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
        displayName: cleanName || (canDismiss ? undefined : 'Motu Panda'),
        nursingSemester: nursingSem,
        semesterExamDate: null,
      });
    }
    setNameInput('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={canDismiss ? onClose : undefined}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.topBar}>
            <View style={styles.iconSpacer} />
            {canDismiss ? (
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close setup"
                style={styles.iconBtn}
              >
                <X size={20} color={t.inkSecondary} strokeWidth={1.8} />
              </Pressable>
            ) : (
              <View style={styles.iconSpacer} />
            )}
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.hero}>
              <Text style={[styles.brand, { color: t.inkPrimary }]}>Kuon</Text>
              <Text style={[styles.subtitle, { color: t.inkSecondary }]}>
                Calm offline study planner
              </Text>
            </View>

            <View style={styles.cards}>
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
                    backgroundColor: role === 'his_competitive' ? t.accentSoft : t.bgSurface,
                    borderColor: role === 'his_competitive' ? t.actionFill : t.borderHairline,
                  },
                ]}
              >
                <BookOpen
                  size={20}
                  color={role === 'his_competitive' ? t.actionText : t.inkSecondary}
                  strokeWidth={1.8}
                />
                <View style={styles.modeBody}>
                  <Text style={[styles.modeTitle, { color: t.inkPrimary }]}>
                    Competitive Prep
                  </Text>
                  <Text style={[styles.modeSub, { color: t.inkSecondary }]}>
                    J&amp;K Bank BA · JKSSB JA · JKP SI · Constable
                  </Text>
                </View>
                {role === 'his_competitive' ? (
                  <View style={[styles.selDot, { backgroundColor: t.actionFill }]}>
                    <Check size={12} color={t.onFill} strokeWidth={2.8} />
                  </View>
                ) : null}
              </Pressable>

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
                    backgroundColor: role === 'her_nursing' ? t.accentSoft : t.bgSurface,
                    borderColor: role === 'her_nursing' ? t.nowFill : t.borderHairline,
                  },
                ]}
              >
                <Stethoscope
                  size={20}
                  color={role === 'her_nursing' ? t.nowText : t.inkSecondary}
                  strokeWidth={1.8}
                />
                <View style={styles.modeBody}>
                  <Text style={[styles.modeTitle, { color: t.inkPrimary }]}>
                    B.Sc. Nursing (Sem {nursingSem})
                  </Text>
                  <Text style={[styles.modeSub, { color: t.inkSecondary }]}>
                    INC official subtopics · Manual day plan · Class tests
                  </Text>
                </View>
                {role === 'her_nursing' ? (
                  <View style={[styles.selDot, { backgroundColor: t.nowFill }]}>
                    <Check size={12} color={t.onFill} strokeWidth={2.8} />
                  </View>
                ) : null}
              </Pressable>

              {role === 'her_nursing' ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ flexDirection: 'row', gap: 6, paddingTop: 2 }}
                >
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
                        style={{
                          minHeight: 40,
                          paddingHorizontal: 12,
                          borderWidth: 1.5,
                          borderColor: sel ? t.nowFill : t.borderHairline,
                          backgroundColor: sel ? t.nowFill : t.bgSurface,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: FONTS.bold,
                            fontSize: 12,
                            color: sel ? t.onFill : t.inkPrimary,
                          }}
                        >
                          SEM {sem}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: t.inkSecondary }]}>Display name</Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder={role === 'her_nursing' ? 'Motu Panda' : 'Your name'}
                placeholderTextColor={t.inkSecondary}
                returnKeyType="done"
                style={[
                  styles.input,
                  {
                    backgroundColor: t.bgSurface,
                    borderColor: t.borderHairline,
                    color: t.inkPrimary,
                  },
                ]}
              />
            </View>

            <Pressable
              onPress={handleStart}
              accessibilityRole="button"
              accessibilityLabel="Start Kuon"
              style={[styles.startBtn, { backgroundColor: accent }]}
            >
              <Text style={[styles.startBtnText, { color: t.onFill }]}>Start</Text>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    minHeight: 48,
  },
  iconSpacer: { width: 44, height: 44 },
  iconBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 24,
  },
  hero: { gap: 4 },
  brand: { fontFamily: FONTS.bold, fontSize: 36, lineHeight: 42, letterSpacing: -0.6 },
  subtitle: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22 },
  cards: { gap: 12 },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 12,
    minHeight: 76,
  },
  modeBody: { flex: 1, gap: 2 },
  modeTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22 },
  modeSub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  selDot: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldGroup: { gap: 8 },
  label: { fontFamily: FONTS.medium, fontSize: 13 },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  startBtn: {
    minHeight: 52,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: { fontFamily: FONTS.semibold, fontSize: 16 },
});
