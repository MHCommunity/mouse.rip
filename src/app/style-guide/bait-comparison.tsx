'use client';

import { useState } from 'react';
import { BaitOdds, type Bait } from '@/components/field-guide/bait-odds';
import { ChoiceGroup } from '@/components/field-guide/choice-group';

export function BaitComparison({ stages }: { stages: { stage: string; baits: Bait[] }[] }) {
  const [index, setIndex] = useState(0);
  if (!stages.length) return <p>No comparable bait samples.</p>;
  return (
    <>
      <ChoiceGroup
        label="Garden stage"
        options={stages.map(({ stage }, i) => ({ label: stage, value: i }))}
        value={index}
        onChange={setIndex}
      />
      <BaitOdds baits={stages[index].baits} />
    </>
  );
}
