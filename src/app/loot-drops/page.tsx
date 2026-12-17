import React from 'react';
import { HuntTool, huntMetadata } from '../hunt-data/hunt-tool';

export const metadata = huntMetadata('loot');

export default function Page() {
  return <HuntTool kind="loot" />;
}
