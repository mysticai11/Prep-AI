import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Simple 1-screen topic add/rename sheet for Her B.Sc. Nursing syllabus.
 */
export function SimpleTopicEditorSheet() {
  const t = useTokens();
  const visible = useModalHostStore((s) => s.topicEditorVisible);
  const params = useModalHostStore((s) => s.topicEditorParams);
  const closeTopicEditor = useModalHostStore((s) => s.closeTopicEditor);
  const addCustomTopic = useExamStore((s) => s.addCustomTopic);
  const updateTopicDetails = useExamStore((s) => s.updateTopicDetails);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [minsInput, setMinsInput] = useState('45');

  const isEdit = Boolean(params.topicId);

  useEffect(() => {
    if (!visible) return;
    setTitle(params.initialTitle ?? '');
    setSubject(params.initialSubject ?? '');
    setMinsInput(String(params.initialMins ?? 45));
  }, [visible, params.initialTitle, params.initialSubject, params.initialMins]);

  const handleSave = () => {
    const cleanTitle = title.trim();
    const cleanSubject = subject.trim() || 'Nursing';
    const mins = Math.max(15, Math.min(240, parseInt(minsInput, 10) || 45));
    if (!cleanTitle) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    if (params.topicId) {
      const existing = canonicalTopics.find((ct) => ct.id === params.topicId);
      updateTopicDetails({
        topicId: params.topicId,
        title: cleanTitle,
        subject: cleanSubject,
        yieldMarks: existing?.yield_marks ?? 1,
        estHours: Number((mins / 60).toFixed(2)),
      });
    } else {
      addCustomTopic({
        title: cleanTitle,
        subject: cleanSubject,
        yieldMarks: 1,
        estHours: Number((mins / 60).toFixed(2)),
      });
    }
    closeTopicEditor();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={closeTopicEditor}>
      <View style={styles.backdrop}>
        <Pressable style={styles.flex} onPress={closeTopicEditor} accessibilityLabel="Dismiss" />
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: t.bg, borderTopColor: t.fg }]}>
          <View style={[styles.header, { borderBottomColor: t.hairline }]}>
            <Text style={[styles.title, { color: t.fg }]}>
              {isEdit ? 'EDIT TOPIC' : 'ADD TOPIC'}
            </Text>
            <Pressable
              onPress={closeTopicEditor}
              accessibilityRole="button"
              accessibilityLabel="Close topic editor"
              style={styles.closeBtn}
            >
              <X size={20} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>

          <View style={styles.body}>
            <View style={styles.field}>
              <Text style={[styles.label, { color: t.fg }]}>Topic name</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Shock & Nursing Care"
                placeholderTextColor={t.inkMuted}
                returnKeyType="next"
                accessibilityLabel="Topic name"
                style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: t.fg }]}>Subject</Text>
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="e.g. AHN-I"
                placeholderTextColor={t.inkMuted}
                returnKeyType="next"
                accessibilityLabel="Subject name"
                style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: t.fg }]}>Estimated minutes</Text>
              <TextInput
                value={minsInput}
                onChangeText={(txt) => setMinsInput(txt.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                returnKeyType="done"
                maxLength={3}
                accessibilityLabel="Estimated minutes"
                style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
              />
            </View>

            <Pressable
              onPress={handleSave}
              disabled={title.trim().length === 0}
              accessibilityRole="button"
              accessibilityLabel="Save topic"
              style={[
                styles.saveBtn,
                { backgroundColor: t.nowFill, opacity: title.trim().length === 0 ? 0.45 : 1 },
              ]}
            >
              <Text style={[styles.saveText, { color: t.onFill }]}>
                {isEdit ? 'SAVE TOPIC' : 'ADD TOPIC'}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 15, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: { borderTopWidth: GRID.ruleThick },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: GRID.ruleHair,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 20, letterSpacing: 0.5 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 14 },
  field: { gap: 6 },
  label: { ...TYPE.label, fontSize: 12 },
  input: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  saveBtn: {
    marginTop: 4,
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
