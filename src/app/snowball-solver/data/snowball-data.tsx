'use client';

import React, { useEffect, useRef } from 'react';
import { mountViewer } from './viewer';
import './viewer.css';
import './stats-charts.css';
import './solvers.css';
import './player.css';
import './throws.css';

// The charts, solver worker and replay controls share one lifetime and own the DOM inside this element.
export function SnowballData() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (root.current) return mountViewer(root.current);
  }, []);
  return (
    <div className="snowball-data" ref={root}>
      <p role="status">Loading Snowball Showdown data…</p>
    </div>
  );
}
