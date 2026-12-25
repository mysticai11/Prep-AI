import React, { useEffect } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTokens } from '../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH } from '../theme/tokens';

export function SheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const t = useTokens();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <Pressable style={[styles.backdrop, { backgroundColor: t.scrim }]} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: t.paper,
                borderTopColor: t.rule,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.header, { borderBottomColor: t.line }]}>
              <Text style={[styles.title, { color: t.text }]} numberOfLines={2}>
                {title}
              </Text>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close sheet"
                style={[styles.doneBtn, { borderColor: t.rule }]}
                hitSlop={8}
              >
                <Text style={[styles.doneText, { color: t.text }]}>Close</Text>
              </Pressable>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
            >
              {children}
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: RULE_WIDTH,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: RULE_WIDTH,
    gap: 12,
  },
  title: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 19,
    letterSpacing: -0.4,
    flex: 1,
    flexShrink: 1,
  },
  doneBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: RULE_WIDTH,
    flexShrink: 0,
  },
  doneText: {
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 13,
  },
  body: {
    gap: 14,
    paddingBottom: 12,
  },
});
