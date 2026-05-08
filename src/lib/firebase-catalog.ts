import { readFile } from 'fs/promises';
import path from 'path';
import {
    FieldValue,
} from 'firebase-admin/firestore';
import { BrandWithTags, Category, Tag } from '@/types/database';
import { slugify, sortBrandsByScore } from '@/lib/utils';
import { getAdminFirestore } from '@/lib/firebase-admin';

const FIREBASE_PROJECT = 'loth-dce26';
const FIREBASE_API_KEY = 'AIzaSyBWxFButejeH_hx3ZoJJOc8FXxMCkfsSAU';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`;

const firestoreDocCache = new Map<string, { docs: any[]; expiresAt: number }>();
const FIRESTORE_TTL_MS = 1000 * 60 * 60; // 1 hour
let firestoreQuotaBlockedUntil = 0;

async function firestoreGet(collectionName: string, pageSize = 600): Promise<any[]> {
    const cached = firestoreDocCache.get(collectionName);
    if (cached && cached.expiresAt > Date.now()) return cached.docs;

    // If we recently got rate-limited, skip Firestore entirely for 10 min
    if (Date.now() < firestoreQuotaBlockedUntil) return [];

    try {
        const url = `${FIRESTORE_BASE}/${collectionName}?pageSize=${pageSize}&key=${FIREBASE_API_KEY}`;
        const res = await fetch(url, { next: { revalidate: 3600 } });

        if (res.status === 429) {
            firestoreQuotaBlockedUntil = Date.now() + 1000 * 60 * 10;
            console.warn(`Firestore quota hit on '${collectionName}' — backing off 10min`);
            return [];
        }
        if (!res.ok) return [];

        const json = await res.json();
        const docs = json.documents || [];
        firestoreDocCache.set(collectionName, { docs, expiresAt: Date.now() + FIRESTORE_TTL_MS });
        return docs;
    } catch {
        return [];
    }
}

function fromFirestoreValue(val: any): any {
    if (!val) return null;
    if ('stringValue' in val) return val.stringValue;
    if ('integerValue' in val) return parseInt(val.integerValue);
    if ('doubleValue' in val) return val.doubleValue;
    if ('booleanValue' in val) return val.booleanValue;
    if ('arrayValue' in val) return (val.arrayValue.values || []).map(fromFirestoreValue);
    if ('mapValue' in val) return fromFirestoreDoc({ fields: val.mapValue.fields || {} });
    if ('timestampValue' in val) return val.timestampValue;
    if ('nullValue' in val) return null;
    return null;
}

function fromFirestoreDoc(doc: any): Record<string, any> {
    const fields = doc.fields || {};
    const out: Record<string, any> = {};
    for (const [key, val] of Object.entries(fields)) {
        out[key] = fromFirestoreValue(val as any);
    }
    return out;
}

type SeedBrand = {
    name: string;
    url: string;
    category: string;
    price: '₹' | '₹₹' | '₹₹₹' | '₹₹₹₹';
    shopify: boolean;
    metaAds: boolean;
    instagram: string;
};

type CatalogProduct = {
    id: string;
    brand_id: string;
    brand_name: string;
    brand_category?: string;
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
    subcategory: string;
    tags: string[];
    source_type: string;
    last_fetched_at: string;
    is_stale: boolean;
    created_at: string;
    updated_at: string;
};

type CatalogData = {
    brands: BrandWithTags[];
    categories: Category[];
    tags: Tag[];
    products: CatalogProduct[];
    source: 'firestore' | 'local-seed';
};

let cache: { expiresAt: number; data: CatalogData } | null = null;
const brandMediaCache = new Map<string, { imageUrl: string; productUrl?: string; logoUrl?: string; expiresAt: number }>();

const categoryImages: Record<string, string> = {
    streetwear: 'https://images.unsplash.com/photo-1523398002811-999ca8dec234?w=800&q=80',
    formals: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=800&q=80',
    'ethnic-fusion': 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=800&q=80',
    athleisure: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=800&q=80',
    accessories: 'https://images.unsplash.com/photo-1606760227091-3dd870d97f1d?w=800&q=80',
    footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
    womenswear: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&q=80',
    contemporary: 'https://images.unsplash.com/photo-1558171813-4c088753af8f?w=800&q=80',
    sustainable: 'https://images.unsplash.com/photo-1532453288672-3a27e9be9efd?w=800&q=80',
    kidswear: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=800&q=80',
    lifestyle: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80',
    outdoor: 'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=800&q=80',
};

function getFallbackBrandImage(brand: Pick<BrandWithTags, 'slug' | 'primary_category'>): string {
    return `https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=900&q=80&sig=${encodeURIComponent(brand.slug || brand.primary_category)}`;
}

function toIso(value: any, fallback: string): string {
    if (!value) return fallback;
    if (typeof value === 'string') return value;
    if (typeof value?.toDate === 'function') return value.toDate().toISOString();
    if (typeof value?.seconds === 'number') return new Date(value.seconds * 1000).toISOString();
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

export function inferBrandTags(brand: SeedBrand | BrandWithTags): string[] {
    const tags = new Set<string>();
    const isShopify = 'shopify_store' in brand ? brand.shopify_store : brand.shopify;
    const isInstagramNative = 'instagram_native' in brand ? brand.instagram_native : true;
    const hasMetaAds = 'meta_ads_active' in brand ? brand.meta_ads_active : brand.metaAds;
    const category = 'primary_category' in brand ? brand.primary_category : brand.category;

    if (isShopify) tags.add('shopify-backed');
    if (isInstagramNative) tags.add('instagram-native');
    if (hasMetaAds) tags.add('meta-ads');
    if (category === 'sustainable') tags.add('sustainable');

    if (['streetwear', 'contemporary', 'womenswear'].includes(category) && hasMetaAds) {
        tags.add('limited-drops');
    }

    return Array.from(tags);
}

export function buildTagCatalog(): Tag[] {
    const now = new Date().toISOString();
    return [
        { id: 'limited-drops', name: 'limited-drops', slug: 'limited-drops', category: 'shopping-style', created_at: now },
        { id: 'shopify-backed', name: 'shopify-backed', slug: 'shopify-backed', category: 'platform', created_at: now },
        { id: 'instagram-native', name: 'instagram-native', slug: 'instagram-native', category: 'signal', created_at: now },
        { id: 'meta-ads', name: 'meta-ads', slug: 'meta-ads', category: 'signal', created_at: now },
        { id: 'sustainable', name: 'sustainable', slug: 'sustainable', category: 'aesthetic', created_at: now },
    ];
}

function normalizeBrand(data: any, id: string, tags: Tag[] = []): BrandWithTags {
    const now = new Date().toISOString();
    return {
        id,
        name: data.name || 'Unknown Brand',
        slug: data.slug || slugify(data.name || id),
        website_url: data.website_url || data.url || '#',
        instagram_handle: data.instagram_handle || data.instagram || '',
        shopify_store: Boolean(data.shopify_store ?? data.shopify ?? false),
        primary_category: data.primary_category || data.category || 'fashion',
        price_band: data.price_band || data.price || '₹₹',
        description: data.description || '',
        logo_url: data.logo_url || '',
        brand_color: data.brand_color || '',
        discovered_via: data.discovered_via || 'firebase',
        discovery_date: toIso(data.discovery_date, now),
        last_validated: toIso(data.last_validated, now),
        is_active: data.is_active !== false,
        instagram_native: data.instagram_native !== false,
        meta_ads_active: Boolean(data.meta_ads_active ?? data.metaAds ?? false),
        drop_scarcity_language: Boolean(data.drop_scarcity_language ?? false),
        influencer_driven: Boolean(data.influencer_driven ?? false),
        founder_led_branding: Boolean(data.founder_led_branding ?? false),
        total_clicks: Number(data.total_clicks || 0),
        last_click_at: data.last_click_at ? toIso(data.last_click_at, now) : undefined,
        created_at: toIso(data.created_at, now),
        updated_at: toIso(data.updated_at, now),
        tags,
    };
}

function normalizeCategory(data: any, id: string, displayOrder: number): Category {
    return {
        id,
        name: data.name || id,
        slug: data.slug || slugify(data.name || id),
        description: data.description || '',
        display_order: Number(data.display_order ?? displayOrder),
        created_at: toIso(data.created_at, new Date().toISOString()),
    };
}

function normalizeTag(data: any, id: string): Tag {
    return {
        id,
        name: data.name || id,
        slug: data.slug || slugify(data.name || id),
        category: data.category || 'general',
        applicable_to: data.applicable_to || '',
        created_at: toIso(data.created_at, new Date().toISOString()),
    };
}

function normalizeProduct(data: any, id: string): CatalogProduct {
    const now = new Date().toISOString();
    const productName = data.product_name || data.title || data.name || 'Untitled Product';
    return {
        id,
        brand_id: data.brand_id || '',
        brand_name: data.brand_name || '',
        brand_category: data.brand_category || '',
        product_id: data.product_id || id,
        product_name: productName,
        slug: data.slug || slugify(productName),
        price: Number(data.price || 0),
        compare_at_price: data.compare_at_price ? Number(data.compare_at_price) : null,
        currency: data.currency || 'INR',
        description: data.description || '',
        primary_image_url: data.primary_image_url || data.image_url || '',
        product_page_url: data.product_page_url || data.product_url || '#',
        in_stock: data.in_stock !== false,
        available_sizes: Array.isArray(data.available_sizes) ? data.available_sizes : [],
        available_colors: Array.isArray(data.available_colors) ? data.available_colors : [],
        category: data.category || data.primary_category || 'fashion',
        subcategory: data.subcategory || data.product_type || 'essentials',
        tags: Array.isArray(data.tags) ? data.tags : [],
        source_type: data.source_type || data.source || 'firestore',
        last_fetched_at: toIso(data.last_fetched_at, now),
        is_stale: Boolean(data.is_stale ?? false),
        created_at: toIso(data.created_at, now),
        updated_at: toIso(data.updated_at, now),
    };
}

export async function loadSeedBrands(): Promise<SeedBrand[]> {
    const filePath = path.join(process.cwd(), 'scripts', 'seed-brands.ts');
    const source = await readFile(filePath, 'utf8');
    const match = source.match(/const ALL_BRANDS = \[([\s\S]*?)\];\n\nconsole\.log/);

    if (!match) {
        throw new Error('Could not load seed brands from scripts/seed-brands.ts');
    }

    return new Function(`return [${match[1]}];`)() as SeedBrand[];
}

function extractDomain(url: string): string {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url.replace(/^https?:\/\//, '').replace(/^www\./, '');
    }
}

function resolveUrl(baseUrl: string, candidate?: string | null): string | null {
    if (!candidate) return null;

    try {
        return new URL(candidate, baseUrl).toString();
    } catch {
        return null;
    }
}

function extractHtmlLogoCandidates(html: string, baseUrl: string, brand: BrandWithTags): string[] {
    const candidates: string[] = [];
    const lowerBrandName = brand.name.toLowerCase();
    const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;

    for (const match of html.matchAll(imgRegex)) {
        const tag = match[0];
        const src = resolveUrl(baseUrl, match[1]);
        if (!src) continue;

        const lowerTag = tag.toLowerCase();
        const looksLikeLogo = lowerTag.includes('logo')
            || lowerTag.includes('brand')
            || lowerTag.includes(lowerBrandName)
            || lowerTag.includes('navbar');

        if (looksLikeLogo) {
            candidates.push(src);
        }
    }

    const metaLogoMatch = html.match(/<meta[^>]+(?:property|name)=["'](?:og:logo|twitter:logo|og:image)["'][^>]+content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:logo|twitter:logo|og:image)["']/i);
    const metaLogo = resolveUrl(baseUrl, metaLogoMatch?.[1]);
    if (metaLogo) {
        candidates.unshift(metaLogo);
    }

    return Array.from(new Set(candidates));
}

function extractIconCandidates(html: string, baseUrl: string): string[] {
    const icons: string[] = [];
    const linkRegex = /<link[^>]+rel=["']([^"']+)["'][^>]+href=["']([^"']+)["'][^>]*>/gi;

    for (const match of html.matchAll(linkRegex)) {
        const rel = match[1].toLowerCase();
        if (!rel.includes('icon')) continue;

        const iconUrl = resolveUrl(baseUrl, match[2]);
        if (iconUrl) icons.push(iconUrl);
    }

    return Array.from(new Set(icons));
}

async function fetchShopifyBrandMedia(brand: BrandWithTags): Promise<{ imageUrl: string; productUrl?: string; logoUrl?: string } | null> {
    try {
        const domain = extractDomain(brand.website_url);
        const [productResponse, homepageResponse] = await Promise.all([
            fetch(`https://${domain}/products.json?limit=1`, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)',
                },
                signal: AbortSignal.timeout(5000),
                cache: 'force-cache',
            }),
            fetch(brand.website_url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)',
                },
                signal: AbortSignal.timeout(5000),
                cache: 'force-cache',
            }).catch(() => null),
        ]);

        if (!productResponse.ok) return null;

        const data = await productResponse.json();
        const product = data.products?.[0];
        const imageUrl = product?.images?.[0]?.src;

        if (!imageUrl) return null;

        let logoUrl: string | undefined;
        if (homepageResponse?.ok) {
            const html = await homepageResponse.text();
            logoUrl = extractHtmlLogoCandidates(html, brand.website_url, brand)[0]
                || extractIconCandidates(html, brand.website_url)[0];
        }

        return {
            imageUrl,
            productUrl: product?.handle ? `https://${domain}/products/${product.handle}` : undefined,
            logoUrl,
        };
    } catch {
        return null;
    }
}

