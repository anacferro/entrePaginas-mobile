import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, StatusBar, RefreshControl, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '../components/Header';
import Touchable from '../components/Touchable';
import BarChart from '../components/BarChart';
import ErrorView from '../components/ErrorView';
import LoadingView from '../components/LoadingView';
import GoalModal from '../components/GoalModal';
import { useToast } from '../components/Toast';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { fonts, layout, radius, space } from '../theme/tokens';
import { storage } from '../services/storage';
import { ai } from '../services/ai';
import { exporter } from '../services/exporter';
import { bookAuthors, bookWorkId } from '../services/catalog/identity';
import { buildReportPdf } from '../services/stats/reportPdf';
import { needsProfile, profileInput } from '../services/stats/bookProfile';
import { withPageCounts } from '../services/bookPages';
import { formatNumber } from '../services/readingStats';
import { indicators, booksOverTime, pagesPerMonth, calendar, distributions, narrative, rangeFor, yearsOverview } from '../services/stats/insights';
import useResetScroll from '../components/useResetScroll';

const PERIODS = [
  { key: 'week', label: 'Semanas' },
  { key: 'month', label: 'Meses' },
  { key: 'year', label: 'Anos' },
  { key: 'custom', label: 'Personalizado' },
];

const DIMENSIONS = [
  { key: 'genre', label: 'Gênero' },
  { key: 'author', label: 'Autor' },
  { key: 'language', label: 'Idioma' },
  { key: 'decade', label: 'Década' },
  { key: 'type', label: 'Tipo' },
  { key: 'country', label: 'País' },
];

const EMPTY = { books: [], positions: {}, log: { books: {}, days: {}, goal: null }, personal: { ratings: {} } };

