/**
 * Known Shopify brand list — used server-side where Supabase DNS is unavailable.
 * Sourced from the Supabase brands table (shopify_store = true).
 */

export type ShopifyBrand = {
    name: string;
    domain: string;
    category: string;
};

export const SHOPIFY_BRANDS: ShopifyBrand[] = [
    // ── Original brands ────────────────────────────────────────────────────────
    { name: 'Snitch',              domain: 'www.snitch.co.in',        category: 'streetwear' },
    { name: 'Urban Monkey',        domain: 'urbanmonkey.com',         category: 'accessories' },
    { name: 'Bonkers Corner',      domain: 'bonkerscorner.com',       category: 'streetwear' },
    { name: 'Jaywalking',          domain: 'jaywalking.in',           category: 'streetwear' },
    { name: 'Bluorng',             domain: 'bluorng.com',             category: 'streetwear' },
    { name: 'Littlebox',           domain: 'littlebox.in',            category: 'womenswear' },
    { name: 'Freakins',            domain: 'freakins.com',            category: 'streetwear' },
    { name: 'BlissClub',           domain: 'blissclub.com',           category: 'athleisure' },
    { name: "Neeman's",            domain: 'www.neemans.com',         category: 'footwear' },
    { name: 'Berrylush',           domain: 'berrylush.com',           category: 'womenswear' },
    { name: 'The Loom',            domain: 'theloom.in',              category: 'ethnic-fusion' },
    { name: 'Doodlage',            domain: 'doodlage.in',             category: 'sustainable' },
    { name: 'Zymrat',              domain: 'zymrat.com',              category: 'athleisure' },
    { name: 'The Pant Project',    domain: 'thepantproject.com',      category: 'formals' },
    { name: 'Almost Gods',         domain: 'almostgods.com',          category: 'streetwear' },
    { name: 'Fugazee',             domain: 'fugazee.com',             category: 'streetwear' },
    { name: 'Huemn',               domain: 'huemn.in',                category: 'streetwear' },
    { name: 'Bhaane',              domain: 'bhaane.com',              category: 'contemporary' },
    { name: 'Creatures of Habit',  domain: 'creaturesofhabit.in',     category: 'contemporary' },
    { name: 'Bummer',              domain: 'bummer.in',               category: 'athleisure' },
    { name: 'Urban Suburban',      domain: 'urbansuburban.in',        category: 'streetwear' },
    { name: 'Suta',                domain: 'suta.in',                 category: 'ethnic-fusion' },
    { name: 'No Nasties',          domain: 'nonasties.in',            category: 'sustainable' },

    // ── New brands ─────────────────────────────────────────────────────────────
    { name: 'Technosport',         domain: 'technosport.in',          category: 'athleisure' },
    { name: 'boAt',                domain: 'boat-lifestyle.com',      category: 'electronics' },
    { name: 'Noise',               domain: 'gonoise.com',             category: 'electronics' },
    { name: 'Mokobara',            domain: 'mokobara.com',            category: 'accessories' },
    { name: 'Hiyest',              domain: 'hiyest.com',              category: 'streetwear' },
    { name: 'Rabitual',            domain: 'rabitual.com',            category: 'streetwear' },
    { name: 'Rare Rabbit',         domain: 'rarerabbit.com',          category: 'contemporary' },
    { name: 'TshirtsBuddy',        domain: 'tshirtsbuddy.com',        category: 'streetwear' },
    { name: 'Warping Theories',    domain: 'warpingtheories.com',     category: 'streetwear' },
    { name: 'NorBlackNorWhite',    domain: 'norblacknorwhite.com',    category: 'streetwear' },
    { name: 'Capsul',              domain: 'capsul.in',               category: 'streetwear' },
    { name: 'Super Kicks',         domain: 'superkicks.in',           category: 'footwear' },
    { name: 'DailyObjects',        domain: 'dailyobjects.com',        category: 'accessories' },
    { name: 'Alicia Souza',        domain: 'aliciasouza.com',         category: 'lifestyle' },
    { name: 'Giva',                domain: 'giva.co',                 category: 'jewelry' },
    { name: 'Melorra',             domain: 'melorra.com',             category: 'jewelry' },
    { name: 'Bombay Trooper',      domain: 'bombaytrooper.com',       category: 'streetwear' },
];

// ─── Live product fetcher (server-safe, no Supabase) ─────────────────────────

const productCache = new Map<string, { data: any[]; expires: number }>();

export async function fetchLiveProducts(brands = SHOPIFY_BRANDS, perBrand = 10): Promise<any[]> {
    const results = await Promise.allSettled(
        brands.map(async (brand) => {
            const key = `live:${brand.domain}`;
            const hit = productCache.get(key);
            if (hit && hit.expires > Date.now()) return hit.data;

            try {
                const res = await fetch(`https://${brand.domain}/products.json?limit=${perBrand}`, {
                    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FashionBot/1.0)' },
                    signal: AbortSignal.timeout(4000),
                });
                if (!res.ok) return [];
                const { products = [] } = await res.json();

                const mapped = products
                    .filter((p: any) => p.images?.[0]?.src && parseFloat(p.variants?.[0]?.price || '0') > 100)
                    .map((p: any) => ({
                        id: `${brand.domain}-${p.id}`,
                        brand_id: brand.domain,
                        brand_name: brand.name,
                        brand_category: brand.category,
                        product_id: String(p.id),
                        product_name: p.title,
                        slug: p.handle,
                        price: parseFloat(p.variants?.[0]?.price || '0'),
                        compare_at_price: p.variants?.[0]?.compare_at_price
                            ? parseFloat(p.variants[0].compare_at_price) : null,
                        primary_image_url: p.images[0].src,
                        product_page_url: `https://${brand.domain}/products/${p.handle}`,
                        in_stock: p.variants?.some((v: any) => v.available) ?? true,
                        category: brand.category,
                        tags: Array.isArray(p.tags) ? p.tags : [],
                        source_type: 'shopify',
                        created_at: p.created_at || new Date().toISOString(),
                    }));

                productCache.set(key, { data: mapped, expires: Date.now() + 10 * 60 * 1000 });
                return mapped;
            } catch {
                return [];
            }
        })
    );

    return results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
}