async function fetchOgBrandMedia(brand: BrandWithTags): Promise<{ imageUrl: string; logoUrl?: string } | null> {
    try {
        const response = await fetch(brand.website_url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)',
            },
            signal: AbortSignal.timeout(5000),
            cache: 'force-cache',
        });

        if (!response.ok) return null;

        const html = await response.text();
        const match = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i)
            || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);

        const imageUrl = resolveUrl(brand.website_url, match?.[1]);
        const logoUrl = extractHtmlLogoCandidates(html, brand.website_url, brand)[0]
            || extractIconCandidates(html, brand.website_url)[0];

        return imageUrl ? { imageUrl, logoUrl } : (logoUrl ? { imageUrl: getFallbackBrandImage(brand), logoUrl } : null);
    } catch {
        return null;
    }
}

type BrandMedia = { imageUrl: string; productUrl?: string; logoUrl?: string };

async function getBrandMedia(brand: BrandWithTags): Promise<BrandMedia> {
    const cached = brandMediaCache.get(brand.id);
    if (cached && cached.expiresAt > Date.now()) {
        return {
            imageUrl: cached.imageUrl,
            productUrl: cached.productUrl,
            logoUrl: cached.logoUrl,
        };
    }

    const liveMedia: BrandMedia | null = brand.shopify_store
        ? await fetchShopifyBrandMedia(brand)
        : await fetchOgBrandMedia(brand);

    const result: BrandMedia = liveMedia || {
        imageUrl: getFallbackBrandImage(brand),
        productUrl: `${brand.website_url.replace(/\/$/, '')}/collections/all`,
        logoUrl: resolveUrl(brand.website_url, '/favicon.ico') || undefined,
    };

    brandMediaCache.set(brand.id, {
        imageUrl: result.imageUrl,
        productUrl: result.productUrl,
        logoUrl: result.logoUrl,
        expiresAt: Date.now() + 1000 * 60 * 60 * 6,
    });

    return result;
}

