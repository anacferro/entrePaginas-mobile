import test from 'node:test';
import assert from 'node:assert/strict';
import * as readingLog from '../src/services/readingLog.js';

const now = new Date(2026, 10, 30, 12);

test('livro escrito pela pessoa nao e concluido sozinho, mas pode ser marcado', () => {
  const log = readingLog.normalizeLog(null);
  readingLog.recordPageChange(log, { bookId: 'meu', from: 1, to: 2, total: 2, now, autoFinish: false });
  readingLog.registerPage(log, { bookId: 'meu', page: 2, total: 2, now, autoFinish: false });
  assert.equal(log.books.meu.finishedAt, null);
  readingLog.setFinished(log, { bookId: 'meu', finished: true, total: 2, now });
  assert.ok(log.books.meu.finishedAt);
});

test('livro importado continua sendo concluido na ultima pagina', () => {
  const log = readingLog.normalizeLog(null);
  readingLog.recordPageChange(log, { bookId: 'pdf', from: 1, to: 2, total: 2, now });
  assert.ok(log.books.pdf.finishedAt);
});
