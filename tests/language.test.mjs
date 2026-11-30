import test from 'node:test';
import assert from 'node:assert/strict';
import { fromOpenLibraryDoc } from '../src/services/catalog/sources.js';
import { buildSignals } from '../src/services/recommend/engine.js';

const doc = { key: '/works/OL1W', title: 'The Eye of the World', author_name: ['Robert Jordan'], language: ['eng', 'por'] };

test('Open Library usa o titulo da edicao no idioma pedido', () => {
  const rec = fromOpenLibraryDoc({ ...doc, editions: { docs: [{ title: 'O Olho do Mundo', language: ['por'] }] } }, 'pt');
  assert.equal(rec.title, 'O Olho do Mundo');
  assert.equal(rec.language, 'pt');
});

test('sem edicao no idioma pedido a obra nao conta como daquele idioma', () => {
  const rec = fromOpenLibraryDoc({ ...doc, editions: { docs: [{ title: 'The Eye of the World', language: ['eng'] }] } }, 'pt');
  assert.equal(rec.language, null);
});

test('idioma declarado vale mais que o inferido da leitura', () => {
  const taste = { genres: { liked: [], disliked: [] }, authors: { liked: [] }, languages: { liked: [{ key: 'en' }] }, eras: { liked: [] } };
  assert.deepEqual(buildSignals({ taste, declared: { languages: ['pt'] } }).languages, ['pt']);
  assert.deepEqual(buildSignals({ taste, declared: {} }).languages, ['en']);
});