function generateFallbackProducts(brands: BrandWithTags[]): CatalogProduct[] {
    const templates: Record<string, string[]> = {
        streetwear: ['Graphic Tee', 'Oversized Shirt', 'Relaxed Cargo'],
        womenswear: ['Slip Dress', 'Cropped Top', 'Wide-Leg Trouser'],
        contemporary: ['Structured Blazer', 'Minimal Shirt', 'Tailored Pant'],
        athleisure: ['Training Tee', 'Performance Legging', 'Track Pant'],
        'ethnic-fusion': ['Printed Kurta', 'Festive Co-ord', 'Draped Set'],
        accessories: ['Leather Tote', 'Statement Sunglasses', 'Canvas Cap'],
        footwear: ['Low-Top Sneaker', 'Street Sandal', 'Chunky Mule'],
        formals: ['Oxford Shirt', 'Smart Trouser', 'Weekend Blazer'],
        sustainable: ['Organic Cotton Tee', 'Upcycled Shirt', 'Relaxed Pants'],
        kidswear: ['Play Set', 'Printed Tee', 'Easy Shorts'],
        lifestyle: ['Studio Tote', 'Home Robe', 'Travel Pouch'],
        outdoor: ['Utility Jacket', 'Trail Tee', 'Cargo Shorts'],
        fashion: ['Signature Tee', 'Core Shirt', 'Daily Trouser'],
    };

    const priceBands: Record<string, [number, number]> = {
        '₹': [599, 1299],
        '₹₹': [1299, 2499],
        '₹₹₹': [2499, 4999],
        '₹₹₹₹': [4999, 9999],
    };

    return brands.flatMap((brand, index) => {
        const names = templates[brand.primary_category] || templates.fashion;
        const [minPrice, maxPrice] = priceBands[brand.price_band] || priceBands['₹₹'];

        return names.map((baseName, itemIndex) => {
            const price = minPrice + ((index + itemIndex) % 5) * Math.round((maxPrice - minPrice) / 4);
            const compareAtPrice = price + Math.round(price * 0.18);
            const createdAt = new Date(Date.now() - ((index * 3) + itemIndex) * 86400000).toISOString();

            return {
                id: `${brand.id}-${itemIndex + 1}`,
                brand_id: brand.id,
                brand_name: brand.name,
                brand_category: brand.primary_category,
                product_id: `${brand.id}-${itemIndex + 1}`,
                product_name: `${brand.name} ${baseName}`,
                slug: slugify(`${brand.name}-${baseName}`),
                price,
                compare_at_price: compareAtPrice,
                currency: 'INR',
                description: `${baseName} from ${brand.name}, surfaced from the local fallback catalog while Firebase data is syncing.`,
                primary_image_url: getFallbackBrandImage(brand),
                product_page_url: `${brand.website_url.replace(/\/$/, '')}/collections/all`,
                in_stock: true,
                available_sizes: ['S', 'M', 'L'],
                available_colors: ['Black', 'White'],
                category: brand.primary_category,
                subcategory: slugify(baseName),
                tags: inferBrandTags(brand),
                source_type: 'fallback',
                last_fetched_at: createdAt,
                is_stale: false,
                created_at: createdAt,
                updated_at: createdAt,
            };
        });
    });
}

