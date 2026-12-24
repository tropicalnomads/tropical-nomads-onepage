import { PostBriefRoute } from '../../../social/[postId]/PostBriefRoute';

export default function InterceptedSocialPostPage({ params }: { params: Promise<{ postId: string }> }) {
  return <PostBriefRoute params={params} intercepted />;
}
