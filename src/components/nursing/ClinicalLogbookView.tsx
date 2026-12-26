import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';

export function ClinicalLogbookView({ semester }: { semester: NursingSemesterNumber }) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const nursingClinicalLogs = useExamStore((s) => s.nursingClinicalLogs);
  const updateNursingClinicalLog = useExamStore((s) => s.updateNursingClinicalLog);

  const semSeed = useMemo(() => getNursingSemesterSeed(semester), [semester]);
  const mandatoryModules = useMemo(
    () => semSeed.courses.filter((c) => Boolean(c.mandatoryModule)),
    [semSeed.courses],
  );

  const logs = useMemo(() => {
    return nursingClinicalLogs.filter(
      (r) => r.workspace_id === activeWorkspaceId && r.semester === semester,
    );
  }, [nursingClinicalLogs, activeWorkspaceId, semester]);

  const doneCount = logs.filter((l) => l.clinical_done === 1 || l.status === 'INDEPENDENT').length;

  return (
    <View style={styles.root}>
      <View style={[styles.summaryBand, { backgroundColor: t.plane, borderBottomColor: t.fg }]}>
        <Text style={[TYPE.numeral, { color: t.actionText }]}>
          {doneCount}/{logs.length}
        </Text>
        <View style={styles.flex1}>
          <Text style={[TYPE.label, { color: t.fg }]}>
            {semSeed.shortLabel} CLINICAL PROCEDURES
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
            100% clinical completion required before degree award (INC Gazette)
          </Text>
        </View>
      </View>

      {mandatoryModules.length > 0 ? (
        <View style={[styles.moduleStrip, { borderBottomColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.nowText, marginBottom: 4 }]}>
            MANDATORY MODULES THIS SEMESTER
          </Text>
          {mandatoryModules.map((c) => (
            <Text key={c.courseCode} style={[TYPE.meta, { color: t.fg }]}>
              • {c.shortLabel}: {c.mandatoryModule}
            </Text>
          ))}
        </View>
      ) : null}

      {logs.map((row) => {
        const labDone = row.skill_lab_done === 1;
        const clinDone = row.clinical_done === 1;
        return (
          <View key={row.id} style={[styles.procRow, { borderBottomColor: t.hairline }]}>
            <View style={styles.flex1}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>{row.category}</Text>
              <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>{row.title}</Text>
            </View>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  updateNursingClinicalLog(row.procedure_id, {
                    skill_lab_done: labDone ? 0 : 1,
                  });
                }}
                style={[
                  styles.tickChip,
                  {
                    borderColor: labDone ? t.actionFill : t.controlOutline,
                    backgroundColor: labDone ? t.actionFill : t.bg,
                  },
                ]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: labDone }}
                accessibilityLabel={`${row.title} skill lab done`}
              >
                {labDone ? <Check size={12} strokeWidth={2.8} color={t.onFill} /> : null}
                <Text style={[TYPE.label, { color: labDone ? t.onFill : t.fg, fontSize: 10.5 }]}>
                  LAB
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  updateNursingClinicalLog(row.procedure_id, {
                    clinical_done: clinDone ? 0 : 1,
                    status: !clinDone ? 'INDEPENDENT' : 'PENDING',
                  });
                }}
                style={[
                  styles.tickChip,
                  {
                    borderColor: clinDone ? t.actionFill : t.controlOutline,
                    backgroundColor: clinDone ? t.actionFill : t.bg,
                  },
                ]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: clinDone }}
                accessibilityLabel={`${row.title} ward posting done`}
              >
                {clinDone ? <Check size={12} strokeWidth={2.8} color={t.onFill} /> : null}
                <Text style={[TYPE.label, { color: clinDone ? t.onFill : t.fg, fontSize: 10.5 }]}>
                  WARD
                </Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  summaryBand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleThick,
  },
  moduleStrip: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  procRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
  },
  tickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 44,
    minWidth: 62,
  },
});
