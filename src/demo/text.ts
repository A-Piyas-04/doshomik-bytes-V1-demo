// Word matching for the demo's search: the words of a text, lowercased and NFKC-folded like the
// API's tokenizer (apps/api/src/modules/search/papers/text.ts), optionally without stopwords.

const WORD = /[\p{L}\p{M}\p{N}]+/gu;

const STOPWORDS = new Set(
  `a about above after again against all am an and any are as at be because been before being below between both but by can
  could did do does doing done down during each few for from further had has have having he her here hers him his how i if in
  into is it its just me more most my no nor not now of off on once only or other our out over own same she should so some
  such than that the their them then there these they this those through to too under until up very was we were what when
  where which while who whom why will with would you your also via using use used get make made much many may might must
  per one paper papers article`
    .split(/\s+/)
    .filter(Boolean),
);

export function searchWords(text: string, options: { dropStopwords?: boolean } = {}): string[] {
  const words = text.normalize('NFKC').toLocaleLowerCase().match(WORD) ?? [];
  return options.dropStopwords ? words.filter((word) => !STOPWORDS.has(word)) : words;
}

/**
 * Full-text match as the API's Postgres search does it, simplified: every query word appears in the
 * text (the same word, a plural, or, from 3 letters, the start of a word), so half-typed words find.
 */
export function matchesAllWords(text: string, q: string): boolean {
  const terms = searchWords(q, { dropStopwords: true });
  if (terms.length === 0) return false;
  const words = searchWords(text);
  return terms.every((term) => words.some((word) => word === term || word === `${term}s` || term === `${word}s` || (term.length >= 3 && word.startsWith(term))));
}

/** Trigram similarity, as pg_trgm computes it (0 to 1), for typo-tolerant name matches. */
export function similarity(a: string, b: string): number {
  const grams = (value: string) => {
    const set = new Set<string>();
    for (const word of searchWords(value)) {
      const padded = `  ${word} `;
      for (let i = 0; i < padded.length - 2; i++) set.add(padded.slice(i, i + 3));
    }
    return set;
  };
  const left = grams(a);
  const right = grams(b);
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared++;
  return shared / (left.size + right.size - shared);
}

/** pg_trgm's `%` (similarity of 0.3 or more), or a plain substring. */
export const fuzzyMatch = (value: string, q: string) => value.toLocaleLowerCase().includes(q.toLocaleLowerCase()) || similarity(value, q) >= 0.3;