async function buildLocalCatalog(): Promise<CatalogData> {
    const seedBrands = await loadSeedBrands();
    const tags = buildTagCatalog();
    const tagMap = new Map(tags.map(tag => [tag.slug, tag]));
    const now = Date.now();

    const brands = seedBrands.map((brand, index) => {
        const createdAt = new Date(now - index * 86400000).toISOString();
        const brandTags = inferBrandTags(brand)
            .map(tagSlug => tagMap.get(tagSlug))
            .filter(Boolean) as Tag[];

        return normalizeBrand({
            id: slugify(brand.name),
            name: brand.name,
            slug: slugify(brand.name),
            website_url: brand.url,
            instagram_handle: brand.instagram,
            shopify_store: brand.shopify,
            primary_category: brand.category,
            price_band: brand.price,
            instagram_native: true,
            meta_ads_active: brand.metaAds,
            total_clicks: Math.max(0, 900 - index * 3),
            created_at: createdAt,
            updated_at: createdAt,
        }, slugify(brand.name), brandTags);
    });

    const categories = Array.from(new Set(brands.map(brand => brand.primary_category)))
        .sort()
        .map((category, index) => normalizeCategory({ name: category, slug: category }, category, index + 1));

    const products = generateFallbackProducts(brands);

    return {
        brands,
        categories,
        tags,
        products,
        source: 'local-seed',
    };
}

