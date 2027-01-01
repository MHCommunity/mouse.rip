import { simulate, type CacheBoosts, type RunOptions, type Summary } from './calc';
import type { ValourRiftData } from '@/lib/valour-rift-mice';

export interface Request {
  id: number;
  options: RunOptions;
  data: ValourRiftData;
  runs: number;
  boosts: CacheBoosts;
}

export interface Reply {
  id: number;
  summary: Summary;
}

const scope = self as unknown as {
  addEventListener(type: 'message', listener: (event: MessageEvent<Request>) => void): void;
  postMessage(message: Reply): void;
};

scope.addEventListener('message', ({ data: request }) => {
  scope.postMessage({ id: request.id, summary: simulate(request.options, request.data, request.runs, request.boosts) });
});
