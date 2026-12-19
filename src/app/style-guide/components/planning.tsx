'use client';

import { useState } from 'react';
import { PencilSquareIcon } from '@heroicons/react/20/solid';
import { GameImage } from '@/components/game-image';
import { Link } from '@/components/site-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { MouseSample } from './demos';
import { usePreviewTheme } from './preview';
import styles from './components.module.css';

export function MapChecklist({ mice }: { mice: MouseSample[] }) {
  const [caught, setCaught] = useState<number[]>(() => mice.slice(0, 1).map((mouse) => mouse.id));
  const remaining = mice.filter((mouse) => !caught.includes(mouse.id));
  if (!mice.length) return <p>No sample clues available.</p>;
  return (
    <>
      <div className={styles.summary}>
        <h3>Treasure map</h3>
        <span role="status">{remaining.length ? `${caught.length} of ${mice.length} caught` : 'Map complete'}</span>
      </div>
      <Progress value={caught.length} max={mice.length} aria-label="Mice caught" className="my-3" />
      <ul>
        {mice.map((mouse) => (
          <li key={mouse.id}>
            <Label className={styles.clue} htmlFor={`clue-${mouse.id}`}>
              <Checkbox
                id={`clue-${mouse.id}`}
                checked={caught.includes(mouse.id)}
                onCheckedChange={(checked) =>
                  setCaught((ids) => (checked ? [...ids, mouse.id] : ids.filter((id) => id !== mouse.id)))
                }
              />
              <GameImage width={32} height={32} src={mouse.image} className="rounded" />
              <span>{mouse.name}</span>
            </Label>
          </li>
        ))}
      </ul>
      <div className={styles.row}>
        {remaining.length > 0 && (
          <Button asChild>
            <Link href={`/map-planner?mice=${remaining.map((mouse) => mouse.id).join(',')}`}>Plan remaining hunts</Link>
          </Button>
        )}
        <Button variant="link" disabled={!caught.length} onClick={() => setCaught([])}>
          Clear catches
        </Button>
      </div>
    </>
  );
}

export function SetupDialog() {
  const [name, setName] = useState('Garden run');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(name);
  const theme = usePreviewTheme();
  const invalid = !draft.trim();
  return (
    <div className={styles.profile}>
      <GameImage
        src="/images/locations/map/living-garden.jpg"
        className="h-16 w-full rounded-md object-cover"
        width={84}
        height={64}
      />
      <div role="status">
        <strong>{name}</strong>
        <div className="mt-1 text-sm text-muted-foreground">Living Garden · Gouda Cheese</div>
      </div>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) setDraft(name);
          setOpen(next);
        }}
      >
        <DialogTrigger asChild>
          <Button variant="outline">
            <PencilSquareIcon aria-hidden /> Rename setup
          </Button>
        </DialogTrigger>
        <DialogContent style={theme}>
          <DialogTitle>Rename setup</DialogTitle>
          <DialogDescription>
            This name lasts until you leave the guide. Your saved setups stay as they are.
          </DialogDescription>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (invalid) return;
              setName(draft.trim());
              setOpen(false);
            }}
          >
            <div className={styles.field}>
              <Label htmlFor="setup-name">Setup name</Label>
              <Input
                id="setup-name"
                maxLength={50}
                required
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-invalid={invalid}
                aria-describedby={invalid ? 'name-error' : undefined}
              />
              {invalid && (
                <p id="name-error" className="text-sm text-destructive" role="alert">
                  Enter a name for this setup.
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit" disabled={invalid}>
                Save name
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
