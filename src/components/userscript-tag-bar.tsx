import { DirectoryFilters } from '@/components/field-guide/directory-filters';
import { userscriptTagName, userscriptTagPages } from '@/lib/userscript-tags';

export function UserscriptTagBar({ scripts, current }: { scripts: { tags?: string[] }[]; current?: string }) {
  return (
    <DirectoryFilters
      label="Userscripts by tag"
      className="mb-6"
      value={current ?? null}
      options={[
        { value: null, label: 'All', href: '/userscripts' },
        ...userscriptTagPages(scripts).map(({ tag, count }) => ({
          value: tag,
          label: userscriptTagName(tag),
          count,
          href: `/userscripts/tags/${encodeURIComponent(tag)}`,
        })),
      ]}
    />
  );
}
