import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/services/importer.js', import.meta.url), 'utf8');
const literal = source.match(/const HEADING_WORD = (\/.*\/i);/)[1];
const HEADING_WORD = eval(literal);
const isHeading = (line) => HEADING_WORD.test(line) && !/\.{3,}|[,;]\s*$/.test(line);

test('titulos reais de capitulo continuam sendo reconhecidos', () => {
  ['Capítulo I', 'CAPÍTULO 12 — A chegada', 'CHAPTER I. DOWN THE RABBIT-HOLE', 'Parte Primeira', 'Livro II', 'Canto V', 'Part 3'].forEach((line) => {
    assert.equal(isHeading(line), true, line);
  });
});

test('frases e linhas de sumario nao viram capitulo', () => {
  [
    'parte natural da arte de administrar a casa, ocupada com a provisão',
    'capítulo ensina que não há regra que dispense',
    'livro: calcular antes de agir, conhecer-se',
    'Part of the reason is simple.',
    'Capítulo VII ........................................................................................................300',
    'Parte de pai e de mãe;',
  ].forEach((line) => {
    assert.equal(isHeading(line), false, line);
  });
});
