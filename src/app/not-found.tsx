import { notFoundMetadata } from '@/seo';
import { NotFoundContent } from './not-found-content';

export const metadata = notFoundMetadata();

export default function NotFound() {
  return <NotFoundContent />;
}
