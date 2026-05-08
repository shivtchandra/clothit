import { NextRequest, NextResponse } from 'next/server';

// ─── In-memory product cache (5 min TTL) ─────────────────────────────────────
const cache = new Map<string, { data: any[]; expires: number }>();
function fromCache(key: string) {
    const e = cache.get(key);
    return e && e.expires > Date.now() ? e.data : null;
}
function toCache(key: string, data: any[]) {
    cache.set(key, { data, expires: Date.now() + 5 * 60 * 1000 });
}

// ─── Fetch one Shopify store ──────────────────────────────────────────────────
async function fetchShopifyStore(entry: { id: string; name: string; domain: string; category: string }, perStore = 8) {
    const cacheKey = `shop:${entry.domain}`;
    const cached = fromCache(cacheKey);
    if (cached) return cached;

    try {
        const res = await fetch(`https://${entry.domain}/products.json?limit=${perStore}`, {
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FashionBot/1.0)' },
            signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) return [];
        const { products = [] } = await res.json();

        const result = products
            .filter((p: any) => p.images?.[0]?.src && parseFloat(p.variants?.[0]?.price || '0') > 50)
            .map((p: any) => ({
                id: `${entry.id}-${p.id}`,
                brand_id: entry.id,
                brand_name: entry.name,
                brand_category: entry.category,
                product_id: String(p.id),
                product_name: p.title,
                slug: p.handle,
                price: parseFloat(p.variants?.[0]?.price || '0'),
                compare_at_price: p.variants?.[0]?.compare_at_price
                    ? parseFloat(p.variants[0].compare_at_price) : null,
                currency: 'INR',
                description: (p.body_html || '').replace(/<[^>]*>/g, '').slice(0, 200),
                primary_image_url: p.images[0].src,
                product_page_url: `https://${entry.domain}/products/${p.handle}`,
                in_stock: p.variants?.some((v: any) => v.available) ?? true,
                available_sizes: [],
                available_colors: [],
                category: entry.category,
                tags: Array.isArray(p.tags) ? p.tags : (p.tags ? String(p.tags).split(',').map((t: string) => t.trim()).filter(Boolean) : []),
                source_type: 'shopify',
                created_at: p.created_at || new Date().toISOString(),
            }));

        toCache(cacheKey, result);
        return result;
    } catch (e: any) {
        console.error(`[shopify] ${entry.domain} error:`, e?.message || e);
        return [];
    }
}

// ─── GET /api/products?shops=[json] ──────────────────────────────────────────
//  `shops` = JSON array of { id, name, domain, category }
//  Browser builds this from the Supabase brands list, so server never calls Supabase
export async function GET(request: NextRequest) {
    try {
        const sp = request.nextUrl.searchParams;
        const limit = parseInt(sp.get('limit') || '200');
        const shopsParam = sp.get('shops');
        const brandId = sp.get('brand_id');

        if (!shopsParam && !brandId) {
            return NextResponse.json({ products: [], total: 0,
                hint: 'Pass ?shops=[{id,name,domain,category},...] or ?brand_id=&domain=' });
        }

        // Single-brand request
        if (brandId) {
            const domain = sp.get('domain');
            const name = sp.get('name') || '';
            const category = sp.get('category') || '';
            if (!domain) return NextResponse.json({ products: [], total: 0 });
            const products = await fetchShopifyStore({ id: brandId, name, domain, category }, 50);
            return NextResponse.json({ products, total: products.length }, {
                headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
            });
        }

        // Batch request: browser passes all shops as JSON
        let shops: { id: string; name: string; domain: string; category: string }[] = [];
        try { shops = JSON.parse(shopsParam!); } catch (e) {
            console.error('[products] JSON parse failed:', e, 'raw:', shopsParam?.slice(0, 100));
            return NextResponse.json({ products: [], total: 0 });
        }
        const settled = await Promise.allSettled(
            shops.slice(0, 30).map(s => fetchShopifyStore(s, 8))
        );

        const allProducts: any[] = [];
        settled.forEach(r => { if (r.status === 'fulfilled') allProducts.push(...r.value); });

        const result = allProducts
            .filter(p => p.price > 50 && p.primary_image_url)
            .sort(() => Math.random() - 0.5)
            .slice(0, limit);

        return NextResponse.json({ products: result, total: result.length }, {
            headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
        });
    } catch (error: any) {
        console.error('[products API]', error);
        return NextResponse.json({ error: error.message, products: [], total: 0 }, { status: 500 });
    }
}
