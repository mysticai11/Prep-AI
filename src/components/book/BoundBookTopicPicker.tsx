import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Search, X } from 'lucide-react-native';
import { MangaHandTick } from '../manga/MangaHandTick';
import { triggerHaptic } from '../../core/native/haptics';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

export interface BoundPickerItem {
  id: string;
  title: string;
  subject: string;
  tabKey: string;
  sectionLabel?: string;
  done?: boolean;
  meta?: string;
}

export interface BoundPickerTab {
  key: string;
  code: string;
  color: string;
}

/**
 * Clean horizontal-tab bound-book topic picker (zero wrapped vertical right-edge tabs!).
 * Selections persist cleanly across tab switches and search queries.
 */
export function BoundBookTopicPicker({
  items,
  tabs,
  selectedIds,
  onToggle,
  onSelectTabAll,
  isHer,
  query,
  onQueryChange,
  topExtra,
}: {
  items: readonly BoundPickerItem[];
  tabs: readonly BoundPickerTab[];
  selectedIds: Record<string, boolean>;
  onToggle: (id: string) => void;
  onSelectTabAll?: (tabKey: string) => void;
  isHer: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  topExtra?: React.ReactNode;
}) {
  const t = useTokens();
  const [activeTabKey, setActiveTabKey] = useState<string>(tabs[0]?.key ?? '');
  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

  const safeTabKey = tabs.some((tb) => tb.key === activeTabKey)
    ? activeTabKey
    : (tabs[0]?.key ?? '');

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return items.filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.subject.toLowerCase().includes(q) ||
          (it.sectionLabel ?? '').toLowerCase().includes(q),
      );
    }
    return items.filter((it) => it.tabKey === safeTabKey);
  }, [items, query, safeTabKey]);

  const activeTabLabel =
    tabs.find((tb) => tb.key === safeTabKey)?.code ?? '';
  const allTabSelected =
    visibleItems.length > 0 && visibleItems.every((it) => Boolean(selectedIds[it.id]));

  return (
    <View style={styles.root}>
      {/* Flat ruled search bar */}
      <View style={[styles.searchRow, { borderBottomColor: t.hairline }]}>
        <Search size={16} color={t.inkMuted} strokeWidth={1.9} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder="Search any chapter..."
          placeholderTextColor={t.inkMuted}
          returnKeyType="search"
          style={[styles.searchInput, { color: t.fg }]}
        />
        {query ? (
          <Pressable
            onPress={() => onQueryChange('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={styles.clearBtn}
          >
            <X size={16} color={t.inkMuted} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>

      {topExtra}

      {/* Clean horizontal scrollable subject tabs */}
      {!query.trim() ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.tabStrip,
            { borderBottomColor: t.fg, backgroundColor: t.bg },
          ]}
          style={styles.tabScroll}
        >
          {tabs.map((tb) => {
            const active = safeTabKey === tb.key;
            return (
              <Pressable
                key={tb.key}
                onPress={() => {
                  triggerHaptic('selection');
                  setActiveTabKey(tb.key);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.topTab,
                  active && { borderBottomWidth: 3, borderBottomColor: accentFill },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.topTabText,
                    { color: active ? accentText : t.inkMuted },
                  ]}
                >
                  {tb.code}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={[styles.subBar, { borderBottomColor: t.hairline }]}>
        <Text style={[styles.subBarTitle, { color: t.inkMuted }]}>
          {query.trim()
            ? `SEARCH · ${visibleItems.length}`
            : `${activeTabLabel} · ${visibleItems.length}`}
        </Text>
        {onSelectTabAll && !query.trim() && visibleItems.length > 0 ? (
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              onSelectTabAll(safeTabKey);
            }}
            accessibilityRole="button"
            hitSlop={6}
          >
            <Text style={[styles.selectAllText, { color: accentText }]}>
              {allTabSelected ? 'CLEAR TAB' : 'SELECT TAB'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {visibleItems.length === 0 ? (
          <Text style={[styles.emptyText, { color: t.inkMuted }]}>
            No matching chapters.
          </Text>
        ) : (
          visibleItems.map((it, idx) => {
            const checked = Boolean(selectedIds[it.id]);
            return (
              <View
                key={it.id}
                style={[
                  styles.row,
                  {
                    borderBottomColor: t.hairline,
                    backgroundColor: checked ? t.accentSoft : 'transparent',
                  },
                ]}
              >
                <MangaHandTick
                  checked={checked}
                  tone={isHer ? 'now' : 'action'}
                  size={22}
                  accessibilityLabel={`Select ${it.title}`}
                  onPress={() => {
                    triggerHaptic('selection');
                    onToggle(it.id);
                  }}
                />
                <Text
                  style={[
                    styles.num,
                    { color: checked ? accentText : t.inkMuted },
                  ]}
                >
                  {String(idx + 1).padStart(2, '0')}
                </Text>
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    onToggle(it.id);
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  style={styles.flex}
                >
                  <Text
                    style={[
                      styles.rowTitle,
                      {
                        color: it.done && !checked ? t.inkMuted : t.fg,
                        textDecorationLine: it.done && !checked ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {it.title}
                  </Text>
                  {it.meta ? (
                    <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                      {it.meta}
                    </Text>
                  ) : null}
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 18,
    paddingRight: 10,
    minHeight: 46,
    borderBottomWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  clearBtn: {
    width: 36,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabScroll: { flexGrow: 0 },
  tabStrip: {
    flexDirection: 'row',
    paddingHorizontal: GRID.outerMargin,
    borderBottomWidth: 1.5,
    gap: 4,
  },
  topTab: {
    minHeight: 42,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -1.5,
  },
  topTabText: {
    fontFamily: FONTS.condensed,
    fontSize: 14,
    letterSpacing: 0.7,
  },
  subBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 18,
    paddingRight: GRID.outerMargin,
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  subBarTitle: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  selectAllText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.5,
  },
  emptyText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    padding: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 6,
    paddingRight: GRID.outerMargin,
    paddingVertical: 8,
    minHeight: 48,
    borderBottomWidth: 1,
  },
  num: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    width: 20,
    fontVariant: ['tabular-nums'],
  },
  rowTitle: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    lineHeight: 19,
  },
  rowMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 1,
  },
});
