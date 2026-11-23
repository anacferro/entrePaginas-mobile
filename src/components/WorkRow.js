import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useThemedStyles } from '../theme/ThemeContext';
import { fonts } from '../theme/tokens';
import { genreLabel } from '../services/catalog/genres';

function summaryOf(work) {
  if (work.description) return work.description;
  const topics = (work.subjects || []).slice(0, 4).join(', ');
  if (topics) return `Assuntos: ${topics}.`;
  if (work.genres[0]) return `${genreLabel(work.genres[0])}.`;
  return 'Sem resumo disponível.';
}

export default function WorkRow({ work }) {
  const styles = useThemedStyles(createStyles);
  const meta = [work.authors.join(', ') || 'Autor não informado', work.firstYear].filter(Boolean).join(' • ');

  return (
    <View style={styles.row} accessible accessibilityLabel={`${work.title}, ${meta}`}>
      <Text style={styles.title}>{work.title}</Text>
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
  meta: { fontSize: 12, color: colors.textSecondary },
  summary: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
});
