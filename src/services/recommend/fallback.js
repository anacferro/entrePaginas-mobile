import { groupWorks } from '../catalog/dedupe.js';
import { classifyGutenberg } from '../catalog/availability.js';

const SEED = [
  [84, 'Frankenstein', 'Shelley, Mary Wollstonecraft', 'en', 1818, ['terror', 'ficcao-cientifica', 'classico']],
  [345, 'Dracula', 'Stoker, Bram', 'en', 1897, ['terror', 'classico']],
  [1342, 'Pride and Prejudice', 'Austen, Jane', 'en', 1813, ['romance', 'classico']],
  [64317, 'The Great Gatsby', 'Fitzgerald, F. Scott', 'en', 1925, ['drama', 'classico']],
  [2701, 'Moby Dick', 'Melville, Herman', 'en', 1851, ['aventura', 'classico']],
  [120, 'Treasure Island', 'Stevenson, Robert Louis', 'en', 1883, ['aventura', 'infantil']],
  [1661, 'The Adventures of Sherlock Holmes', 'Doyle, Arthur Conan', 'en', 1892, ['misterio', 'contos']],
  [36, 'The War of the Worlds', 'Wells, H. G.', 'en', 1898, ['ficcao-cientifica']],
  [35, 'The Time Machine', 'Wells, H. G.', 'en', 1895, ['ficcao-cientifica']],
  [164, 'Twenty Thousand Leagues under the Sea', 'Verne, Jules', 'en', 1870, ['aventura', 'ficcao-cientifica']],
  [11, "Alice's Adventures in Wonderland", 'Carroll, Lewis', 'en', 1865, ['fantasia', 'infantil']],
  [1232, 'The Prince', 'Machiavelli, Niccolò', 'en', 1532, ['politica', 'filosofia']],
  [2680, 'Meditations', 'Marcus Aurelius, Emperor of Rome', 'en', 180, ['filosofia']],
  [1400, 'Great Expectations', 'Dickens, Charles', 'en', 1861, ['drama', 'classico']],
  [2554, 'Crime and Punishment', 'Dostoyevsky, Fyodor', 'en', 1866, ['drama', 'psicologia', 'classico']],
  [1952, 'The Yellow Wallpaper', 'Gilman, Charlotte Perkins', 'en', 1892, ['contos', 'terror', 'psicologia']],
  [1064, 'The Masque of the Red Death', 'Poe, Edgar Allan', 'en', 1842, ['terror', 'contos']],
  [2852, 'The Hound of the Baskervilles', 'Doyle, Arthur Conan', 'en', 1902, ['misterio']],
  [1727, 'The Odyssey', 'Homer', 'en', -700, ['aventura', 'poesia', 'classico']],
  [1260, 'Jane Eyre', 'Brontë, Charlotte', 'en', 1847, ['romance', 'classico']],
  [55752, 'Dom Casmurro', 'Machado de Assis', 'pt', 1899, ['romance', 'classico', 'drama']],
  [54829, 'Memórias Póstumas de Brás Cubas', 'Machado de Assis', 'pt', 1881, ['classico', 'drama']],
  [67162, 'O Cortiço', 'Azevedo, Aluísio', 'pt', 1890, ['classico', 'drama']],
  [53101, 'Iracema', 'Alencar, José de', 'pt', 1865, ['romance', 'classico']],
  [33056, 'O Guarani', 'Alencar, José de', 'pt', 1857, ['aventura', 'romance', 'classico']],
  [26025, 'O Primo Basílio', 'Eça de Queirós', 'pt', 1878, ['romance', 'classico']],
  [3333, 'Os Lusíadas', 'Camões, Luís de', 'pt', 1572, ['poesia', 'aventura', 'classico']],
  [57001, 'Quincas Borba', 'Machado de Assis', 'pt', 1891, ['classico', 'drama']],
  [31971, 'Senhora', 'Alencar, José de', 'pt', 1875, ['romance', 'classico']],
  [2000, 'Don Quijote', 'Cervantes Saavedra, Miguel de', 'es', 1605, ['aventura', 'classico']],
  [4300, 'Ulysses', 'Joyce, James', 'en', 1922, ['classico', 'drama']],
  [174, 'The Picture of Dorian Gray', 'Wilde, Oscar', 'en', 1890, ['terror', 'filosofia', 'classico']],
  [1080, 'A Modest Proposal', 'Swift, Jonathan', 'en', 1729, ['contos', 'politica']],
  [2542, "A Doll's House", 'Ibsen, Henrik', 'en', 1879, ['teatro', 'drama']],
  [1513, 'Romeo and Juliet', 'Shakespeare, William', 'en', 1597, ['teatro', 'romance']],
  [2814, 'Dubliners', 'Joyce, James', 'en', 1914, ['contos', 'drama']],
  [1998, 'Thus Spake Zarathustra', 'Nietzsche, Friedrich Wilhelm', 'en', 1883, ['filosofia']],
  [3207, 'Leviathan', 'Hobbes, Thomas', 'en', 1651, ['politica', 'filosofia']],
  [1228, 'On the Origin of Species', 'Darwin, Charles', 'en', 1859, ['ciencia']],
];

const records = SEED.map(([id, title, author, language, year, genres]) => ({
  source: 'gutenberg',
  sourceId: String(id),
  gutenbergId: String(id),
  title,
  authors: [author],
  language,
  year: year > 0 ? year : null,
  isbns: [],
  subjects: [],
  genres,
  cover: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`,
  url: `https://www.gutenberg.org/ebooks/${id}`,
  access: classifyGutenberg(),
}));

export function fallbackWorks() {
  return groupWorks(records);
}
