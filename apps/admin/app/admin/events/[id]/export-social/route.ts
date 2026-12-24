import type { SocialArtFormat, SocialPost } from 'tropical-nomads-shared';
import { apiOrigin } from '@web/api-origin';
import { callPrivate } from '@web/remote-store';
import { loadAdminEventList } from '@web/admin/actions';
import { loadSocialPost, loadSocialPosts } from '../../../../../src/social-actions';
import { buildPartyExport, zipStore, type ExportAsset } from '../../../../../src/social-export';
import { loadProductionList } from '../../../../../src/production-actions';
import { readStaff } from '../../../../../src/staff';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function loadSocialApi() {
  return import('tropical-nomads-api/social');
}

function artFormatOf(asset: { format?: string }): SocialArtFormat {
  return asset.format === 'story' || asset.format === 'motion' ? asset.format : 'post';
}

function publishArt(
  assets: readonly { id: string; version: number; format: SocialArtFormat; contentType: string }[],
  post: SocialPost,
  format: SocialArtFormat,
) {
  const approvedId = format === 'post' ? post.approvedAssetId : format === 'story' ? post.approvedStoryAssetId : post.approvedMotionAssetId;
  return assets.find((asset) => asset.id === approvedId)
    ?? assets.filter((asset) => asset.format === format).sort((left, right) => right.version - left.version)[0];
}

async function readArt(staff: { role: 'admin' | 'designer'; actorId: string }, assetId: string): Promise<{ contentType: string; bytes: Uint8Array }> {
  if (apiOrigin()) {
    const art = await callPrivate<{ contentType: string; bytes: string }>('read-social-art', { assetId });
    return { contentType: art.contentType, bytes: Buffer.from(art.bytes, 'base64') };
  }
  return (await loadSocialApi()).readSocialArt(staff, assetId);
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const staff = await readStaff();
  if (typeof staff === 'string' || staff.role !== 'admin') {
    return new Response(null, { status: 404 });
  }
  const { id } = await context.params;
  try {
    const [parties, productions] = await Promise.all([loadAdminEventList(), loadProductionList()]);
    const party = parties.find((item) => item.id === id);
    if (!party) return new Response(null, { status: 404 });
    const production = productions.find((item) => item.partyId === party.id || item.id === party.id);
    const listed = await loadSocialPosts([party.id, party.event.id], production?.id);
    const posts = listed.filter((post) => post.type !== 'tbt' && (post.partyId === party.id || post.partyId === party.event.id || (production && post.productionId === production.id)));
    const packed = [];
    for (const post of posts) {
      const { assets } = await loadSocialPost(post.id);
      const briefAssets = assets.map((asset) => ({ ...asset, format: artFormatOf(asset) }));
      const selected = (['post', 'story', 'motion'] as const).flatMap((format) => {
        const asset = publishArt(briefAssets, post, format);
        return asset ? [asset] : [];
      });
      const exported: ExportAsset[] = [];
      for (const asset of selected) {
        const art = await readArt({ role: staff.role, actorId: staff.actorId }, asset.id);
        exported.push({ format: asset.format, contentType: art.contentType, bytes: art.bytes, version: asset.version });
      }
      packed.push({ post, assets: exported });
    }
    const pack = buildPartyExport(party.event.title, packed);
    return new Response(Buffer.from(zipStore(pack.files)), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${pack.zipName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
