import type { BriefSectionKey } from '@doshomik/shared/papers';
import type { MediaView, PaperDetail } from '@/api/types';
import type { MessageKey } from '@/i18n';
import type { Lang } from '@/lib/prefs';

/** Each section's title, shared by the Summary's cards, the reading progress and the video viewer. */
export const SECTION_TITLE: Record<BriefSectionKey, MessageKey> = {
  problem: 'brief.problem',
  data: 'brief.data',
  method: 'brief.method',
  results: 'brief.results',
  limits: 'brief.limits',
};

export type SectionVideos = Partial<Record<BriefSectionKey, MediaView>>;

/** A paper's cards, the reader's language first. */
const cardsFor = (paper: PaperDetail, lang: Lang) => [paper.cards[lang], paper.cards.en, paper.cards.bn];

/** The overview video: the reader's card's, or whichever card has one. */
export const explainerOf = (paper: PaperDetail, lang: Lang): MediaView | null => cardsFor(paper, lang).find((card) => card?.explainer)?.explainer ?? null;

/**
 * The videos of the five sections. All of them come from one card (the reader's language when it has
 * any), so the narration never switches language from one section to the next.
 */
export const sectionVideosOf = (paper: PaperDetail, lang: Lang): SectionVideos =>
  cardsFor(paper, lang).find((card) => card && Object.keys(card.section_videos).length)?.section_videos ?? {};
