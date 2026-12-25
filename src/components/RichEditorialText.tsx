import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTokens } from '../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH } from '../theme/tokens';

/**
 * Renders structured Atlas chapters, bulleted notes, and "Lead: body" rules
 * as breathable Swiss-editorial rows instead of a cramped wall of text.
 */
export function RichAtlasBody({ text }: { text: string }) {
  const t = useTokens();
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <View style={styles.container}>
      {lines.map((raw, idx) => {
        const cleaned = raw.replace(/^[•\-]\s*/, '');
        const colonIdx = cleaned.indexOf(':');
        const hasLead = colonIdx > 0 && colonIdx <= 34;
        const lead = hasLead ? cleaned.slice(0, colonIdx) : null;
        const rest = hasLead ? cleaned.slice(colonIdx + 1).trim() : cleaned;
        const parts = rest.split(/\s*·\s*/).filter(Boolean);

        return (
          <View
            key={idx}
            style={[
              styles.row,
              idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line },
            ]}
          >
            <View style={[styles.marker, { backgroundColor: t.ink }]} />
            <View style={styles.bodyCol}>
              {lead ? (
                <Text style={[styles.leadText, { color: t.ink }]}>{lead}</Text>
              ) : null}
              {parts.length > 1 ? (
                <View style={styles.chipList}>
                  {parts.map((pt, pi) => (
                    <Text key={pi} style={[styles.itemLine, { color: t.text }]}>
                      {pt}
                    </Text>
                  ))}
                </View>
              ) : (
                <Text style={[styles.itemLine, { color: t.text }]}>{rest}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Formats multi-statement (I., II., III.), Assertion–Reason, and Match-List
 * PYQ stems into clearly separated, easy-to-scan typographic blocks.
 */
export function RichQuestionStem({ stem }: { stem: string }) {
  const t = useTokens();
  const lines = stem
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length <= 1) {
    return (
      <Text style={[styles.stemPrimary, { color: t.text }]}>
        {stem}
      </Text>
    );
  }

  return (
    <View style={styles.stemWrap}>
      {lines.map((line, idx) => {
        const isStatement = /^(I|II|III|IV|V|[1-4])\.\s/.test(line) || /^[A-D]\.\s/.test(line);
        const isAR = /^(Assertion|Reason)\s*\(/i.test(line);
        const isFinalAsk = /^(Which|How many|Select|Choose|Arrange|Find)\b/i.test(line) && idx === lines.length - 1;

        if (isStatement || isAR) {
          return (
            <View
              key={idx}
              style={[
                styles.statementRow,
                { borderLeftColor: isAR ? t.rose : t.ink, backgroundColor: t.wash },
              ]}
            >
              <Text style={[styles.statementText, { color: t.text }]}>{line}</Text>
            </View>
          );
        }

        return (
          <Text
            key={idx}
            style={[
              isFinalAsk ? styles.stemFinalAsk : styles.stemPrimary,
              { color: isFinalAsk ? t.ink : t.text },
            ]}
          >
            {line}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 2, marginTop: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
  },
  marker: {
    width: 6,
    height: 6,
    marginTop: 8,
  },
  bodyCol: { flex: 1, gap: 4 },
  leadText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 13.5,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  chipList: { gap: 4 },
  itemLine: {
    fontFamily: ANEK_FONTS.medium,
    fontSize: 15,
    lineHeight: 22,
  },
  stemWrap: { gap: 10 },
  stemPrimary: {
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 19,
    lineHeight: 27,
    letterSpacing: -0.2,
  },
  stemFinalAsk: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 17,
    lineHeight: 24,
    marginTop: 2,
  },
  statementRow: {
    borderLeftWidth: RULE_WIDTH + 1.5,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  statementText: {
    fontFamily: ANEK_FONTS.medium,
    fontSize: 16,
    lineHeight: 23,
  },
});
