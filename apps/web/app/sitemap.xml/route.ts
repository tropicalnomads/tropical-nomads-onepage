import { sitemapXml } from '../../src/seo/sitemap.ts';

export async function GET(): Promise<Response> {
  return new Response(await sitemapXml(), {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
}
