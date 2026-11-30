import { isPainRating, type PainRating } from '../domain/types';

/**
 * Reads the text typed into the notification's rating field (PRD F3). Only a whole
 * number from 0 to 10 counts. Spaces around it are allowed, because the iOS keyboard
 * can add one. Anything else gives null, and nothing must be saved.
 */
export function parseRatingText(text: string): PainRating | null {
  const trimmed = text.trim();
  if (!/^(\d|10)$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return isPainRating(value) ? value : null;
}
