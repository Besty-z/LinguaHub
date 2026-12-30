import {request} from './api';
import {Word} from '../types';

export interface Token { text: string; word: boolean }

const WORD_PATTERN = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

/** 把原文切成“单词 / 非单词”片段，保留空格与标点，用于点词查义。 */
export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let cursor = 0;
  for (const match of text.matchAll(WORD_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) tokens.push({ text: text.slice(cursor, index), word: false });
    tokens.push({ text: match[0], word: true });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) tokens.push({ text: text.slice(cursor), word: false });
  return tokens;
}

/** 原词 + 常见词形还原，按顺序尝试，优先完全匹配的词条。 */
export function wordCandidates(raw: string): string[] {
  const word = raw.toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
  const candidates = [word];
  const add = (value: string) => {
    if (value.length >= 2 && !candidates.includes(value)) candidates.push(value);
  };
  if (word.endsWith('ies')) add(`${word.slice(0, -3)}y`);
  if (word.endsWith('ied')) add(`${word.slice(0, -3)}y`);
  if (word.endsWith('es')) add(word.slice(0, -2));
  if (word.endsWith('s')) add(word.slice(0, -1));
  if (word.endsWith('ed')) {
    add(word.slice(0, -2));
    add(word.slice(0, -1));
  }
  if (word.endsWith('ing')) {
    const stem = word.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) add(stem.slice(0, -1));
  }
  if (word.endsWith('ly')) add(word.slice(0, -2));
  return candidates;
}

/** 依次用原词与词形还原结果查词库；都没有精确匹配时退回首条结果。 */
export async function lookupWord(raw: string): Promise<Word | null> {
  let fallback: Word | null = null;
  for (const candidate of wordCandidates(raw)) {
    const rows = await request<Word[]>(`/api/vocabulary/search?q=${encodeURIComponent(candidate)}`);
    const exact = rows.find((row) => row.lemma.toLowerCase() === candidate);
    if (exact) return exact;
    if (!fallback && rows.length > 0) fallback = rows[0];
  }
  return fallback;
}
