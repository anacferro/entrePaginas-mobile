const PROBE = 40;
const REACH = 6;

const plain = (text) => String(text || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');

export function textIndexFor(pages, pdfText, estimate = 0) {
  const target = plain(pdfText);
  if (target.length < PROBE || !pages.length) return null;

  const ends = [];
  let all = '';
  pages.forEach((page) => {
    all += plain(page.content);
    ends.push(all.length);
  });
  const pageAt = (offset) => {
    const index = ends.findIndex((end) => offset < end);
    return index === -1 ? pages.length - 1 : index;
  };
  const expected = estimate > 0 ? ends[Math.min(estimate, ends.length - 1) - 1] || 0 : 0;

  const hits = [];
  for (let from = 0; from + PROBE <= target.length; from += PROBE) {
    const probe = target.slice(from, from + PROBE);
    let best = -1;
    for (let at = all.indexOf(probe); at !== -1; at = all.indexOf(probe, at + 1)) {
      if (best === -1 || Math.abs(at - expected) < Math.abs(best - expected)) best = at;
    }
    if (best !== -1) hits.push(pageAt(best + PROBE - 1));
  }
  if (!hits.length) return null;

  const sorted = [...hits].sort((a, b) => a - b);
  const middle = sorted[Math.floor(sorted.length / 2)];
  return Math.max(...sorted.filter((index) => Math.abs(index - middle) <= REACH));
}
