'use client';

import { AdminRouteError } from '../../../../src/components/AdminRouteError';
import { PostBriefModal } from '../../../../src/components/PostBriefModal';

export default function BriefError({ retry }: { retry: () => void }) {
  return <PostBriefModal intercepted><AdminRouteError retry={retry} /></PostBriefModal>;
}
