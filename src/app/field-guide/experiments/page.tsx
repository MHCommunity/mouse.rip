import { fieldFont } from '@/components/field-guide/font';
import theme from '@/components/field-guide/theme.module.css';
import { Switcher } from './switcher';
import styles from './switcher.module.css';

export const metadata = {
  title: 'Homepage experiments',
  robots: { index: false },
  alternates: { canonical: '/field-guide/experiments' },
};

export default function Experiments() {
  return (
    <main id="main-content" tabIndex={-1} className={`${theme.theme} ${fieldFont.variable} ${styles.viewer}`}>
      <Switcher />
    </main>
  );
}
