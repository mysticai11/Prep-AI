import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS } from '../theme/tokens';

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
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: t.surface, borderColor: t.hairline }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: t.hairline }]} />
          </View>
          <View style={styles.header}>
            <Text style={[styles.title, { color: t.text1 }]} numberOfLines={2}>
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              style={[styles.doneBtn, { backgroundColor: t.subtle }]}
              hitSlop={8}
            >
              <Text style={[styles.doneText, { color: t.text1 }]}>Done</Text>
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
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  handleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 12,
  },
  title: { fontFamily: FONTS.semibold, fontSize: 18, flex: 1, flexShrink: 1 },
  doneBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, flexShrink: 0 },
  doneText: { fontFamily: FONTS.semibold, fontSize: 13 },
  body: { gap: 14, paddingBottom: 12 },
});