async function buildFirestoreCatalogClient(): Promise<CatalogData | null> {
    try {
        const [brandDocs, tagDocs, categoryDocs, productDocs] = await Promise.all([
            firestoreGet('brands', 300),
            firestoreGet('tags', 50),
            firestoreGet('categories', 50),
            firestoreGet('products', 600),
        ]);

        if (brandDocs.length === 0) return null;

        const tags = tagDocs.map(d => normalizeTag(fromFirestoreDoc(d), d.name.split('/').pop()!));
        const tagMap = new Map(tags.map(t => [t.id, t]));
        const tagSlugMap = new Map(tags.map(t => [t.slug, t]));
        const embeddedBrandTags = new Map<string, Tag[]>();

        brandDocs.forEach(d => {
            const id = d.name.split('/').pop()!;
            const data = fromFirestoreDoc(d);
            const rawTags = Array.isArray(data.tags) ? data.tags : [];
            if (rawTags.length > 0) {
                embeddedBrandTags.set(id, rawTags.map((tag: any) =>
                    typeof tag === 'string'
                        ? tagMap.get(tag) || tagSlugMap.get(tag) || normalizeTag({ name: tag, slug: slugify(tag) }, slugify(tag))
                        : normalizeTag(tag, tag.id || slugify(tag.name || id))
                ));
            }
        });

        const brands = brandDocs
            .map(d => {
                const id = d.name.split('/').pop()!;
                return normalizeBrand(fromFirestoreDoc(d), id, embeddedBrandTags.get(id) || []);
            })
            .filter(b => b.is_active);

        const categories = categoryDocs.length === 0
            ? Array.from(new Set(brands.map(b => b.primary_category))).map((cat, i) =>
                normalizeCategory({ name: cat, slug: cat }, cat, i + 1))
            : categoryDocs.map((d, i) => normalizeCategory(fromFirestoreDoc(d), d.name.split('/').pop()!, i + 1));

        const products = productDocs.length === 0
            ? generateFallbackProducts(brands)
            : productDocs.map(d => normalizeProduct(fromFirestoreDoc(d), d.name.split('/').pop()!));

        return { brands, categories, tags: tags.length > 0 ? tags : buildTagCatalog(), products, source: 'firestore' };
    } catch (err) {
        console.error('REST Firestore catalog load failed:', err);
        return null;
    }
}

