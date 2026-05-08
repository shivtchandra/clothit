'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { BrandWithTags } from '@/types/database';
import { Product } from '@/types/products';
import ProductCard from '@/components/ProductCard';
import ProductModal from '@/components/ProductModal';
import { ArrowLeft, ExternalLink, Instagram, RefreshCw, Globe, Share2 } from 'lucide-react';
import Link from 'next/link';

export default function BrandPage() {
    const params = useParams();
    const slug = params.slug as string;

    const [brand, setBrand] = useState<BrandWithTags | null>(null);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [dataSource, setDataSource] = useState<'cache' | 'realtime'>('cache');
    const [lastFetched, setLastFetched] = useState<string | null>(null);

    // Modal State
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        fetchBrandAndProducts(false);
    }, [slug]);

    async function fetchBrandAndProducts(realtime: boolean = false) {
        if (realtime) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        try {
            // Fetch brand
            const brandRes = await fetch(`/api/brands?search=${slug}`);
            const brandData = await brandRes.json();
            const foundBrand = brandData.brands?.find((b: BrandWithTags) => b.slug === slug);

            if (foundBrand) {
                setBrand(foundBrand);

                // Fetch products (with realtime flag)
                const productsRes = await fetch(
                    `/api/products?brand_id=${foundBrand.id}&limit=50${realtime ? '&realtime=true' : ''}`
                );
                const productsData = await productsRes.json();

                setProducts(productsData.products || []);
                setDataSource(productsData.source || 'cache');
                setLastFetched(productsData.last_updated || productsData.fetched_at);
            }
        } catch (error) {
            console.error('Error fetching brand:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }

    function handleRefresh() {
        fetchBrandAndProducts(true);
    }

    function openProduct(product: Product) {
        setSelectedProduct(product);
        setIsModalOpen(true);
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-white flex items-center justify-center">
                <div className="animate-pulse flex flex-col items-center">
                    <div className="h-4 w-32 bg-gray-200 rounded mb-4"></div>
                    <div className="h-4 w-24 bg-gray-200 rounded"></div>
                </div>
            </div>
        );
    }

    if (!brand) {
        return (
            <div className="min-h-screen bg-white flex items-center justify-center">
                <div className="text-center">
                    <h1 className="text-2xl font-serif font-bold text-gray-900 mb-4">Brand Not Found</h1>
                    <Link href="/directory" className="text-black hover:underline cursor-pointer">
                        ← Back to Directory
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-white">
            {/* Breadcrumb Navigation */}
            <div className="border-b border-gray-100 bg-white sticky top-16 z-30">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
                    <Link href="/directory" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-black transition-colors">
                        <ArrowLeft size={14} /> Back to Directory
                    </Link>
                </div>
            </div>

            {/* Brand Header */}
            <header className="relative bg-black text-white overflow-hidden h-96">
                {/* Background Image - use first product image or fallback */}
                <div
                    className="absolute inset-0 bg-cover bg-center"
                    style={{
                        backgroundImage: `url(${products[0]?.primary_image_url || 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=1920&q=80'})`,
                        filter: 'brightness(0.4) blur(2px)'
                    }}
                />

                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />

                <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-end pb-12">
                    <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 w-full">
                        {/* Brand Logo / Avatar */}
                        <div className="flex-shrink-0">
                            {brand.logo_url ? (
                                <img
                                    src={brand.logo_url}
                                    alt={brand.name}
                                    className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-white/20 object-cover shadow-2xl"
                                />
                            ) : (
                                <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-white/20 bg-gradient-to-br from-gray-800 to-black flex items-center justify-center shadow-2xl">
                                    <span className="text-3xl md:text-4xl font-serif font-bold text-white tracking-widest">
                                        {brand.name.substring(0, 2).toUpperCase()}
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Brand Info */}
                        <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-3 mb-2">
                                <div className="px-2 py-0.5 bg-white/20 backdrop-blur rounded text-xs font-bold uppercase tracking-wider text-white border border-white/10">
                                    {brand.primary_category}
                                </div>
                                {brand.tags && brand.tags.slice(0, 3).map(tag => (
                                    <div key={tag.id} className="px-2 py-0.5 bg-transparent border border-white/20 rounded text-xs font-medium text-gray-300">
                                        {tag.name}
                                    </div>
                                ))}
                            </div>

                            <h1 className="text-4xl md:text-5xl font-serif font-bold text-white mb-4 tracking-tight">
                                {brand.name}
                            </h1>

                            {brand.description && (
                                <p className="text-gray-300 text-lg max-w-2xl leading-relaxed mb-6 font-light">
                                    {brand.description}
                                </p>
                            )}

                            <div className="flex flex-wrap gap-4">
                                <a
                                    href={brand.website_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 px-6 py-3 bg-white text-black rounded-lg font-bold hover:bg-gray-100 transition-colors shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                                >
                                    <Globe size={18} /> Visit Official Website
                                </a>

                                {brand.instagram_handle && (
                                    <a
                                        href={`https://instagram.com/${brand.instagram_handle.replace('@', '')}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-6 py-3 bg-transparent border border-white/30 text-white rounded-lg font-medium hover:bg-white/10 transition-colors"
                                    >
                                        <Instagram size={18} /> Instagram
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            {/* Products Grid */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="flex flex-col sm:flex-row justify-between items-end mb-8 gap-4 border-b border-gray-100 pb-4">
                    <div>
                        <h2 className="text-2xl font-serif font-bold text-gray-900">
                            Latest Collection
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">
                            {products.length} items available • Real-time inventory
                        </p>
                    </div>

                    {/* Meta Info & Refresh */}
                    <div className="flex items-center gap-4">
                        {lastFetched && (
                            <div className="text-xs text-gray-400 text-right hidden sm:block">
                                <p>Last synced:</p>
                                <p>{dataSource === 'realtime' ? 'Just now' : new Date(lastFetched).toLocaleDateString()}</p>
                            </div>
                        )}

                        {brand.shopify_store && products.length > 0 && (
                            <button
                                onClick={handleRefresh}
                                disabled={refreshing}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 text-gray-600 rounded-md text-xs font-medium hover:bg-gray-100 transition-colors disabled:opacity-50"
                            >
                                <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                                {refreshing ? 'Syncing...' : 'Sync Prices'}
                            </button>
                        )}
                    </div>
                </div>

                {products.length === 0 ? (
                    <div className="text-center py-32 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-100">
                        <div className="max-w-md mx-auto">
                            {brand.shopify_store ? (
                                <>
                                    <h3 className="text-lg font-bold text-gray-900 mb-2">Loading products...</h3>
                                    <p className="text-gray-500 mb-6">
                                        Fetching latest products from {brand.name}'s store.
                                    </p>
                                    <button
                                        onClick={handleRefresh}
                                        disabled={refreshing}
                                        className="px-6 py-3 bg-black text-white rounded-lg font-medium"
                                    >
                                        {refreshing ? 'Fetching Products...' : 'Fetch Products Now'}
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Globe className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                                    <h3 className="text-lg font-bold text-gray-900 mb-2">Browse on {brand.name}'s Website</h3>
                                    <p className="text-gray-500 mb-6">
                                        This brand's products are available directly on their official store.
                                    </p>
                                    <a
                                        href={brand.website_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-6 py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition-colors"
                                    >
                                        <ExternalLink size={18} />
                                        Visit {brand.name} Store
                                    </a>
                                </>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-8">
                        {products.map((product) => (
                            <div key={product.id} className="h-full">
                                <ProductCard
                                    product={product}
                                    onView={() => openProduct(product)}
                                />
                            </div>
                        ))}
                    </div>
                )}
            </main>

            {/* Product Modal */}
            <ProductModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                product={selectedProduct}
                brandName={brand.name}
            />
        </div>
    );
}
