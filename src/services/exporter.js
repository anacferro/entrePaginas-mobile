import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { originalFiles } from './originalFiles';

const FORMATS = {
  txt: { mime: 'text/plain', uti: 'public.plain-text' },
  json: { mime: 'application/json', uti: 'public.json' },
};

export function exportFormatOf(book) {
  if (book?.originalPdf) return 'pdf';
  return FORMATS[book?.sourceFormat] ? book.sourceFormat : null;
}

function fileName(book, format) {
  const base = book.title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${base || 'livro'}.${format}`;
}

function toText(book) {
  const header = [book.title, book.subtitle, `Categoria: ${book.category}`].filter(Boolean).join('\n');
  const chapters = (book.chapters || [])
    .map((chapter, index) => `Capítulo ${index + 1} — ${chapter.title}\n\n${chapter.content}`)
    .join('\n\n----------\n\n');
  return `${header}\n\n==========\n\n${chapters}\n`;
}

function toJson(book) {
  return JSON.stringify(
    {
      title: book.title,
      subtitle: book.subtitle,
      category: book.category,
      totalPages: book.totalPages,
      chapters: (book.chapters || []).map(chapter => ({
        title: chapter.title,
        content: chapter.content,
        marks: chapter.marks || [],
      })),
      bookmarks: book.bookmarks || [],
    },
    null,
    2
  );
}

function downloadOnWeb(content, name, mime) {
  const url = URL.createObjectURL(new Blob([content], { type: typeof content === 'string' ? `${mime};charset=utf-8` : mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function shareBytes(bytes, name, mime) {
  if (Platform.OS === 'web') {
    downloadOnWeb(bytes, name, mime);
    return;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('O compartilhamento não está disponível neste aparelho.');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: name });
}

export const exporter = {
  shareFile: shareBytes,

  async exportBook(book) {
    const format = exportFormatOf(book);
    if (!format) throw new Error('Este livro não tem um formato próprio para exportar.');

    if (format === 'pdf') {
      const uri = await originalFiles.uri(book.originalPdf);
      if (!uri) throw new Error('O arquivo original deste livro não está neste aparelho.');
      const bytes = Platform.OS === 'web' ? new Uint8Array(await (await fetch(uri)).arrayBuffer()) : await new File(uri).bytes();
      await shareBytes(bytes, fileName(book, format), 'application/pdf');
      return;
    }

    const info = FORMATS[format];
    const content = format === 'json' ? toJson(book) : toText(book);
    const name = fileName(book, format);

    if (Platform.OS === 'web') {
      downloadOnWeb(content, name, info.mime);
      return;
    }

    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('sharing-unavailable');
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
      file.create();
      file.write(content);
      await Sharing.shareAsync(file.uri, {
        mimeType: info.mime,
        UTI: info.uti,
        dialogTitle: `Exportar ${book.title}`,
      });
    } catch {
      await Share.share({ title: name, message: content });
    }
  },
};
