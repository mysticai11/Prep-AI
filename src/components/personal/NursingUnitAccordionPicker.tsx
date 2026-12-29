import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown, ChevronRight } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import type { HerCourseCatalog, HerUnitGroup } from '../../core/catalog/personalCatalog';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS } from '../../theme/tokens';

/**
 * Shared sharp `0dp` Swiss-Manga accordion picker for Her B.Sc. Nursing (Sem 1-8).
 * Every unit bar provides BOTH:
 *  - 1-tap `UNIT` checkbox (select/deselect all visible unfinished subtopics in that unit)
 *  - Expand toggle revealing individual official INC subtopics + inline custom topics.
 */
export function NursingUnitAccordionPicker({
  catalog,
  doneById,
  selectedIds,
  onToggleTopic,
  onToggleUnit,
  searchQuery = '',
  remainingOnly = false,
  accentFill,
  accentText,
  onTapItem,
  mode = 'CHECK',
  scheduledCountByTopicId,
}: {
  catalog: HerCourseCatalog[];
  doneById: Map<string, boolean>;
  selectedIds: Record<string, boolean>;
  onToggleTopic: (id: string) => void;
  onToggleUnit: (topicIds: string[], selectAll: boolean) => void;
  searchQuery?: string;
  remainingOnly?: boolean;
  accentFill: string;
  accentText: string;
  onTapItem?: (unit: HerUnitGroup, item: HerUnitGroup['items'][number]) => void;
  mode?: 'CHECK' | 'ADD';
  scheduledCountByTopicId?: Map<string, number>;
}) {
  const t = useTokens();
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const q = searchQuery.trim().toLowerCase();

  const allUnitKeys = useMemo(
    () => catalog.flatMap((c) => c.units.map((u) => u.unitKey)),
    [catalog],
  );
  const allExpanded = allUnitKeys.length > 0 && allUnitKeys.every((k) => Boolean(expandedUnits[k]));

  const filteredCourses = useMemo(() => {
    return catalog
      .map((course) => {
        const units = course.units
          .map((unit) => {
            const items = unit.items.filter((it) => {
              if (remainingOnly && doneById.get(it.id)) return false;
              if (!q) return true;
              return (
                it.title.toLowerCase().includes(q) ||
                unit.unitTitle.toLowerCase().includes(q) ||
                course.subjectShort.toLowerCase().includes(q) ||
                course.subjectName.toLowerCase().includes(q)
              );
            });
            return { ...unit, items };
          })
          .filter((u) => u.items.length > 0);
        return { ...course, units };
      })
      .filter((c) => c.units.length > 0);
  }, [catalog, doneById, remainingOnly, q]);

  if (filteredCourses.length === 0) {
    return (
      <View style={[styles.emptyBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
        <Text style={[styles.emptyText, { color: t.inkMuted }]}>
          {q ? 'No matching subtopics.' : 'Nothing remaining in this filter.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {allUnitKeys.length > 1 && q.length === 0 ? (
        <View style={styles.toolbarRow}>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              if (allExpanded) {
                setExpandedUnits({});
              } else {
                const next: Record<string, boolean> = {};
                for (const k of allUnitKeys) next[k] = true;
                setExpandedUnits(next);
              }
            }}
            accessibilityRole="button"
            style={[styles.expandAllBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
          >
            <Text style={[styles.expandAllText, { color: t.fg }]}>
              {allExpanded ? 'COLLAPSE ALL UNITS' : 'EXPAND ALL UNITS'}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {filteredCourses.map((course) => (
        <View key={course.courseCode} style={[styles.courseBox, { borderColor: t.fg, backgroundColor: t.bg }]}>
          <View style={[styles.courseHead, { backgroundColor: t.plane, borderBottomColor: t.fg }]}>
            <Text style={[styles.courseTitle, { color: t.fg }]}>
              {course.subjectShort.toUpperCase()} · {course.subjectName.toUpperCase()}
            </Text>
            <Text style={[styles.courseStake, { color: accentText }]}>
              {course.stakePill.toUpperCase()}
            </Text>
          </View>

          {course.units.map((unit, uIdx) => {
            const isExpanded = q.length > 0 || Boolean(expandedUnits[unit.unitKey]);
            const unfinishedIds = unit.items
              .filter((it) => !doneById.get(it.id))
              .map((it) => it.id);
            const targetIds = unfinishedIds.length > 0 ? unfinishedIds : unit.items.map((it) => it.id);
            const selectedInUnit = unit.items.filter((it) => selectedIds[it.id]).length;
            const unitAllSelected =
              targetIds.length > 0 && targetIds.every((id) => Boolean(selectedIds[id]));
            const unitPartialSelected = selectedInUnit > 0 && !unitAllSelected;
            const unitDone = unit.items.filter((it) => doneById.get(it.id)).length;

            return (
              <View
                key={unit.unitKey}
                style={uIdx > 0 ? { borderTopWidth: 1.5, borderTopColor: t.fg } : undefined}
              >
                <View
                  style={[
                    styles.unitBar,
                    {
                      backgroundColor: unitPartialSelected ? t.accentSoft : t.wash,
                      borderBottomColor: isExpanded ? t.hairline : 'transparent',
                      borderBottomWidth: isExpanded ? 1 : 0,
                    },
                  ]}
                >
                  {mode === 'CHECK' ? (
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        onToggleUnit(targetIds, !unitAllSelected);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked: unitAllSelected ? true : unitPartialSelected ? 'mixed' : false,
                      }}
                      accessibilityLabel={`Select unit ${unit.unitNumber} ${unit.unitTitle}`}
                      style={styles.unitCheckTap}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          {
                            borderColor:
                              unitAllSelected || unitPartialSelected
                                ? accentFill
                                : t.controlOutline,
                            backgroundColor: unitAllSelected ? accentFill : 'transparent',
                          },
                        ]}
                      >
                        {unitAllSelected ? (
                          <Check size={13} color={t.onFill} strokeWidth={2.8} />
                        ) : unitPartialSelected ? (
                          <View
                            style={{
                              width: 10,
                              height: 2.5,
                              backgroundColor: accentFill,
                            }}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setExpandedUnits((prev) => ({
                        ...prev,
                        [unit.unitKey]: !prev[unit.unitKey],
                      }));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${isExpanded ? 'Collapse' : 'Expand'} unit ${unit.unitNumber} ${unit.unitTitle}`}
                    style={styles.unitExpandTap}
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.unitTitle, { color: t.fg }]}>
                        {unit.unitNumber === 99
                          ? unit.unitTitle.toUpperCase()
                          : `UNIT ${unit.unitNumber} · ${unit.unitTitle.toUpperCase()}`}
                      </Text>
                      <Text style={[styles.unitMeta, { color: t.inkMuted }]}>
                        {unitDone}/{unit.items.length} DONE
                        {mode === 'CHECK' && selectedInUnit > 0
                          ? ` · ${selectedInUnit} PICKED`
                          : ''}
                      </Text>
                    </View>
                    {isExpanded ? (
                      <ChevronDown size={18} color={t.fg} strokeWidth={2.2} />
                    ) : (
                      <ChevronRight size={18} color={t.fg} strokeWidth={2.2} />
                    )}
                  </Pressable>
                </View>

                {isExpanded
                  ? unit.items.map((item, idx) => {
                      const done = Boolean(doneById.get(item.id));
                      const checked = Boolean(selectedIds[item.id]);
                      const schedCount = scheduledCountByTopicId?.get(item.id) ?? 0;

                      if (mode === 'ADD' && onTapItem) {
                        return (
                          <Pressable
                            key={item.id}
                            onPress={() => onTapItem(unit, item)}
                            accessibilityRole="button"
                            style={[
                              styles.itemRow,
                              idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                              done && { backgroundColor: t.successSoft },
                            ]}
                          >
                            <View style={styles.flex}>
                              <Text
                                style={[
                                  styles.itemTitle,
                                  {
                                    color: done ? t.inkMuted : t.fg,
                                    textDecorationLine: done ? 'line-through' : 'none',
                                  },
                                ]}
                              >
                                {item.title}
                              </Text>
                              <View style={styles.tagRow}>
                                <Text style={[styles.itemMeta, { color: t.inkMuted }]}>
                                  {item.mins}M
                                  {schedCount > 0 ? ` · ${schedCount}× ON WEEK` : ''}
                                </Text>
                                {item.isCustom ? (
                                  <View style={[styles.customTag, { borderColor: accentFill }]}>
                                    <Text style={[styles.customTagText, { color: accentText }]}>
                                      CUSTOM
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                            </View>
                            <View style={[styles.addChip, { borderColor: accentFill }]}>
                              <Text style={[styles.addChipText, { color: accentText }]}>+ ADD</Text>
                            </View>
                          </Pressable>
                        );
                      }

                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            triggerHaptic('selection');
                            onToggleTopic(item.id);
                          }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          style={[
                            styles.itemRow,
                            idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                            checked && { backgroundColor: t.accentSoft },
                            !checked && done && { backgroundColor: t.successSoft },
                          ]}
                        >
                          <View
                            style={[
                              styles.checkbox,
                              {
                                borderColor: checked ? accentFill : t.controlOutline,
                                backgroundColor: checked ? accentFill : 'transparent',
                              },
                            ]}
                          >
                            {checked ? (
                              <Check size={13} color={t.onFill} strokeWidth={2.8} />
                            ) : null}
                          </View>
                          <View style={styles.flex}>
                            <Text
                              style={[
                                styles.itemTitle,
                                {
                                  color: done && !checked ? t.inkMuted : t.fg,
                                  textDecorationLine: done && !checked ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {item.title}
                            </Text>
                            {item.isCustom ? (
                              <View style={styles.tagRow}>
                                <View style={[styles.customTag, { borderColor: accentFill }]}>
                                  <Text style={[styles.customTagText, { color: accentText }]}>
                                    CUSTOM
                                  </Text>
                                </View>
                              </View>
                            ) : null}
                          </View>
                        </Pressable>
                      );
                    })
                  : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  toolbarRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  expandAllBtn: {
    borderWidth: 1.5,
    paddingHorizontal: 10,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandAllText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  flex: { flex: 1 },
  emptyBox: { borderWidth: 1, padding: 14 },
  emptyText: { fontFamily: FONTS.medium, fontSize: 13 },
  courseBox: { borderWidth: 1.5, overflow: 'hidden' },
  courseHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1.5,
  },
  courseTitle: { flex: 1, fontFamily: FONTS.condensed, fontSize: 16, lineHeight: 19, letterSpacing: 0.4 },
  courseStake: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  unitBar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  unitCheckTap: {
    width: 44,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitExpandTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 48,
  },
  unitTitle: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4 },
  unitMeta: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    letterSpacing: 0.4,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 48,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderRadius: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' },
  itemMeta: { fontFamily: FONTS.semibold, fontSize: 10, letterSpacing: 0.4 },
  customTag: { borderWidth: 1, paddingHorizontal: 5, paddingVertical: 1 },
  customTagText: { fontFamily: FONTS.bold, fontSize: 9, letterSpacing: 0.4 },
  addChip: {
    borderWidth: 1.5,
    paddingHorizontal: 9,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addChipText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
});
