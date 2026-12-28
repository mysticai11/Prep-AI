import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import type { DbWorkspaceRow } from '../../db/repository';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';

export function WorkspaceSwitcherSheet({
  visible,
  isProfileLocked,
  activeWorkspaceId,
  customWorkspaces,
  starterWorkspaces,
  onSelectWorkspace,
  onActivateNursing,
  onDeleteWorkspace,
  onOpenImport,
  onOpenSetupWizard,
  onCreateBlank,
  onClose,
}: {
  visible: boolean;
  isProfileLocked: boolean;
  activeWorkspaceId: string;
  customWorkspaces: readonly DbWorkspaceRow[];
  starterWorkspaces: readonly DbWorkspaceRow[];
  onSelectWorkspace: (workspaceId: string) => void;
  onActivateNursing: () => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onOpenImport: () => void;
  onOpenSetupWizard: () => void;
  onCreateBlank: (name: string) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const [showTemplates, setShowTemplates] = useState(false);
  const [newBlankName, setNewBlankName] = useState('');

  const submitBlank = () => {
    const clean = newBlankName.trim();
    if (!clean) return;
    onCreateBlank(clean);
    setNewBlankName('');
    onClose();
  };

  return (
    <Sheet visible={visible} title="Plans" onClose={onClose}>
      <ScrollView contentContainerStyle={styles.sheetBody}>
        {isProfileLocked ? (
          <View
            style={{
              borderWidth: GRID.ruleHair,
              borderColor: t.controlOutline,
              backgroundColor: t.plane,
              padding: 12,
              gap: 6,
            }}
          >
            <Text style={[TYPE.label, { color: t.actionText }]}>
              Profile locked
            </Text>
            <Text style={[TYPE.meta, { color: t.fg }]}>
              Only your selected exams stay visible. Edit anytime in Settings.
            </Text>
            <OutlineButton
              label="Edit my exam profile"
              variant="action"
              onPress={() => {
                onClose();
                onOpenSetupWizard();
              }}
            />
          </View>
        ) : (
          <>
            <PrimaryButton
              label="Import Word or text file"
              icon={<Upload size={16} strokeWidth={2} color={t.onFill} />}
              onPress={() => {
                onClose();
                onOpenImport();
              }}
            />

            <PrimaryButton
              label="New study plan (wizard)"
              icon={<Plus size={16} strokeWidth={2.4} color={t.onFill} />}
              onPress={() => {
                onClose();
                onOpenSetupWizard();
              }}
            />

            <View style={styles.inlineCreate}>
              <TextInput
                value={newBlankName}
                onChangeText={setNewBlankName}
                placeholder="New blank syllabus name"
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="New blank syllabus name"
                returnKeyType="done"
                onSubmitEditing={submitBlank}
                style={[
                  styles.input,
                  {
                    borderColor: t.controlOutline,
                    color: t.fg,
                    backgroundColor: t.plane,
                  },
                ]}
              />
              <OutlineButton label="Add" height={48} onPress={submitBlank} />
            </View>
          </>
        )}

        {customWorkspaces.length > 0 ? (
          <View>
            <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 6 }]}>
              Custom
            </Text>
            {customWorkspaces.map((w) => {
              const active = w.id === activeWorkspaceId;
              return (
                <View
                  key={w.id}
                  style={[
                    styles.wsRow,
                    {
                      borderBottomColor: t.hairline,
                      backgroundColor: active ? t.plane : t.bg,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      onSelectWorkspace(w.id);
                      onClose();
                    }}
                    style={styles.wsRowMain}
                  >
                    <ShieldCheck
                      size={16}
                      strokeWidth={2}
                      color={t.actionText}
                    />
                    <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>
                      {w.name}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      showKuonAlert(
                        'Delete syllabus',
                        `Remove "${w.name}" and its scheduled blocks?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () => onDeleteWorkspace(w.id),
                          },
                        ],
                      )
                    }
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${w.name}`}
                    style={styles.iconHit}
                  >
                    <Trash2 size={18} strokeWidth={1.8} color={t.nowText} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}

        {!isProfileLocked ? (
          <Pressable
            onPress={() => {
              onActivateNursing();
              onClose();
            }}
            style={[
              styles.wsRow,
              {
                borderBottomColor: t.hairline,
                backgroundColor:
                  activeWorkspaceId === 'bsc_nursing_inc' ? t.plane : t.bg,
              },
            ]}
          >
            <ShieldCheck size={15} strokeWidth={2} color={t.nowText} />
            <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>
              B.Sc. Nursing (INC / JU · Sem III)
            </Text>
            <Text style={[TYPE.label, { color: t.nowText }]}>All 8 sems</Text>
          </Pressable>
        ) : null}

        {!isProfileLocked ? (
          <Pressable
            onPress={() => setShowTemplates((v) => !v)}
            style={styles.templatesToggle}
          >
            <Text style={[TYPE.label, { color: t.inkMuted }]}>
              Starter templates ({starterWorkspaces.length})
            </Text>
            {showTemplates ? (
              <ChevronUp size={16} strokeWidth={2} color={t.inkMuted} />
            ) : (
              <ChevronDown size={16} strokeWidth={2} color={t.inkMuted} />
            )}
          </Pressable>
        ) : null}

        {showTemplates
          ? starterWorkspaces.map((w) => {
              const active = w.id === activeWorkspaceId;
              const verified = Boolean(w.verified_at);
              return (
                <Pressable
                  key={w.id}
                  onPress={() => {
                    onSelectWorkspace(w.id);
                    onClose();
                  }}
                  style={[
                    styles.wsRow,
                    {
                      borderBottomColor: t.hairline,
                      backgroundColor: active ? t.plane : t.bg,
                    },
                  ]}
                >
                  {verified ? (
                    <ShieldCheck
                      size={15}
                      strokeWidth={2}
                      color={t.actionText}
                    />
                  ) : null}
                  <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>
                    {w.name}
                  </Text>
                  <Text
                    style={[
                      TYPE.label,
                      { color: verified ? t.actionText : t.inkMuted },
                    ]}
                  >
                    {verified ? 'Verified' : 'Draft'}
                  </Text>
                </Pressable>
              );
            })
          : null}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheetBody: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 10,
  },
  inlineCreate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  wsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 52,
  },
  wsRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
  },
  iconHit: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templatesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    minHeight: 48,
  },
});