async function buildFirestoreCatalog(): Promise<CatalogData | null> {
    try {
        const firestore = getAdminFirestore();
        if (!firestore) {
            return buildFirestoreCatalogClient();
        }

        const [brandSnapshot, tagSnapshot, categorySnapshot, productSnapshot, brandTagSnapshot] = await Promise.all([
            firestore.collection('brands').get(),
            firestore.collection('tags').get(),
            firestore.collection('categories').get(),
            firestore.collection('products').limit(600).get(),
            firestore.collection('brand_tags').get(),
        ]);

        if (brandSnapshot.empty) {
            return buildFirestoreCatalogClient();
        }

        const tags = tagSnapshot.docs.map(snapshot => normalizeTag(snapshot.data(), snapshot.id));
        const tagMap = new Map(tags.map(tag => [tag.id, tag]));
        const tagSlugMap = new Map(tags.map(tag => [tag.slug, tag]));
        const embeddedBrandTags = new Map<string, Tag[]>();

        brandSnapshot.docs.forEach(snapshot => {
            const data = snapshot.data();
            const rawTags = Array.isArray(data.tags) ? data.tags : [];

            if (rawTags.length > 0) {
                const normalizedTags = rawTags.map((tag: any) => {
                    if (typeof tag === 'string') {
                        return tagMap.get(tag) || tagSlugMap.get(tag) || normalizeTag({ name: tag, slug: slugify(tag) }, slugify(tag));
                    }

                    return normalizeTag(tag, tag.id || slugify(tag.name || snapshot.id));
                });
                embeddedBrandTags.set(snapshot.id, normalizedTags);
            }
        });

        brandTagSnapshot.docs.forEach(snapshot => {
            const data = snapshot.data();
            const brandId = data.brand_id;
            const tag = tagMap.get(data.tag_id) || tagSlugMap.get(data.tag_id);

            if (!brandId || !tag) return;

            const existing = embeddedBrandTags.get(brandId) || [];
            if (!existing.some(item => item.id === tag.id)) {
                embeddedBrandTags.set(brandId, [...existing, tag]);
            }
        });

        const brands = brandSnapshot.docs
            .map(snapshot => normalizeBrand(snapshot.data(), snapshot.id, embeddedBrandTags.get(snapshot.id) || []))
            .filter(brand => brand.is_active);

        const categories = categorySnapshot.empty
            ? Array.from(new Set(brands.map(brand => brand.primary_category))).map((category, index) =>
                normalizeCategory({ name: category, slug: category }, category, index + 1))
            : categorySnapshot.docs.map((snapshot, index) => normalizeCategory(snapshot.data(), snapshot.id, index + 1));

        const products = productSnapshot.empty
            ? generateFallbackProducts(brands)
            : productSnapshot.docs.map(snapshot => normalizeProduct(snapshot.data(), snapshot.id));

        return {
            brands,
            categories,
            tags: tags.length > 0 ? tags : buildTagCatalog(),
            products,
            source: 'firestore',
        };
    } catch (error) {
        console.error('Firestore admin load failed, trying client SDK:', error);
        return buildFirestoreCatalogClient();
    }
}

