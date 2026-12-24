import type { ImageSource } from 'expo-image';

interface PaperFigure {
  source: ImageSource | number;
  width: number;
  height: number;
}

/**
 * The papers' own figures shown in briefs, by the name a brief's `figure` block gives (`image`).
 * Each is bundled unchanged: its licence allows sharing the figure, not altering it.
 */
export const PAPER_FIGURES: Record<string, PaperFigure | undefined> = {
  // Dermol & Skrbinjek 2026, Fig. 5 (p. 15), CC BY-NC-ND 4.0.
  'studentdropout-survival-citizenship': { source: require('../../../../assets/papers/studentdropout-survival-citizenship.png'), width: 673, height: 533 },
};
