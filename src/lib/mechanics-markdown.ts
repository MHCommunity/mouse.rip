import 'server-only';
import { getCatchRateData } from './game-data';
import { mechanicsMarkdown as render, mechanicsSections } from './mechanics';

/** The Hunting mechanics page (/reference/mechanics) as Markdown, with the same sections and numbers. */
export function mechanicsMarkdown(): string {
  return render(mechanicsSections(getCatchRateData()));
}
