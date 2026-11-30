import test from 'node:test';
import assert from 'node:assert/strict';
import { textIndexFor } from '../src/services/pdfPosition.js';

const words = ['barco', 'janela', 'floresta', 'relogio', 'caderno', 'montanha', 'lanterna', 'estrada', 'jardim', 'oceano', 'pedra', 'viagem'];
const sentence = (n) => Array.from({ length: 30 }, (_, i) => `${words[(n * 7 + i * (n + 3)) % words.length]} ${n}x${i}`).join(' ');
const pages = Array.from({ length: 20 }, (_, n) => ({ content: sentence(n) }));

test('acha o fim da pagina do PDF no texto, mesmo longe da estimativa proporcional', () => {
  const pdfText = `CAPITULO IV 37 ${pages[8].content} ${pages[9].content}`;
  assert.equal(textIndexFor(pages, pdfText, 6), 9);
});

test('ignora acentos, espacos e hifenizacao', () => {
  const book = [{ content: 'Era uma vez uma coleção de histórias guardadas numa estante antiga de madeira escura.' }, { content: 'Depois veio a manhã.' }];
  assert.equal(textIndexFor(book, 'Era uma vez uma cole- ção de histórias guardadas numa estante antiga de madeira escura.', 0), 0);
});

test('devolve nulo quando a pagina nao tem texto reconhecivel', () => {
  assert.equal(textIndexFor(pages, '', 3), null);
  assert.equal(textIndexFor(pages, 'um texto completamente diferente de tudo que existe neste livro inteiro aqui', 3), null);
});
