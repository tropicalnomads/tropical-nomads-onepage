import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { loadArtistProfiles } from '@web/artists/load';
import { loadAdminEventList } from '@web/admin/actions';
import { PostBrief } from '../../../src/components/PostBrief';
import { PostBriefModal } from '../../../src/components/PostBriefModal';
import { SocialLoading } from '../../../src/components/SocialUI';
import { loadProductionList } from '../../../src/production-actions';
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
        <SocialBrief postId={postId} admin={staff.role === 'admin'} viewerId={staff.actorId} intercepted={intercepted} />
      </Suspense>
    </PostBriefModal>
  );
}

async function SocialBrief({ postId, admin, viewerId, intercepted }: { postId: string; admin: boolean; viewerId: string; intercepted: boolean }) {
  const [{ post, assets }, artists, events, productions, designers] = await Promise.all([
    loadSocialPost(postId), loadArtistProfiles(), admin ? loadAdminEventList() : [], admin ? loadProductionList() : [], admin ? loadSocialDesigners() : [],
  ]);
  const artist = matchBriefArtist(artists, post);
  const event = events.find(({ id, event }) => id === post.partyId || event.id === post.partyId)
    ?? productions.flatMap((production) => production.partyId === post.partyId || production.id === post.partyId
      ? [{ id: production.partyId ?? production.id, event: { title: production.title } }] : [])[0];
  const parties = [
    ...productions.map((production) => ({ id: production.partyId ?? production.id, title: production.title, date: production.dateStart.slice(0, 10) })),
    ...events.filter((party) => party.event.external !== true).map((party) => ({ id: party.id, title: party.event.title, date: party.event.dateStart.slice(0, 10) })),
  ].filter((party, index, list) => list.findIndex((item) => item.id === party.id) === index);
  return (
    <PostBrief
      post={post}
      assets={assets}
      admin={admin}
      viewerId={viewerId}
      designers={designers}
      parties={parties}
      intercepted={intercepted}
      {...(event ? { event: { id: event.id, title: event.event.title } } : {})}
      {...(artist ? { artistId: artist.id } : {})}
      {...(artist?.links?.pressKit ? { pressKit: artist.links.pressKit } : {})}
      {...(artist?.bio ? { bio: artist.bio } : {})}
      {...(artist?.bioPt ? { bioPt: artist.bioPt } : {})}
    />
  );
}
