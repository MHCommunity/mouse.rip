import React from 'react';

import styles from '@/components/field-guide/directory.module.css';
import { Link } from '@/components/site-link';
import { userscriptTagName, userscriptTagPages } from '@/lib/userscript-tags';

/**
 * The userscript tags as tabs, the way /tools shows its categories: each tab is a page of its own, and "All" leads
 * back to the full list.
 */
export function UserscriptTagBar({ scripts, current }: { scripts: { tags?: string[] }[]; current?: string }) {
  const tags = userscriptTagPages(scripts);
  return (
    <nav aria-label="Userscripts by tag" className={`${styles.tabs} mb-6`}>
      <Link href="/userscripts" aria-current={!current ? 'page' : undefined}>
        All
      </Link>
      {tags.map(({ tag, count }) => (
        <Link
          key={tag}
          href={`/userscripts/tags/${encodeURIComponent(tag)}`}
          aria-current={tag === current ? 'page' : undefined}
        >
          {userscriptTagName(tag)}
          <small>{count}</small>
        </Link>
      ))}
    </nav>
  );
}
