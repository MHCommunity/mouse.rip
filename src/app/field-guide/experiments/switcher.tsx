'use client';

import { useState } from 'react';
import { ArrowUpRightIcon, DevicePhoneMobileIcon } from '@heroicons/react/20/solid';
import { Link } from '@/components/site-link';
import styles from './switcher.module.css';

const designs = [
  { name: 'Gazette', path: '/field-guide/gazette' },
  { name: 'Observatory', path: '/field-guide/observatory' },
  { name: 'Cheese Cabinet', path: '/field-guide/cabinet' },
  { name: 'Field Guide', path: '/' },
];

export function Switcher() {
  const [design, setDesign] = useState(designs[0]);
  const [phone, setPhone] = useState(false);
  return (
    <>
      <header>
        <h1>Homepages</h1>
        <div role="group" aria-label="Homepage design">
          {designs.map((item) => (
            <button key={item.path} aria-pressed={item === design} onClick={() => setDesign(item)}>
              {item.name}
            </button>
          ))}
        </div>
        <button className={styles.phone} onClick={() => setPhone(!phone)} aria-pressed={phone}>
          <DevicePhoneMobileIcon width={18} />
          Phone
        </button>
        <Link href={design.path}>
          Full page <ArrowUpRightIcon width={17} />
        </Link>
      </header>
      <iframe key={design.path} className={phone ? styles.narrow : undefined} title={design.name} src={design.path} />
    </>
  );
}