function Tile({ label, value, hint, styles }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}${hint ? `. ${hint}` : ''}`}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
      {hint ? <Text style={styles.tileHint}>{hint}</Text> : null}
    </View>
  );
}

const WEEKDAY_LABELS = ['seg', '', 'qua', '', 'sex', '', 'dom'];
const CELL = 15;
const GAP = 3;

function finishedList(books, log, personal) {
  return books
    .map((b) => ({ book: b, at: log.books?.[b.id]?.finishedAt }))
    .filter((x) => x.at)
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 6)
    .map(({ book, at }) => ({
      title: book.title,
      author: bookAuthors(book).join(', '),
      date: new Date(at).toLocaleDateString('pt-BR'),
      stars: Math.round(personal?.ratings?.[bookWorkId(book)]?.stars || 0),
    }));
}

function dayText(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function shortDay(key) {
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

function Heatmap({ cal, styles, colors }) {
  const opacity = [0, 0.3, 0.55, 0.8, 1];
  const scroller = useRef(null);
  const [picked, setPicked] = useState(null);
  const all = cal.columns.flat();
  const days = all.filter((c) => !c.future);
  const segments = cal.monthMarks.map((mark, i) => {
    const next = cal.monthMarks[i + 1]?.week ?? cal.columns.length;
    return { ...mark, weeks: next - mark.week };
  });
  const yearOf = (mark, i) => (i === 0 || mark.label === 'jan' ? ` ${mark.year}` : '');
  const chosen = picked ? all.find((c) => c.key === picked) : null;

  return (
    <View>
      {days.length ? <Text style={styles.heatRange}>De {shortDay(days[0].key)} a {shortDay(days[days.length - 1].key)}</Text> : null}
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
        <View style={styles.heatWrap}>
          <View style={styles.heatDays}>
            <View style={styles.heatMonthsSpacer} />
            {WEEKDAY_LABELS.map((label, r) => <Text key={r} style={styles.heatDay}>{label}</Text>)}
          </View>
          <View>
            <View style={styles.heatMonths}>
              {segments.map((seg, i) => (
                <View key={seg.week} style={{ width: seg.weeks * (CELL + GAP) - GAP }}>
                  {seg.weeks >= 3 ? <Text style={styles.heatMonth}>{seg.label}{yearOf(seg, i)}</Text> : null}
                </View>
              ))}
            </View>
            <View style={styles.heatGrid} accessible accessibilityRole="image" accessibilityLabel={`Calendário de leitura com ${cal.activeDays} dias com leitura nas últimas 26 semanas`}>
              {cal.columns.map((col, w) => (
                <View key={w} style={styles.heatCol}>
                  {col.map((cell) => (cell.future ? (
                    <View key={cell.key} style={styles.heatCell} />
                  ) : (
                    <Pressable
                      key={cell.key}
                      onPress={() => setPicked(cell.key)}
                      onHoverIn={() => setPicked(cell.key)}
                      accessibilityLabel={`${dayText(cell.key)}: ${cell.pages} ${cell.pages === 1 ? 'página' : 'páginas'}`}
                      style={[
                        styles.heatCell,
                        { backgroundColor: cell.level ? colors.primary : colors.borderLight, opacity: cell.level ? opacity[cell.level] : 0.6 },
                        picked === cell.key && styles.heatPicked,
                      ]}
                    />
                  )))}
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>
      <Text style={styles.heatDetail} accessibilityLiveRegion="polite">
        {chosen ? `${dayText(chosen.key)}: ${chosen.pages ? `${chosen.pages} ${chosen.pages === 1 ? 'página lida' : 'páginas lidas'}` : 'nenhuma página lida'}` : 'Toque em um dia para ver a data e as páginas lidas.'}
      </Text>
      <View style={styles.legend}>
        <Text style={styles.legendText}>Menos</Text>
        {[0, 1, 2, 3, 4].map((l) => <View key={l} style={[styles.heatCell, { backgroundColor: l ? colors.primary : colors.borderLight, opacity: l ? opacity[l] : 0.6 }]} />)}
        <Text style={styles.legendText}>Mais páginas no dia</Text>
      </View>
    </View>
  );
}

function Rows({ rows, styles }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <View style={styles.rows}>
      {rows.map((r) => (
        <View key={r.key} style={styles.distRow} accessible accessibilityLabel={`${r.label}: ${r.count}`}>
          <Text style={styles.distLabel} numberOfLines={1}>{r.label}</Text>
          <View style={styles.distTrack}><View style={[styles.distFill, { width: `${Math.round((r.count / max) * 100)}%` }]} /></View>
          <Text style={styles.distCount}>{r.count}</Text>
        </View>
      ))}
    </View>
  );
}

export default function StatsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const scrollRef = useRef(null);
  useResetScroll(scrollRef);
  const toast = useToast();
  const [goalOpen, setGoalOpen] = useState(false);
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [period, setPeriod] = useState('month');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [dimension, setDimension] = useState('genre');
  const [scope, setScope] = useState('lidos');
  const [now, setNow] = useState(() => new Date());
  const [profiling, setProfiling] = useState(false);
  const profilingRef = useRef(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [active, chest, overview, personal] = await Promise.all([
        storage.getBooks(0),
        storage.getChestBooks(0),
        storage.getReadingOverview(),
        storage.getPersonal(),
      ]);
      setData({ books: withPageCounts([...active, ...chest]), positions: overview.positions, log: overview.log, personal });
      setNow(new Date());
    } catch {
      setError('Não foi possível carregar suas estatísticas. Toque em tentar de novo ou puxe a tela para baixo.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    if (!ai.isAvailable || loading || profilingRef.current) return;
    const todo = data.books.filter(needsProfile).slice(0, 4);
    if (!todo.length) return;
    profilingRef.current = true;
    setProfiling(true);
    (async () => {
      for (const book of todo) {
        try {
          const profile = await ai.profileBook(profileInput(book));
          if (!profile) continue;
          await storage.updateBook(book.id, { aiProfile: profile });
          setData((d) => ({ ...d, books: d.books.map((b) => (b.id === book.id ? { ...b, aiProfile: profile } : b)) }));
        } catch {
          break;
        }
      }
    })().finally(() => {
      profilingRef.current = false;
      setProfiling(false);
    });
  }, [data.books, loading]);

  const saveGoal = async (target) => {
    try {
      await storage.setReadingGoal(target);
      setGoalOpen(false);
      await load();
      toast.show(target > 0 ? 'Meta de leitura salva.' : 'Meta de leitura removida.');
    } catch {
      toast.show('Não foi possível salvar a meta. Tente de novo.', 'error');
    }
  };

  const { books, positions, log, personal } = data;
  const ind = useMemo(() => indicators({ books, positions, log, personal, now }), [books, positions, log, personal, now]);
  const range = useMemo(() => rangeFor(period, now, custom), [period, now, custom]);
  const booksSeries = useMemo(() => (range ? booksOverTime({ books, log, range }) : []), [books, log, range]);
  const pagesSeries = useMemo(() => pagesPerMonth({ books, log, now }), [books, log, now]);
  const cal = useMemo(() => calendar({ books, log, now }), [books, log, now]);
  const dist = useMemo(() => distributions({ books, positions, log, personal, scope }), [books, positions, log, personal, scope]);
  const report = useMemo(() => narrative({ books, positions, log, personal, now }), [books, positions, log, personal, now]);

  const exportReport = () => {
    try {
      const { bytes } = buildReportPdf({
        ind,
        pagesSeries,
        years: yearsOverview({ books, log, now }),
        dist: distributions({ books, positions, log, personal, scope: 'lidos' }),
        report,
        finished: finishedList(books, log, personal),
        now,
      });
      const day = now.toISOString().slice(0, 10);
      exporter.shareFile(bytes, `relatorio-de-leitura-${day}.pdf`, 'application/pdf').catch(() => {
        toast.show('Não foi possível exportar o relatório. Tente de novo.', 'error');
      });
    } catch {
      toast.show('Não foi possível montar o PDF do relatório.', 'error');
    }
  };

  if (loading) return <LoadingView message="Calculando suas estatísticas..." />;

  const empty = books.length === 0;
  const customInvalid = period === 'custom' && (custom.from || custom.to) && !range;
  const booksTotal = booksSeries.reduce((s, d) => s + d.value, 0);
  const rows = dist[dimension];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle={colors.statusBar} backgroundColor={colors.surfaceSoft} />
      <Header subtitle="Estatísticas" />
      <ScrollView ref={scrollRef}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[colors.primary]} tintColor={colors.primary} />}
      >
        <Text style={styles.screenTitle}>Estatísticas de leitura</Text>
        <Text style={styles.lead}>Tudo aqui vem do que você realmente registrou no app. O que ainda não foi medido aparece como indisponível.</Text>

        {error ? <ErrorView title="Falha ao carregar" message={error} onRetry={load} /> : null}

        {empty && !error ? (
          <View style={styles.emptyBox}>
            <Ionicons name="stats-chart-outline" size={30} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>Sua história de leitura começa aqui</Text>
            <Text style={styles.muted}>Adicione um livro e registre sua leitura. Os números e gráficos aparecem conforme você lê, sem pressa.</Text>
          </View>
        ) : null}

        {!empty && !error ? (
          <>
            <View style={styles.grid}>
              <Tile styles={styles} label="Livros lidos" value={ind.finished} />
              <Tile styles={styles} label="Lendo agora" value={ind.inProgress} />
              <Tile styles={styles} label="Abandonados" value={ind.abandoned} />
              <Tile styles={styles} label="Adicionados" value={ind.added} />
              <Tile styles={styles} label="Páginas lidas" value={formatNumber(ind.pagesRead)} />
              <Tile styles={styles} label="Média de páginas" value={ind.avgPagesFinished === null ? 'Sem dados' : formatNumber(ind.avgPagesFinished)} hint="dos livros lidos" />
              <Tile styles={styles} label="Nota média" value={ind.avgRating === null ? 'Sem notas' : ind.avgRating.toFixed(1).replace('.', ',')} hint={ind.ratingCount ? `${ind.ratingCount} avaliados` : 'avalie livros lidos'} />
              <Tile styles={styles} label="Horas de leitura" value={ind.hours === null ? 'Sem medição' : `${ind.hours} h`} hint={ind.hours === null ? 'após 10 min no leitor' : 'medidas no leitor'} />
              <Tile styles={styles} label="Maior sequência" value={ind.streak.longest ? `${ind.streak.longest} ${ind.streak.longest === 1 ? 'dia' : 'dias'}` : 'Sem dados'} hint={ind.streak.current ? `atual: ${ind.streak.current}` : null} />
              <Tile styles={styles} label="Dias de leitura" value={ind.streak.readingDays} />
            </View>

            <View style={styles.card}>
              <View style={styles.goalHead}>
                <Text style={styles.cardTitle}>{ind.goal ? `Meta de ${ind.goal.year}` : 'Meta de leitura'}</Text>
                <Touchable style={styles.goalEdit} onPress={() => setGoalOpen(true)} accessibilityLabel={ind.goal ? 'Editar meta de leitura' : 'Definir meta de leitura'}>
                  <Text style={styles.goalEditText}>{ind.goal ? 'Editar' : 'Definir meta'}</Text>
                </Touchable>
              </View>
              {ind.goal ? (
                <>
                  <View style={styles.goalTrack}><View style={[styles.goalFill, { width: `${ind.goal.percent}%` }]} /></View>
                  <Text style={styles.muted}>{ind.goal.done} de {ind.goal.target} livros ({ind.goal.percent}%)</Text>
                </>
              ) : (
                <Text style={styles.muted}>Defina quantos livros quer concluir neste ano e acompanhe o progresso aqui.</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Livros concluídos ao longo do tempo</Text>
              <View style={styles.chips}>
                {PERIODS.map((p) => (
                  <Touchable key={p.key} style={[styles.chip, period === p.key && styles.chipOn]} onPress={() => setPeriod(p.key)} accessibilityState={{ selected: period === p.key }}>
                    <Text style={[styles.chipText, period === p.key && styles.chipTextOn]}>{p.label}</Text>
                  </Touchable>
                ))}
              </View>
              {period === 'custom' ? (
                <View style={styles.customRow}>
                  <TextInput style={styles.input} value={custom.from} onChangeText={(t) => setCustom((c) => ({ ...c, from: t }))} placeholder="De (AAAA-MM-DD)" placeholderTextColor={colors.textMuted} maxLength={10} accessibilityLabel="Data inicial" />
                  <TextInput style={styles.input} value={custom.to} onChangeText={(t) => setCustom((c) => ({ ...c, to: t }))} placeholder="Até (AAAA-MM-DD)" placeholderTextColor={colors.textMuted} maxLength={10} accessibilityLabel="Data final" />
                </View>
              ) : null}
              {customInvalid || (period === 'custom' && !custom.from && !custom.to) ? (
                <Text style={styles.muted}>{customInvalid ? 'Use datas válidas no formato AAAA-MM-DD, com a inicial antes da final.' : 'Informe o período que quer ver.'}</Text>
              ) : range ? (
                <>
                  <BarChart data={booksSeries} unit="livros" height={130} />
                  <Text style={styles.muted}>{booksTotal === 0 ? 'Nenhum livro concluído neste período.' : `${booksTotal} ${booksTotal === 1 ? 'livro concluído' : 'livros concluídos'} no período.`}</Text>
                </>
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Páginas por mês</Text>
              <BarChart data={pagesSeries} unit="páginas" height={130} />
              <Text style={styles.muted}>Páginas registradas nos últimos 12 meses.</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Calendário de leitura</Text>
              <Heatmap cal={cal} styles={styles} colors={colors} />
              <Text style={styles.muted}>{cal.activeDays ? `${cal.activeDays} ${cal.activeDays === 1 ? 'dia com leitura' : 'dias com leitura'} nas últimas 26 semanas.` : 'Os dias em que você ler vão aparecendo aqui. Dias em branco são só descanso.'}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Como você lê</Text>
              <View style={styles.chips}>
                {['lidos', 'todos'].map((s) => (
                  <Touchable key={s} style={[styles.chip, scope === s && styles.chipOn]} onPress={() => setScope(s)} accessibilityState={{ selected: scope === s }}>
                    <Text style={[styles.chipText, scope === s && styles.chipTextOn]}>{s === 'lidos' ? 'Livros lidos' : 'Toda a biblioteca'}</Text>
                  </Touchable>
                ))}
              </View>
              <View style={styles.chips}>
                {DIMENSIONS.map((d) => (
                  <Touchable key={d.key} style={[styles.chip, dimension === d.key && styles.chipOn]} onPress={() => setDimension(d.key)} accessibilityState={{ selected: dimension === d.key }}>
                    <Text style={[styles.chipText, dimension === d.key && styles.chipTextOn]}>{d.label}</Text>
                  </Touchable>
                ))}
              </View>
              {profiling ? <Text style={styles.muted}>A IA está lendo o início dos seus livros para completar gênero, idioma, década, tipo e país...</Text> : null}
              {rows.length ? (
                <>
                  <Rows rows={rows} styles={styles} />
                  {dist.missing[dimension] ? <Text style={styles.muted}>{dist.missing[dimension]} {dist.missing[dimension] === 1 ? 'livro sem' : 'livros sem'} essa informação ficou fora.</Text> : null}
                  {dist.aiCount ? <Text style={styles.muted}>O que a fonte do livro não informa é estimado pela IA a partir do início do texto e pode errar.</Text> : null}
                </>
              ) : (
                <Text style={styles.muted}>{dist.total === 0 ? 'Ainda não há livros nesse recorte.' : 'Os livros desse recorte não trazem essa informação.'}</Text>
              )}
            </View>

            <View style={styles.card}>
              <View style={styles.goalHead}>
                <Text style={styles.cardTitle}>Seu relatório</Text>
                <Touchable style={styles.goalEdit} onPress={exportReport} accessibilityLabel="Exportar relatório em PDF">
                  <Text style={styles.goalEditText}>Exportar PDF</Text>
                </Touchable>
              </View>
              {report.lines.length ? report.lines.map((l) => <Text key={l} style={styles.report}>{l}</Text>) : <Text style={styles.muted}>Ainda não há leitura suficiente para um relatório.</Text>}
              {report.caveats.map((c) => (
                <View key={c} style={styles.caveat}>
                  <Ionicons name="information-circle-outline" size={14} color={colors.warningText} />
                  <Text style={styles.caveatText}>{c}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
      <GoalModal visible={goalOpen} current={ind.goal ? ind.goal.target : 0} onClose={() => setGoalOpen(false)} onSave={saveGoal} />
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingBottom: 120, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: space.md },
  screenTitle: { fontSize: 22, color: colors.text, fontFamily: fonts.heading },
  lead: { fontSize: 13, color: colors.textSecondary, lineHeight: 18, marginTop: -6 },
  muted: { fontSize: 12, color: colors.textSecondary, lineHeight: 17 },
  emptyBox: { alignItems: 'center', gap: 8, padding: space.xl, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderLight },
  emptyTitle: { fontSize: 16, color: colors.text, fontFamily: fonts.heading, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: '30%', minWidth: 100, padding: space.md, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderLight, gap: 2 },
  tileValue: { fontSize: 20, color: colors.primary, fontFamily: fonts.heading },
  tileLabel: { fontSize: 12, fontWeight: '700', color: colors.text },
  tileHint: { fontSize: 10, color: colors.textSecondary },
  card: { padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderLight, gap: space.md },
  cardTitle: { fontSize: 16, color: colors.text, fontFamily: fonts.heading },
  goalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  goalEdit: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5, borderColor: colors.border },
  goalEditText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  goalTrack: { height: 12, borderRadius: 6, backgroundColor: colors.borderLight, overflow: 'hidden' },
  goalFill: { height: '100%', backgroundColor: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.text },
  chipTextOn: { color: colors.onPrimary, fontWeight: '700' },
  customRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 44, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: space.md, fontSize: 13, color: colors.text },
  heatRange: { fontSize: 11, color: colors.textSecondary, marginBottom: 6 },
  heatWrap: { flexDirection: 'row', gap: 6 },
  heatDays: { gap: GAP },
  heatMonthsSpacer: { height: 16 },
  heatDay: { height: CELL, width: 24, fontSize: 9, lineHeight: CELL, color: colors.textMuted },
  heatMonths: { flexDirection: 'row', height: 16 },
  heatMonth: { fontSize: 10, color: colors.textSecondary, fontWeight: '700' },
  heatGrid: { flexDirection: 'row', gap: GAP },
  heatCol: { gap: GAP },
  heatCell: { width: CELL, height: CELL, borderRadius: 3 },
  heatPicked: { borderWidth: 2, borderColor: colors.text },
  heatDetail: { fontSize: 12, color: colors.text, marginTop: 8, minHeight: 18 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space.sm },
  legendText: { fontSize: 10, color: colors.textMuted, marginHorizontal: 4 },
  rows: { gap: 8 },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  distLabel: { width: 110, fontSize: 12, color: colors.text },
  distTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.borderLight, overflow: 'hidden' },
  distFill: { height: '100%', backgroundColor: colors.sage },
  distCount: { width: 24, textAlign: 'right', fontSize: 12, fontWeight: '700', color: colors.text },
  report: { fontSize: 14, lineHeight: 21, color: colors.text },
  caveat: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  caveatText: { flex: 1, fontSize: 12, lineHeight: 16, color: colors.warningText },
});
