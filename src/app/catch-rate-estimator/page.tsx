import { EstimatorPage, defaults } from './estimator-page';

// Prerendered. A setup in the address is read in the browser; a link that should carry its own title and social
// card is copied from the page and goes to ./s, which is rendered per request.
export const metadata = defaults;

export default function CatchRateEstimatorPage() {
  return <EstimatorPage />;
}
