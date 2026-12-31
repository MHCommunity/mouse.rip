/*!
 * The MIT License (MIT)
 *
 * Copyright (c) 2014-2024 Chart.js Contributors
 * Copyright (c) 2018-2024 Jukka Kurkela
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import {
  BarController,
  BarElement,
  Chart,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
} from 'chart.js';

import { DAY_MS, type PricePoint } from '@/lib/market-history';

Chart.register(BarController, BarElement, LineController, LineElement, LinearScale, PointElement, Filler);

// Keep the price and volume scales independent, with a gap between the two plots.
export function drawPricePlot(canvas: HTMLCanvasElement, series: PricePoint[], min: number, max: number) {
  const first = series[0].time;
  const last = series[series.length - 1].time;
  const range = max - min || 1;
  const base = min === max ? min - 0.5 : min;
  const volume = series.reduce((peak, point) => Math.max(peak, point.volume ?? 0), 1);
  const style = getComputedStyle(canvas);
  const fill = () => `color-mix(in srgb, ${style.color} 8%, transparent)`;
  const chart = new Chart(canvas, {
    type: 'line',
    data: {
      datasets: [
        {
          data: series.map(({ time, price }) => ({ x: time, y: price })),
          borderColor: style.color,
          borderWidth: 2,
          borderJoinStyle: 'round',
          pointRadius: 0,
          fill: { target: { value: base } },
          backgroundColor: fill(),
        },
        {
          type: 'bar',
          data: series.map(({ time, volume }) => ({ x: time, y: volume ?? 0 })),
          yAxisID: 'volume',
          backgroundColor: style.getPropertyValue('--volume').trim(),
          barThickness: Math.min(12, Math.max(1, (640 * DAY_MS) / (last - first) - 1)),
        },
      ],
    },
    options: {
      parsing: false,
      normalized: true,
      animation: false,
      events: [],
      maintainAspectRatio: false,
      layout: { autoPadding: false },
      scales: {
        x: { type: 'linear', display: false, offset: false, min: first, max: last },
        y: { type: 'linear', display: false, min: base - (range * 52) / 158, max: base + (range * 168) / 158 },
        volume: { axis: 'y', type: 'linear', display: false, min: (-volume * 6) / 36, max: (volume * 214) / 36 },
      },
    },
  });
  const repaint = () => {
    const [price, bars] = chart.data.datasets;
    price.borderColor = style.color;
    price.backgroundColor = fill();
    bars.backgroundColor = style.getPropertyValue('--volume').trim();
    chart.update('none');
  };
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  window.addEventListener('mouse.rip:theme-changed', repaint);
  system.addEventListener('change', repaint);
  return () => {
    window.removeEventListener('mouse.rip:theme-changed', repaint);
    system.removeEventListener('change', repaint);
    chart.destroy();
  };
}