export async function getCatalogData(forceRefresh: boolean = false): Promise<CatalogData> {
    if (!forceRefresh && cache && cache.expiresAt > Date.now()) {
        return cache.data;
    }

    const firestoreCatalog = await buildFirestoreCatalog();
    const data = firestoreCatalog || await buildLocalCatalog();

    cache = {
        data,
        expiresAt: Date.now() + 1000 * 60 * 60, // 1 hour
    };

    return data;
}

export async function getBrandsCatalog(params: {
    categories?: string[];
    priceBands?: string[];
    tagSlugs?: string[];
    search?: string;
    sortBy?: string;
    limit?: number;
    offset?: number;
}) {
    const { brands, categories, tags, source } = await getCatalogData();
    const categoryFilters = params.categories || [];
    const priceFilters = params.priceBands || [];
    const tagFilters = params.tagSlugs || [];
    const search = (params.search || '').trim().toLowerCase();
    const sortBy = params.sortBy || 'relevance';
    const limit = params.limit ?? 500;
    const offset = params.offset ?? 0;

    let filtered = brands.filter(brand => brand.is_active);

    if (categoryFilters.length > 0) {
        filtered = filtered.filter(brand => categoryFilters.includes(brand.primary_category));
    }

    if (priceFilters.length > 0) {
        filtered = filtered.filter(brand => priceFilters.includes(brand.price_band));
    }

    if (search) {
        filtered = filtered.filter(brand =>
            brand.name.toLowerCase().includes(search) || brand.slug.toLowerCase() === search
        );
    }

    if (tagFilters.length > 0) {
        filtered = filtered.filter(brand =>
            tagFilters.some(tagSlug => brand.tags.some(tag => tag.slug === tagSlug))
        );
    }

    if (sortBy === 'popular') {
        filtered = filtered.sort((a, b) => b.total_clicks - a.total_clicks);
    } else if (sortBy === 'new') {
        filtered = filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else {
        filtered = sortBrandsByScore(filtered);
    }

    const total = filtered.length;
    const pagedBrands = filtered.slice(offset, offset + limit);

    // Only enrich logos for brands already in cache; skip slow external fetches on first load
    await Promise.all(
        pagedBrands.slice(0, 12).map(async (brand) => {
            if (brand.logo_url && !brand.logo_url.endsWith('/favicon.ico')) return;
            // Only enrich if we have a cached result (avoids blocking on external HTTP)
            const cached = brandMediaCache.get(brand.id);
            if (!cached || cached.expiresAt <= Date.now()) return;
            if (cached.logoUrl) brand.logo_url = cached.logoUrl;
        })
    );

    return {
        brands: pagedBrands,
        total,
        filters: {
            categories,
            priceBands: ['₹', '₹₹', '₹₹₹', '₹₹₹₹'],
            availableTags: tags,
        },
        source,
    };
}

export async function getBrandById(brandId: string) {
    const { brands } = await getCatalogData();
    return brands.find(brand => brand.id === brandId) || null;
}

export async function getBrandBySlug(slug: string) {
    const { brands } = await getCatalogData();
    return brands.find(brand => brand.slug === slug && brand.is_active) || null;
}

export async function getProductsCatalog(params: {
    brandId?: string | null;
    brandCategory?: string | null;
    category?: string | null;
    subcategory?: string | null;
    minPrice?: string | null;
    maxPrice?: string | null;
    limit?: number;
    offset?: number;
}) {
    const { products, brands, source } = await getCatalogData();
    const brandMap = new Map(brands.map(brand => [brand.id, brand]));

    let filtered = products
        .filter(product => product.in_stock)
        .map(product => ({
            ...product,
            brand_name: product.brand_name || brandMap.get(product.brand_id)?.name || '',
            brand_category: product.brand_category || brandMap.get(product.brand_id)?.primary_category || '',
        }));

    if (params.brandId) {
        filtered = filtered.filter(product => product.brand_id === params.brandId);
    }

    if (params.brandCategory && params.brandCategory !== 'All') {
        const lowered = params.brandCategory.toLowerCase();
        filtered = filtered.filter(product => product.brand_category?.toLowerCase() === lowered);
    }

    if (params.subcategory && params.subcategory !== 'All') {
        const lowered = params.subcategory.toLowerCase();
        filtered = filtered.filter(product => product.subcategory?.toLowerCase() === lowered);
    }

    if (params.category) {
        const lowered = params.category.toLowerCase();
        filtered = filtered.filter(product =>
            product.category?.toLowerCase() === lowered || product.subcategory?.toLowerCase() === lowered
        );
    }

    if (params.minPrice) {
        filtered = filtered.filter(product => product.price >= parseFloat(params.minPrice as string));
    }

    if (params.maxPrice) {
        filtered = filtered.filter(product => product.price <= parseFloat(params.maxPrice as string));
    }

    filtered = filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const total = filtered.length;
    const offset = params.offset ?? 0;
    const limit = params.limit ?? 24;
    const pagedProducts = filtered.slice(offset, offset + limit);

    const brandsToEnrich = new Map<string, BrandWithTags>();
    for (const product of pagedProducts) {
        const brand = brandMap.get(product.brand_id);
        if (!brand) continue;

        const currentImage = product.primary_image_url || '';
        const genericCategoryImage = categoryImages[brand.primary_category] || categoryImages.fashion;
        const looksFallback = !currentImage
            || currentImage === genericCategoryImage
            || currentImage.includes('sig=')
            || currentImage.includes('images.unsplash.com/photo-1445205170230-053b83016050');

        // Only enrich if result is already cached (avoids slow external HTTP on every page load)
        const isCached = brandMediaCache.has(brand.id) && brandMediaCache.get(brand.id)!.expiresAt > Date.now();
        if (looksFallback && isCached && brandsToEnrich.size < 24) {
            brandsToEnrich.set(brand.id, brand);
        }
    }

    if (brandsToEnrich.size > 0) {
        const mediaByBrand = new Map<string, { imageUrl: string; productUrl?: string }>();
        await Promise.all(
            Array.from(brandsToEnrich.values()).map(async (brand) => {
                mediaByBrand.set(brand.id, await getBrandMedia(brand));
            })
        );

        for (const product of pagedProducts) {
            const media = mediaByBrand.get(product.brand_id);
            if (!media) continue;

            if (!product.primary_image_url || product.primary_image_url.includes('sig=')) {
                product.primary_image_url = media.imageUrl;
            }

            if (product.product_page_url.endsWith('/collections/all') && media.productUrl) {
                product.product_page_url = media.productUrl;
            }
        }
    }

    return {
        products: pagedProducts,
        total,
        source,
    };
}

export async function getShopifyBrands(category?: string | null) {
    const { brands } = await getCatalogData();
    const lowered = category && category !== 'All' ? category.toLowerCase() : null;

    return brands
        .filter(brand => brand.shopify_store && brand.is_active)
        .filter(brand => !lowered || brand.primary_category.toLowerCase() === lowered)
        .sort((a, b) => b.total_clicks - a.total_clicks)
        .slice(0, 50);
}

export async function trackBrandRedirect(params: {
    brandId: string;
    userFingerprint: string;
    referrer: string;
    userAgent: string;
    utmSource: string | null;
    utmMedium: string | null;
    utmCampaign: string | null;
}) {
    try {
        const firestore = getAdminFirestore();
        if (!firestore) {
            return;
        }

        await firestore.collection('redirects').add({
            brand_id: params.brandId,
            user_fingerprint: params.userFingerprint,
            referrer: params.referrer,
            user_agent: params.userAgent,
            utm_source: params.utmSource,
            utm_medium: params.utmMedium,
            utm_campaign: params.utmCampaign,
            clicked_at: FieldValue.serverTimestamp(),
        });

        await firestore.collection('brands').doc(params.brandId).set(
            {
                total_clicks: FieldValue.increment(1),
                last_click_at: FieldValue.serverTimestamp(),
                updated_at: FieldValue.serverTimestamp(),
            },
            { merge: true }
        );

        cache = null;
    } catch (error) {
        console.error('Failed to track redirect in Firestore:', error);
    }
}

export async function brandExistsByNameOrUrl(name: string, url: string): Promise<boolean> {
    const { brands } = await getCatalogData();
    const normalizedName = name.toLowerCase();
    return brands.some(brand =>
        brand.name.toLowerCase() === normalizedName || brand.website_url === url
    );
}
