import { rememberTraversal } from './lib/list-history';

// Register before the router. It can mount the destination synchronously during popstate.
if (!window.navigation) window.addEventListener('popstate', rememberTraversal);
