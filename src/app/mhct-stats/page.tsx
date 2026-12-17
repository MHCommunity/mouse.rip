import React from 'react';
import { HuntTool, huntMetadata } from '../hunt-data/hunt-tool';

export const metadata = huntMetadata('stats');

export default function Page() {
  return <HuntTool kind="stats" />;
}
