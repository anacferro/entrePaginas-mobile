import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useThemedStyles } from '../theme/ThemeContext';
import { fonts } from '../theme/tokens';
import { summaryOf } from '../services/catalog/summary';
import { SOURCE_LABELS } from '../services/catalog/sources';

export default function WorkRow({ work }) {
  const styles = useThemedStyles(createStyles);
  const meta = [work.authors.join(', ') || 'Autor não informado', work.firstYear].filter(Boolean).join(' • ');
  const origin = (work.sources || []).map((id) => SOURCE_LABELS[id] || id).join(', ');

  return (
    <View style={styles.row} accessible accessibilityLabel={`${work.title}, ${meta}${origin ? `, fonte: ${origin}` : ''}`}>
      <Text style={styles.title}>{work.title}</Text>
      {origin ? <Text style={styles.origin}>Fonte: {origin}</Text> : null}
      <Text style={styles.meta}>{meta}</Text>
      <Text style={styles.summary} numberOfLines={3}>{summaryOf(work)}</Text>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  row: {
    paddingVertical: 12,
    gap: 3,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  title: { fontSize: 15, color: colors.text, fontFamily: fonts.heading, lineHeight: 20 },
  origin: { fontSize: 11, color: colors.primary },
  meta: { fontSize: 12, color: colors.textSecondary },
  summary: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
});
