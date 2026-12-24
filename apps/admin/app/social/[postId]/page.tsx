import { PostBriefRoute } from './PostBriefRoute';

export const dynamic = 'force-dynamic';

export default function SocialPostPage({ params }: { params: Promise<{ postId: string }> }) {
  return <PostBriefRoute params={params} intercepted={false} />;
}
