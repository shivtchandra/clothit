/**
 * supabase-catalog.ts
 * Single source of truth for brands + products, backed by Supabase.
 * Replaces firebase-catalog for all data fetching on the homepage and APIs.
 */

import { supabase } from './supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

export type Brand = {
    id: string;
    name: string;
    slug: string;
    website_url: string;
    instagram_handle: string;
    shopify_store: boolean;
    primary_category: string;
    price_band: string;
    description: string;
    logo_url: string;
    instagram_native: boolean;
    meta_ads_active: boolean;
    total_clicks: number;
    is_active: boolean;
    created_at: string;
    tags: { id: string; name: string; slug: string }[];
};

export type CatalogProduct = {
    id: string;
    brand_id: string;
    brand_name: string;
    brand_category: string;
    product_id: string;
    product_name: string;
    slug: string;
    price: number;
    compare_at_price: number | null;
    currency: string;
    description: string;
    primary_image_url: string;
    product_page_url: string;
    in_stock: boolean;
    available_sizes: string[];
    available_colors: string[];
    category: string;
    tags: string[];
    source_type: string;
    created_at: string;
};

// ─── In-process cache (avoids re-fetching on every hot request) ───────────────

type CacheEntry<T> = { data: T; expiresAt: number };
const cache = new Map<string, CacheEntry<any>>();
const TTL = 5 * 60 * 1000; // 5 minutes

function fromCache<T>(key: string): T | null {
    const entry = cache.get(key);
    if (entry && entry.expiresAt > Date.now()) return entry.data as T;
    return null;
}
function toCache<T>(key: string, data: T) {
    cache.set(key, { data, expiresAt: Date.now() + TTL });
}

// ─── Brands ──────────────────────────────────────────────────────────────────

export async function fetchBrands(params: {
    limit?: number;
    sort?: 'popular' | 'new' | 'relevance';
    category?: string;
    tags?: string[];
    search?: string;
} = {}): Promise<Brand[]> {
    const { limit = 200, sort = 'relevance', category, tags, search } = params;
    const cacheKey = `brands:${JSON.stringify(params)}`;
    const cached = fromCache<Brand[]>(cacheKey);
    if (cached) return cached;

    // Fetch brands + their tags via join
    let query = supabase
        .from('brands')
        .select(`
            id, name, slug, website_url, instagram_handle, shopify_store,
            primary_category, price_band, description, logo_url,
            instagram_native, meta_ads_active, total_clicks, is_active, created_at,
            brand_tags ( tags ( id, name, slug ) )
        `)
        .eq('is_active', true)
        .limit(limit);

    if (category) query = query.eq('primary_category', category);
    if (search) query = query.ilike('name', `%${search}%`);
    if (sort === 'popular') query = query.order('total_clicks', { ascending: false });
    else if (sort === 'new') query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
        console.error('[supabase] brands fetch error:', error.message);
        return [];
    }

    // Flatten brand_tags join
    const brands: Brand[] = (data || []).map((row: any) => ({
        ...row,
        tags: (row.brand_tags || [])
            .map((bt: any) => bt.tags)
            .filter(Boolean)
            .flat(),
    }));

    // Filter by tag slugs client-side (simpler than a complex join filter)
    const result = tags && tags.length
        ? brands.filter(b => tags.some(ts => b.tags.some(t => t.slug === ts)))
        : brands;

    toCache(cacheKey, result);
    return result;
}

// ─── Products ─────────────────────────────────────────────────────────────────

export async function fetchProducts(params: {
    limit?: number;
    offset?: number;
    brandId?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: 'new' | 'price_asc' | 'price_desc';
} = {}): Promise<{ products: CatalogProduct[]; total: number }> {
    const { limit = 100, offset = 0, brandId, category, minPrice, maxPrice, sort = 'new' } = params;
    const cacheKey = `products:${JSON.stringify(params)}`;
    const cached = fromCache<{ products: CatalogProduct[]; total: number }>(cacheKey);
    if (cached) return cached;

    // First get brands for name/category enrichment
    const brands = await fetchBrands({ limit: 500 });
    const brandMap = new Map(brands.map(b => [b.id, b]));

    let query = supabase
        .from('products')
        .select(`
            id, brand_id, product_id, product_name, slug, price, compare_at_price,
            currency, description, primary_image_url, product_page_url,
            in_stock, available_sizes, available_colors, category, tags,
            source_type, created_at
        `, { count: 'exact' })
        .eq('in_stock', true)
        .eq('is_stale', false)
        .not('primary_image_url', 'is', null)
        .neq('primary_image_url', '')
        .limit(limit)
        .range(offset, offset + limit - 1);

    if (brandId) query = query.eq('brand_id', brandId);
    if (category) query = query.eq('category', category);
    if (minPrice !== undefined) query = query.gte('price', minPrice);
    if (maxPrice !== undefined) query = query.lte('price', maxPrice);

    if (sort === 'price_asc') query = query.order('price', { ascending: true });
    else if (sort === 'price_desc') query = query.order('price', { ascending: false });
    else query = query.order('created_at', { ascending: false });

    const { data, error, count } = await query;

    if (error) {
        console.error('[supabase] products fetch error:', error.message);
        return { products: [], total: 0 };
    }

    const products: CatalogProduct[] = (data || []).map((row: any) => {
        const brand = brandMap.get(row.brand_id);
        return {
            ...row,
            brand_name: brand?.name || '',
            brand_category: brand?.primary_category || row.category || '',
            available_sizes: row.available_sizes || [],
            available_colors: row.available_colors || [],
            tags: row.tags || [],
        };
    });

    const result = { products, total: count ?? products.length };
    toCache(cacheKey, result);
    return result;
}

// ─── Convenience: fetch everything the homepage needs in 2 parallel calls ─────

export async function fetchHomepageData() {
    const [brands, { products }] = await Promise.all([
        fetchBrands({ limit: 200, sort: 'popular' }),
        fetchProducts({ limit: 300, sort: 'new' }),
    ]);
    return { brands, products };
}
