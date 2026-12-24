import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { loadArtistProfiles } from '@web/artists/load';
import { loadAdminEventList } from '@web/admin/actions';
import { PostBrief } from '../../../src/components/PostBrief';
import { PostBriefModal } from '../../../src/components/PostBriefModal';
import { SocialLoading } from '../../../src/components/SocialUI';
import { loadSocialDesigners, loadSocialPost } from '../../../src/social-actions';
import { matchBriefArtist } from '../../../src/social-board';
import { readStaff } from '../../../src/staff';

export async function PostBriefRoute({ params, intercepted }: { params: Promise<{ postId: string }>; intercepted: boolean }) {
  const staff = await readStaff();
  if (staff === 'signed-out') redirect('/account/sign-in');
  if (staff === 'denied' || staff.role === 'door') redirect('/');
  const { postId } = await params;
  return (
    <PostBriefModal intercepted={intercepted}>
      <Suspense fallback={<SocialLoading brief />}>
        <SocialBrief postId={postId} admin={staff.role === 'admin'} viewerId={staff.actorId} />
      </Suspense>
    </PostBriefModal>
  );
}

async function SocialBrief({ postId, admin, viewerId }: { postId: string; admin: boolean; viewerId: string }) {
  const [{ post, assets }, artists, events, designers] = await Promise.all([
    loadSocialPost(postId), loadArtistProfiles(), admin ? loadAdminEventList() : [], admin ? loadSocialDesigners() : [],
  ]);
  const artist = matchBriefArtist(artists, post);
  const event = events.find(({ id, event }) => id === post.partyId || event.id === post.partyId);
  return (
    <PostBrief
      post={post}
      assets={assets}
      admin={admin}
      viewerId={viewerId}
      designers={designers}
      {...(event ? { event: { id: event.id, title: event.event.title } } : {})}
      {...(artist ? { artistId: artist.id } : {})}
      {...(artist?.links?.pressKit ? { pressKit: artist.links.pressKit } : {})}
      {...(artist?.bio ? { bio: artist.bio } : {})}
      {...(artist?.bioPt ? { bioPt: artist.bioPt } : {})}
    />
  );
}
