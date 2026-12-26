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
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTokens } from '../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../theme/tokens';

/**
 * Shared flat 0dp-radius Swiss bottom sheet wrapper (1.5dp top rule, 48dp close target).
 * Unifies SubjectEditors, SyllabusImportModal, GlobalSearchModal, and TypingLabModal.
 */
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
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <Pressable style={[styles.backdrop, { backgroundColor: t.scrim }]} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: t.bg,
                borderTopColor: t.fg,
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.header, { borderBottomColor: t.hairline }]}>
              <Text
                style={[
                  TYPE.screenTitle,
                  { color: t.fg, fontSize: 24, lineHeight: 28, flex: 1, flexShrink: 1 },
                ]}
              >
                {title}
              </Text>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close sheet"
                style={styles.closeBtn}
                hitSlop={8}
              >
                <X size={22} strokeWidth={2} color={t.fg} />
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
    maxHeight: '88%',
    borderRadius: RADIUS.none,
    borderTopWidth: GRID.ruleThick,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 12,
  },
  closeBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
    flexShrink: 0,
  },
  body: {
    gap: 12,
    paddingBottom: 12,
  },
});
