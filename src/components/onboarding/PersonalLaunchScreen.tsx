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
import { X } from 'lucide-react-native';
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
import { LivingDeskHero } from '../book/LivingDeskHero';
import { MangaHandTick } from '../manga/MangaHandTick';
import { triggerHaptic } from '../../core/native/haptics';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const DEFAULT_SUBJECT_WEEKDAYS: Record<string, number[]> = {
  Maths: [1, 2, 4, 5],
  Reasoning: [1, 2, 4, 5],
  English: [1, 3, 5],
  'GA & J&K UT': [2, 4, 6],
  Computers: [3, 6],
};

/**
 * From-scratch Desk & Notebook Cover Picker (first launch).
 * Shows both living study desk previews side by side on flat bound-book paper.
 */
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

  const accentFill = role === 'her_nursing' ? t.nowFill : t.actionFill;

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
        <BoundBookShell>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.flex}>
                <Text style={[styles.brand, { color: t.fg }]}>KUON</Text>
                <Text style={[styles.subtitle, { color: t.inkMuted }]}>
                  Choose your study desk &amp; notebook
                </Text>
              </View>
              {canDismiss ? (
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close setup"
                  style={styles.closeBtn}
                >
                  <X size={22} color={t.fg} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: Math.max(insets.bottom, 24) + 12 },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              {/* His Book Cover */}
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setRole('his_competitive');
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: role === 'his_competitive' }}
                style={[
                  styles.coverPanel,
                  {
                    borderColor: role === 'his_competitive' ? t.actionFill : t.hairline,
                    borderWidth: role === 'his_competitive' ? 2 : 1,
                    backgroundColor: role === 'his_competitive' ? t.accentSoft : t.bg,
                  },
                ]}
              >
                <LivingDeskHero
                  isHer={false}
                  stage={role === 'his_competitive' ? 'ACTIVE' : 'QUIET'}
                  compact
                  subtitle="Himalayan Twilight Desk · Cobalt Ink"
                />
                <View style={styles.coverFoot}>
                  <View style={styles.flex}>
                    <Text style={[styles.coverTitle, { color: t.fg }]}>
                      Competitive Exams
                    </Text>
                    <Text style={[styles.coverMeta, { color: t.inkMuted }]}>
                      J&amp;K Bank BA · JKSSB JA · JKP SI · Constable
                    </Text>
                  </View>
                  <MangaHandTick
                    checked={role === 'his_competitive'}
                    tone="action"
                    size={24}
                    accessibilityLabel="Select Competitive Exams notebook"
                    onPress={() => {
                      triggerHaptic('selection');
                      setRole('his_competitive');
                    }}
                  />
                </View>
              </Pressable>

              {/* Her Book Cover */}
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setRole('her_nursing');
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: role === 'her_nursing' }}
                style={[
                  styles.coverPanel,
                  {
                    borderColor: role === 'her_nursing' ? t.nowFill : t.hairline,
                    borderWidth: role === 'her_nursing' ? 2 : 1,
                    backgroundColor: role === 'her_nursing' ? t.accentSoft : t.bg,
                  },
                ]}
              >
                <LivingDeskHero
                  isHer
                  stage={role === 'her_nursing' ? 'ACTIVE' : 'QUIET'}
                  compact
                  subtitle="Sunlit Sakura Desk · Rose Washi"
                />
                <View style={styles.coverFoot}>
                  <View style={styles.flex}>
                    <Text style={[styles.coverTitle, { color: t.fg }]}>
                      B.Sc. Nursing (Sem {nursingSem})
                    </Text>
                    <Text style={[styles.coverMeta, { color: t.inkMuted }]}>
                      Official INC syllabus · Calm plan · Class tests
                    </Text>
                  </View>
                  <MangaHandTick
                    checked={role === 'her_nursing'}
                    tone="now"
                    size={24}
                    accessibilityLabel="Select B.Sc. Nursing notebook"
                    onPress={() => {
                      triggerHaptic('selection');
                      setRole('her_nursing');
                    }}
                  />
                </View>
              </Pressable>

              {role === 'her_nursing' ? (
                <View>
                  <BoundSectionRule label="Semester" style={styles.innerRule} />
                  <View style={styles.semRow}>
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
                              borderColor: sel ? t.nowFill : t.hairline,
                              backgroundColor: sel ? t.nowFill : 'transparent',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.semText,
                              { color: sel ? t.onFill : t.fg },
                            ]}
                          >
                            {sem}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <View>
                <BoundSectionRule label="Name on cover (optional)" style={styles.innerRule} />
                <TextInput
                  value={nameInput}
                  onChangeText={setNameInput}
                  placeholder="How should Kuon greet you?"
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="done"
                  style={[
                    styles.input,
                    { color: t.fg, borderBottomColor: t.fg },
                  ]}
                />
              </View>

              <Pressable
                onPress={handleStart}
                accessibilityRole="button"
                accessibilityLabel="Open my book"
                style={[styles.startBtn, { backgroundColor: accentFill }]}
              >
                <Text style={[styles.startBtnText, { color: t.onFill }]}>
                  Open my book
                </Text>
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </BoundBookShell>
      </SafeAreaView>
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
    paddingLeft: 22,
    paddingRight: 10,
    paddingVertical: 14,
    borderBottomWidth: 2,
    gap: 8,
  },
  brand: {
    fontFamily: FONTS.condensed,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: 3,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingLeft: 20,
    paddingRight: GRID.outerMargin,
    paddingTop: 16,
    gap: 16,
  },
  coverPanel: {
    overflow: 'hidden',
  },
  coverFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  coverTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    lineHeight: 21,
  },
  coverMeta: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
  },
  innerRule: {
    paddingHorizontal: 0,
    paddingTop: 4,
  },
  semRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: 'transparent',
    paddingTop: 10,
    gap: 6,
  },
  semCell: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 2,
    borderBottomWidth: 1.5,
    fontFamily: FONTS.medium,
    fontSize: 16,
  },
  startBtn: {
    marginTop: 6,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    letterSpacing: 0.6,
  },
});
