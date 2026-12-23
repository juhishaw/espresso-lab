/** Content that belongs to data (beans, drinks, lessons) carries both languages with it. */
export type Lang = 'en' | 'hi';
export type Bilingual = Record<Lang, string>;
export const b = (en: string, hi: string): Bilingual => ({ en, hi });
