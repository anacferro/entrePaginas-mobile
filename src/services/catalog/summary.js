import { genreLabel } from './genres.js';

export function summaryOf(work) {
  if (work.description) return work.description;
  const genres = (work.genres || []).slice(0, 3).map(genreLabel).join(', ');
  if (genres) return `${genres}.`;
  const topics = (work.subjects || []).slice(0, 4).join(', ');
  if (topics) return `Assuntos: ${topics}.`;
  return 'Sem resumo disponível.';
}
