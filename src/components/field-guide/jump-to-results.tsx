import { buttonVariants } from '@/components/ui/button-variants';

/**
 * On a phone the results sit under a long form. This rides at the bottom of the screen while the form is in view
 * and jumps down to them. `label` is the main figure and its unit, once there is one.
 */
export function JumpToResults({ target, label }: { target: string; label?: string }) {
  return (
    <div className="sticky bottom-3 z-10 flex justify-center lg:hidden">
      <a href={`#${target}`} className={buttonVariants()}>
        {label && <span>{label} · </span>}See results
        <span aria-hidden="true">↓</span>
      </a>
    </div>
  );
}
