'use client';

import { useState, useEffect, useMemo } from 'react';
import { Brand, CatalogProduct, fetchBrands } from '@/lib/supabase-catalog';
import HeroBanner from '@/components/HeroBanner';
import SectionRail from '@/components/SectionRail';
import ProductCard from '@/components/ProductCard';
import ImageBackedBrandCard from '@/components/ImageBackedBrandCard';
import ProductModal from '@/components/ProductModal';
import Link from 'next/link';
import { Product } from '@/types/products';

// ─── Adapter: CatalogProduct → legacy Product type for existing components ────

function asProduct(p: CatalogProduct): any {
    return {
        ...p,
        last_fetched_at: new Date(p.created_at),
        is_stale: false,
        source_type: p.source_type || 'shopify',
        created_at: new Date(p.created_at),
        updated_at: new Date(p.created_at),
    };
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function SkeletonCard() {
    return (
        <div className="shrink-0 w-48 sm:w-56 animate-pulse">
            <div className="aspect-[3/4] bg-black/5 w-full" />
            <div className="mt-2 h-3 bg-black/5 rounded w-3/4" />
            <div className="mt-1 h-3 bg-black/5 rounded w-1/2" />
        </div>
    );
}

function SkeletonRail({ title, icon }: { title: string; icon: string }) {
    return (
        <section className="py-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <h2 className="text-lg font-semibold mb-4">{icon} {title}</h2>
                <div className="flex gap-4 overflow-hidden">
                    {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
                </div>
            </div>
        </section>
    );
}

// ─── Diversify helper ─────────────────────────────────────────────────────────

function diversifyByBrand(products: CatalogProduct[], limit: number): CatalogProduct[] {
    const byBrand = new Map<string, CatalogProduct[]>();
    for (const p of products) {
        const key = p.brand_id || 'unknown';
        if (!byBrand.has(key)) byBrand.set(key, []);
        byBrand.get(key)!.push(p);
    }
    const result: CatalogProduct[] = [];
    const arrays = Array.from(byBrand.values());
    let round = 0;
    while (result.length < limit && round < 10) {
        for (const arr of arrays) {
            if (arr[round] && result.length < limit) result.push(arr[round]);
        }
        round++;
    }
    return result;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
    const [brands, setBrands] = useState<Brand[]>([]);
    const [products, setProducts] = useState<CatalogProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [shopCategory, setShopCategory] = useState<'women' | 'men' | 'luxury'>('women');
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // ── Step 1: brands from Supabase (browser, fast) ──────────────────────────
    // ── Step 2: build shops list → products API → Shopify (server, no Supabase) ─
    useEffect(() => {
        fetchBrands({ limit: 200, sort: 'popular' })
            .then(async (brandsData) => {
                setBrands(brandsData);

                // Build shops list for the API (only Shopify brands with a valid URL)
                const shops = brandsData
                    .filter(b => b.shopify_store && b.website_url)
                    .slice(0, 30)
                    .map(b => {
                        try {
                            const domain = new URL(b.website_url).hostname.replace(/^www\./, '');
                            return { id: b.id, name: b.name, domain, category: b.primary_category };
                        } catch { return null; }
                    })
                    .filter(Boolean);

                const res = await fetch(
                    `/api/products?limit=300&shops=${encodeURIComponent(JSON.stringify(shops))}`
                );
                const productsData = await res.json();
                setProducts((productsData.products || []).filter(
                    (p: CatalogProduct) => p.primary_image_url && p.price > 50
                ));
            })
            .catch(err => console.error('Homepage fetch error:', err))
            .finally(() => setLoading(false));
    }, []);

    // ── Derive all sections from the single products array ──
    const brandMap = useMemo(() => new Map(brands.map(b => [b.id, b])), [brands]);

    const trendingProducts = useMemo(() => {
        const cats = new Set(['streetwear', 'contemporary', 'athleisure']);
        return diversifyByBrand(
            products.filter(p => {
                const b = brandMap.get(p.brand_id);
                return b && cats.has(b.primary_category) && p.price <= 3000;
            }),
            12
        );
    }, [products, brandMap]);

    const dropProducts = useMemo(() => {
        const dropBrandIds = new Set(
            brands
                .filter(b => b.tags?.some(t => t.slug === 'limited-drops'))
                .map(b => b.id)
        );
        const filtered = products.filter(p => dropBrandIds.has(p.brand_id) && p.price <= 3000);
        if (filtered.length < 12) {
            const extras = products.filter(
                p => !dropBrandIds.has(p.brand_id) && p.price >= 2000 && p.price <= 3000
            ).slice(0, 12 - filtered.length);
            filtered.push(...extras);
        }
        return diversifyByBrand(filtered, 12);
    }, [products, brands]);

    const freshProducts = useMemo(() => {
        // Newest brands = fresh arrivals
        const newBrandIds = new Set(
            [...brands]
                .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                .slice(0, 30)
                .map(b => b.id)
        );
        return diversifyByBrand(
            products.filter(p => newBrandIds.has(p.brand_id) && p.price <= 3000),
            12
        );
    }, [products, brands]);

    const womenProducts = useMemo(() => {
        const womenCats = new Set(['ethnic-fusion', 'womenswear', 'contemporary', 'accessories', 'footwear']);
        const womenKw = ['women', 'saree', 'lehenga', 'kurti', 'dress', 'top', 'skirt'];
        return diversifyByBrand(
            products.filter(p => {
                const b = brandMap.get(p.brand_id);
                const name = p.product_name.toLowerCase();
                return (
                    (b && womenCats.has(b.primary_category)) ||
                    womenKw.some(k => name.includes(k))
                ) && !name.includes(" men");
            }),
            15
        );
    }, [products, brandMap]);

    const menProducts = useMemo(() => {
        const menCats = new Set(['formals', 'streetwear', 'athleisure', 'outdoor']);
        const womenKw = ['women', 'saree', 'lehenga', 'kurti', 'dress', 'skirt', 'blouse', 'gown'];
        return diversifyByBrand(
            products.filter(p => {
                const b = brandMap.get(p.brand_id);
                const name = p.product_name.toLowerCase();
                const hasWomen = womenKw.some(k => name.includes(k));
                const isMensCat = b && menCats.has(b.primary_category);
                const isMensName = ['men', 'shirt', 'trouser', 'pant', 'jacket'].some(k => name.includes(k));
                return (isMensCat || isMensName) && !hasWomen;
            }),
            15
        );
    }, [products, brandMap]);

    const luxuryProducts = useMemo(() =>
        diversifyByBrand(products.filter(p => p.price > 3000).sort((a, b) => b.price - a.price), 15),
        [products]
    );

    const shopProducts = shopCategory === 'women' ? womenProducts
        : shopCategory === 'men' ? menProducts
            : luxuryProducts;

    const displayBrands = useMemo(() => brands.slice(0, 12), [brands]);

    function openModal(p: CatalogProduct) {
        setSelectedProduct(asProduct(p));
        setIsModalOpen(true);
    }

    return (
        <div className="min-h-screen bg-white">
            <HeroBanner
                title="Discover India's New-Age Fashion Brands"
                subtitle="Curated D2C brands, Instagram-native labels, and limited drops"
                imageUrl="/images/clark-street-mercantile-qnKhZJPKFD8-unsplash.jpg"
                height="600px"
            />

            {/* ── Trending on Instagram ── */}
            {loading ? (
                <SkeletonRail title="Trending on Instagram" icon="🔥" />
            ) : (
                <SectionRail title="Trending on Instagram" icon="🔥" backgroundColor="pink" viewAllLink="/directory?sort=popular">
                    {trendingProducts.map(p => (
                        <ProductCard key={p.id} product={asProduct(p)} onView={() => openModal(p)} />
                    ))}
                </SectionRail>
            )}

            {/* ── Limited Drops ── */}
            {loading ? (
                <SkeletonRail title="Limited Drops" icon="⏳" />
            ) : (
                <SectionRail title="Limited Drops" icon="⏳" backgroundColor="lavender" viewAllLink="/directory?tags=limited-drops">
                    {dropProducts.map(p => (
                        <ProductCard key={p.id} product={asProduct(p)} onView={() => openModal(p)} />
                    ))}
                </SectionRail>
            )}

            {/* ── Fresh Arrivals ── */}
            {loading ? (
                <SkeletonRail title="Fresh Arrivals" icon="✨" />
            ) : (
                <SectionRail title="Fresh Arrivals" icon="✨" backgroundColor="mint" viewAllLink="/directory?sort=new">
                    {freshProducts.map(p => (
                        <ProductCard key={p.id} product={asProduct(p)} onView={() => openModal(p)} />
                    ))}
                </SectionRail>
            )}

            {/* ── Shop the Look ── */}
            <section className="py-24 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-12">
                        <h2 className="text-headline text-gray-900 mb-4">Shop the Look</h2>
                        <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-8">
                            Curated picks from India's best D2C brands
                        </p>
                        <div className="inline-flex items-center gap-3 p-2 bg-gray-100 rounded-full">
                            {(['women', 'men', 'luxury'] as const).map(cat => (
                                <button
                                    key={cat}
                                    onClick={() => setShopCategory(cat)}
                                    className="px-8 py-3 rounded-full font-semibold text-base transition-all duration-300"
                                    style={shopCategory === cat
                                        ? { backgroundColor: 'var(--accent-primary)', color: 'white', boxShadow: 'var(--shadow-md)' }
                                        : { color: 'var(--neutral-600)' }}
                                >
                                    {cat === 'women' ? "Women's" : cat === 'men' ? "Men's" : 'Luxury'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                            {Array.from({ length: 10 }).map((_, i) => (
                                <div key={i} className="animate-pulse">
                                    <div className="aspect-[3/4] bg-black/5" />
                                    <div className="mt-2 h-3 bg-black/5 rounded w-3/4" />
                                    <div className="mt-1 h-3 bg-black/5 rounded w-1/2" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                            {shopProducts.map(p => (
                                <a
                                    key={p.id}
                                    href={p.product_page_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group block bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-gray-200 hover:shadow-xl transition-all duration-300"
                                    style={{ borderRadius: 'var(--radius-lg)' }}
                                >
                                    <div className="relative aspect-[3/4] bg-gray-100 overflow-hidden">
                                        <img
                                            src={p.primary_image_url}
                                            alt={p.product_name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                            loading="lazy"
                                        />
                                    </div>
                                    <div className="p-4">
                                        <h3 className="text-sm font-semibold text-gray-900 mb-2 line-clamp-2 leading-snug">
                                            {p.product_name}
                                        </h3>
                                        <span className="text-lg font-bold text-gray-900">
                                            ₹{p.price.toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                </a>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* ── Brand Discovery Grid ── */}
            <section className="bg-white py-24">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-headline text-gray-900 mb-4">Explore All Brands</h2>
                        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                            From streetwear to formals, discover India's best D2C fashion brands
                        </p>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <div key={i} className="animate-pulse aspect-video bg-black/5 rounded-2xl" />
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
                            {displayBrands.map(b => (
                                <ImageBackedBrandCard key={b.id} brand={b as any} size="full" />
                            ))}
                        </div>
                    )}

                    <div className="text-center">
                        <Link
                            href="/directory"
                            className="inline-flex items-center gap-2 px-10 py-4 rounded-full font-semibold text-base shadow-xl transition-all duration-300 hover:scale-105"
                            style={{ backgroundColor: 'var(--accent-primary)', color: 'white' }}
                        >
                            View All {brands.length}+ Brands
                        </Link>
                    </div>
                </div>
            </section>

            <ProductModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                product={selectedProduct}
                brandName={selectedProduct?.brand_id || ''}
            />
        </div>
    );
}
