import Image from 'next/image';
import styles from './wordmark.module.css';

export function Wordmark() {
  return (
    <span className={styles.mark}>
      <Image src="/images/logo-72.png" width={36} height={36} alt="" />
      mouse.rip
    </span>
  );
}
