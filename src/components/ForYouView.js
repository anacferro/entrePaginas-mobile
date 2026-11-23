import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Touchable from './Touchable';
import { useToast } from './Toast';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { fonts, radius, space } from '../theme/tokens';
import { catalog } from '../services/catalogClient';
import { storage } from '../services/storage';
import { ai } from '../services/ai';
import { statusOf } from '../services/readingStats';
import { inferTaste } from '../services/personal';
import { workIdOf } from '../services/libraryAdd';
import { normalize } from '../services/catalog/text';
import { CATEGORIES, GOALS, buildSignals, seenFromBooks, goalContext, recommend, fillFromFallback } from '../services/recommend/engine';
import { minimizeProfile } from '../services/recommend/curator';

const MIN_SUGGESTIONS = 5;

function Card({ item, styles, summary }) {
  const { work } = item;
  const author = work.authors.join(', ') || 'Autor não informado';

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{work.title}</Text>
      <Text style={styles.meta}>{author}</Text>
      <Text style={styles.synopsis}>{summary}</Text>
    </View>
  );
}

export default function ForYouView() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const navigation = useNavigation();
  const [base, setBase] = useState(null);
  const [goal, setGoal] = useState(null);
  const [sections, setSections] = useState({});
  const [loading, setLoading] = useState(false);
  const run = useRef(0);

  const prepare = useCallback(async () => {
    const [personal, active, chest, overview] = await Promise.all([
      storage.getPersonal(),
      storage.getBooks(0).catch(() => []),
      storage.getChestBooks(0).catch(() => []),
      storage.getReadingOverview(),
    ]);
    const books = [...active, ...chest];
    const taste = inferTaste({ books, statusOf, log: overview.log, positions: overview.positions, personal });
    const signals = buildSignals({ taste, declared: personal.declared, feedback: personal.recFeedback });
    const ctx = {
      signals,
      seen: seenFromBooks(books, taste, personal.recFeedback),
      ownedIds: new Set(books.map(workIdOf)),
      ownedTitles: new Set(books.map((b) => normalize(b.title))),
      feedback: personal.recFeedback,
      shown: personal.recs,
    };
    return { ctx, personal, taste, books, profile: minimizeProfile({ signals, declared: personal.declared, taste }) };
  }, []);

  const load = useCallback(async (goalId = null) => {
    const id = run.current + 1;
    run.current = id;
    setLoading(true);
    try {
      const prepared = await prepare();
      if (run.current !== id) return;
      setBase(prepared);
      const ctx = goalContext(prepared.ctx, goalId);
      const ids = goalId ? ['afinidade'] : CATEGORIES.map((c) => c.id);
      const results = await Promise.all(ids.map((cid) => recommend({ catalog, category: cid, ctx, limit: 4 })));
      if (run.current !== id) return;
      const next = {};
      const taken = new Set();
      ids.forEach((cid, i) => {
        const items = results[i].items.filter((it) => !taken.has(it.work.id));
        items.forEach((it) => taken.add(it.work.id));
        next[cid] = { ...results[i], items, reasons: new Map() };
      });
      const total = ids.reduce((n, cid) => n + next[cid].items.length, 0);
      if (total < MIN_SUGGESTIONS) {
        const first = ids[0];
        const extraCtx = { ...ctx, ownedIds: new Set([...ctx.ownedIds, ...taken]) };
        const grown = fillFromFallback(next[first].items, 'afinidade', extraCtx, next[first].items.length + MIN_SUGGESTIONS - total);
        next[first] = { ...next[first], items: grown, allFailed: false };
      }
      setSections(next);
      setLoading(false);
      const shown = ids.flatMap((cid) => next[cid].items.map((it) => it.work.id));
      if (shown.length) storage.recordRecsShown(shown).catch(() => {});
      if (ai.isAvailable) {
        ids.forEach((cid) => {
          if (!next[cid].items.length) return;
          ai.explainRecommendations({ category: CATEGORIES.find((c) => c.id === cid).title, profile: prepared.profile, items: next[cid].items })
            .then(({ reasons }) => {
              if (run.current !== id) return;
              setSections((prev) => ({ ...prev, [cid]: { ...prev[cid], reasons } }));
            })
            .catch(() => {});
        });
      }
    } catch {
      if (run.current === id) {
        setSections({});
        setLoading(false);
        toast.show('Não foi possível montar as sugestões agora.', 'error');
      }
    }
  }, [prepare, toast]);

  useEffect(() => {
    load(null);
  }, [load]);

  const pickGoal = (id) => {
    const next = goal === id ? null : id;
    setGoal(next);
    load(next);
  };

  const noProfile = base && base.ctx.signals.source === 'nenhum';
  const allEmpty = !loading && base && CATEGORIES.every((c) => !(sections[c.id]?.items || []).length);
  const allFailed = !loading && Object.values(sections).length > 0 && Object.values(sections).every((s) => s.allFailed);

  return (
    <View style={styles.wrap}>
      <View style={styles.intro}>
        <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
        <Text style={styles.introText}>
          {noProfile
            ? 'Ainda sabemos pouco sobre você. Declare seus gostos ou avalie livros lidos para sugestões mais certeiras. Enquanto isso, mostramos descobertas variadas.'
            : `Sugestões baseadas no que você ${base?.ctx.signals.source === 'declarado' ? 'declarou' : base?.ctx.signals.source === 'inferido' ? 'leu e avaliou' : 'declarou, leu e avaliou'}. Livros que você só adicionou não contam como gosto.`}
        </Text>
      </View>
      <Touchable style={styles.profileLink} onPress={() => navigation.navigate('PerfilLiterario')} accessibilityLabel="Abrir meu perfil literário">
        <Text style={styles.profileLinkText}>{noProfile ? 'Montar meu perfil literário' : 'Ver e editar meu perfil literário'}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </Touchable>

      <Text style={styles.sectionLabel}>Tenho um objetivo</Text>
      <View style={styles.goals}>
        {GOALS.map((g) => (
          <Touchable key={g.id} style={[styles.goal, goal === g.id && styles.goalOn]} onPress={() => pickGoal(g.id)} accessibilityState={{ selected: goal === g.id }}>
            <Text style={[styles.goalText, goal === g.id && styles.goalTextOn]}>{g.label}</Text>
          </Touchable>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>Consultando as bibliotecas e montando suas sugestões...</Text>
        </View>
      ) : null}

      {!loading && Object.values(sections).some((s) => s.fromFallback) ? (
        <Text style={styles.muted}>As bibliotecas não responderam por completo. Parte da lista vem de clássicos de domínio público.</Text>
      ) : null}

      {allFailed ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Não consegui consultar as bibliotecas</Text>
          <Text style={styles.muted}>Verifique a conexão e tente de novo.</Text>
          <Touchable style={styles.retry} onPress={() => load(goal)}><Text style={styles.retryText}>Tentar de novo</Text></Touchable>
        </View>
      ) : null}

      {allEmpty && !allFailed ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Sem sugestões novas agora</Text>
          <Text style={styles.muted}>Tudo o que encontrei já está na sua biblioteca ou foi dispensado. Atualize ou ajuste seu perfil.</Text>
        </View>
      ) : null}

      {!loading && CATEGORIES.filter((c) => goal ? c.id === 'afinidade' : true).map((cat) => {
        const sec = sections[cat.id];
        if (!sec || !sec.items.length) return null;
        const title = goal && cat.id === 'afinidade' ? `Para: ${GOALS.find((g) => g.id === goal).label}` : cat.title;
        return (
          <View key={cat.id} style={styles.section}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <Text style={styles.muted}>{cat.hint}</Text>
            {sec.items.map((item) => (
              <Card
                key={item.work.id}
                item={item}
                styles={styles}
                summary={item.work.description || sec.reasons.get(item.work.id) || `Combina porque: ${item.reasons.join('; ')}.`}
              />
            ))}
          </View>
        );
      })}

      {!loading ? (
        <Touchable style={styles.refresh} onPress={() => load(goal)} accessibilityLabel="Atualizar sugestões">
          <Ionicons name="refresh" size={16} color={colors.primary} />
          <Text style={styles.refreshText}>Outras sugestões</Text>
        </Touchable>
      ) : null}
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  wrap: { gap: space.md },
  intro: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: space.md, borderRadius: radius.md, backgroundColor: colors.primaryLight },
  introText: { flex: 1, fontSize: 12, lineHeight: 17, color: colors.text },
  profileLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border },
  profileLinkText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.text },
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goal: { flexBasis: '48%', flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card },
  goalOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  goalText: { fontSize: 13, color: colors.text, textAlign: 'center' },
  goalTextOn: { color: colors.onPrimary, fontWeight: '700' },
  center: { alignItems: 'center', gap: 8, paddingVertical: space.xl },
  emptyTitle: { fontSize: 16, color: colors.text, fontFamily: fonts.heading },
  muted: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  retry: { minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 13, fontWeight: '700', color: colors.onPrimary },
  section: { gap: space.sm, marginTop: space.md },
  sectionTitle: { fontSize: 18, color: colors.text, fontFamily: fonts.heading },
  card: { padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderLight, backgroundColor: colors.card, gap: 4 },
  title: { fontSize: 15, color: colors.text, fontFamily: fonts.heading, lineHeight: 20 },
  meta: { fontSize: 12, color: colors.textSecondary },
  synopsis: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  refresh: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.primary },
  refreshText: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
