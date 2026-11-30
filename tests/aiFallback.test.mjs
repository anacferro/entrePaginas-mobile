import test from 'node:test';
import assert from 'node:assert/strict';
import { modelChain, withFallback } from '../src/services/aiFallback.js';

test('o modelo configurado vem primeiro, sem repetir os reservas', () => {
  assert.deepEqual(modelChain('x'), ['x', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
  assert.equal(modelChain('gemini-3.5-flash').length, 3);
});

test('cota ou sobrecarga passa para o modelo reserva', async () => {
  const tried = [];
  const result = await withFallback(['a', 'b', 'c'], async (model) => {
    tried.push(model);
    if (model === 'a') throw new Error('[500 Internal Server Error] high demand');
    if (model === 'b') throw new Error('[429 Too Many Requests] quota');
    return model;
  });
  assert.equal(result, 'c');
  assert.deepEqual(tried, ['a', 'b', 'c']);
});

test('sem internet nao insiste em outros modelos', async () => {
  const tried = [];
  await assert.rejects(withFallback(['a', 'b'], async (model) => {
    tried.push(model);
    throw new Error('Failed to fetch');
  }), /Failed to fetch/);
  assert.deepEqual(tried, ['a']);
});
