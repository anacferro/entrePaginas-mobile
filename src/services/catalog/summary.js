import { genreLabel } from './genres.js';

export function summaryOf(work) {
  if (work.description) return work.description;
  const topics = (work.subjects || []).slice(0, 4).join(', ');
  if (topics) return `Assuntos: ${topics}.`;
  if (work.genres?.[0]) return `${genreLabel(work.genres[0])}.`;
  return 'Sem resumo disponível.';
}
