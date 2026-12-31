import { getTitles } from './site-data';
import { titleCase } from '@/utils';

/** A title's name from the id the game stores ("archduke_archduchess" is "Archduke/Archduchess"). */
export function titleName(id: string): string {
  return getTitles().find((title) => title.id === id)?.name ?? titleCase(id);
}
