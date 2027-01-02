import { z } from 'zod';

// Even Zod’s check for eval triggers a CSP report. Disable it before building any archive schemas.
if (typeof window !== 'undefined') z.config({ jitless: true });

export { z };
