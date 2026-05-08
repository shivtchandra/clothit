'use client';

import { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, X, ChevronDown } from 'lucide-react';
import Link from 'next/link';

interface Product {
    id: string;
    product_id: string;
    product_name: string;
    price: number;
    compare_at_price?: number;
    primary_image_url: string;
    product_page_url: string;
    brand_id: string;
    brand_name?: string;
    tags?: string[];
}

interface Brand {
    id: string;
    name: string;
    primary_category: string;
}

const CATEGORIES = [
    'All',
    'Streetwear',
    'Ethnic-Fusion',
    'Womenswear',
    'Formals',
    'Athleisure',
    'Contemporary',
    'Accessories',
    'Footwear',
    'Outdoor'
];

const SUBCATEGORIES = [
    'All',
    'T-Shirts',
    'Oversized',
    'Cargos',
    'Hoodies',
    'Joggers',
    'Shirts',
    'Jackets',
    'Jeans',
    'Shorts'
];

const PRICE_RANGES = [
    { label: 'All Prices', min: 0, max: Infinity },
    { label: 'Under ₹1,000', min: 0, max: 1000 },
    { label: '₹1,000 - ₹3,000', min: 1000, max: 3000 },
    { label: '₹3,000 - ₹5,000', min: 3000, max: 5000 },
    { label: '₹5,000 - ₹10,000', min: 5000, max: 10000 },
    { label: 'Above ₹10,000', min: 10000, max: Infinity }
];

const SORT_OPTIONS = [
    { label: 'Relevance', value: 'relevance' },
    { label: 'Price: Low to High', value: 'price_asc' },
    { label: 'Price: High to Low', value: 'price_desc' },
    { label: 'Newest', value: 'newest' }
];

export default function ShopPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [brands, setBrands] = useState<Brand[]>([]);
    const [brandsWithProducts, setBrandsWithProducts] = useState<Brand[]>([]);
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);

    // Filters
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [selectedSubcategory, setSelectedSubcategory] = useState('All');
    const [selectedBrand, setSelectedBrand] = useState('All');
    const [selectedPriceRange, setSelectedPriceRange] = useState(PRICE_RANGES[0]);
    const [sortBy, setSortBy] = useState('relevance');
    const [search, setSearch] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    useEffect(() => {
        fetchProducts();
    }, [selectedCategory, selectedSubcategory, selectedBrand, selectedPriceRange, sortBy, search]);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            // Build API URL - fetch ALL products (no limit)
            const params = new URLSearchParams();
            params.set('limit', '10000'); // Get ALL products

            // Use server-side category filtering
            if (selectedCategory !== 'All') {
                params.set('brand_category', selectedCategory);
            }

            // Brand filter
            if (selectedBrand !== 'All') {
                const brand = brandsWithProducts.find(b => b.name === selectedBrand);
                if (brand) params.set('brand_id', brand.id);
            }

            // Subcategory filter
            if (selectedSubcategory !== 'All') {
                params.set('subcategory', selectedSubcategory);
            }

            // Price filters
            if (selectedPriceRange.min > 0) {
                params.set('min_price', selectedPriceRange.min.toString());
            }
            if (selectedPriceRange.max !== Infinity) {
                params.set('max_price', selectedPriceRange.max.toString());
            }

            // Fetch from database (cached products)
            const dbRes = await fetch(`/api/products?${params.toString()}`);
            const dbData = await dbRes.json();
            let dbProducts: Product[] = dbData.products || [];

            let allProducts = [...dbProducts];

            // Only fetch live products when no specific brand is selected (more variety)
            if (selectedBrand === 'All') {
                const liveParams = new URLSearchParams();
                liveParams.set('limit', '200');
                if (selectedCategory !== 'All') {
                    liveParams.set('category', selectedCategory);
                }

                const liveRes = await fetch(`/api/products/live?${liveParams.toString()}`);
                const liveData = await liveRes.json();
                const liveProducts: Product[] = liveData.products || [];

                // Combine both sources, remove duplicates by product_id
                const seenIds = new Set(dbProducts.map(p => p.product_id));
                const uniqueLiveProducts = liveProducts.filter(p => !seenIds.has(p.product_id));
                allProducts = [...dbProducts, ...uniqueLiveProducts];
            }

            // Apply price filter to live products
            if (selectedPriceRange.min > 0 || selectedPriceRange.max !== Infinity) {
                allProducts = allProducts.filter(p =>
                    p.price >= selectedPriceRange.min && p.price <= selectedPriceRange.max
                );
            }

            // Client-side search filter
            if (search) {
                const searchLower = search.toLowerCase();
                allProducts = allProducts.filter(p =>
                    p.product_name.toLowerCase().includes(searchLower) ||
                    (p as any).brand_name?.toLowerCase().includes(searchLower)
                );
            }

            // Apply brand diversity if no specific sort or brand selected
            if (sortBy === 'relevance' && selectedBrand === 'All') {
                // Round-robin pick from each brand for diversity
                const brandGroups = new Map<string, Product[]>();
                allProducts.forEach(p => {
                    const brandId = p.brand_id || 'unknown';
                    if (!brandGroups.has(brandId)) brandGroups.set(brandId, []);
                    brandGroups.get(brandId)!.push(p);
                });

                const diverseProducts: Product[] = [];
                const brandArrays = Array.from(brandGroups.values());
                let round = 0;
                const maxProducts = allProducts.length;
                while (diverseProducts.length < maxProducts && round < 100) {
                    for (const prods of brandArrays) {
                        if (prods[round] && diverseProducts.length < maxProducts) {
                            diverseProducts.push(prods[round]);
                        }
                    }
                    round++;
                }
                allProducts = diverseProducts;
            } else {
                // Sort
                switch (sortBy) {
                    case 'price_asc':
                        allProducts.sort((a, b) => a.price - b.price);
                        break;
                    case 'price_desc':
                        allProducts.sort((a, b) => b.price - a.price);
                        break;
                    case 'newest':
                        break;
                    default:
                        allProducts.sort(() => Math.random() - 0.5);
                }
            }

            setProducts(allProducts);
            setTotal(allProducts.length);

            // Fetch brands and identify which ones have products
            const brandsRes = await fetch('/api/brands?limit=500');
            const brandsData = await brandsRes.json();
            const allBrandsList = brandsData.brands || [];
            setBrands(allBrandsList);

            // Get unique brand IDs from products to know which have data
            const brandIdsWithProducts = new Set(allProducts.map(p => p.brand_id));
            const filtered = allBrandsList.filter((b: Brand) => brandIdsWithProducts.has(b.id));
            setBrandsWithProducts(filtered.sort((a: Brand, b: Brand) => a.name.localeCompare(b.name)));
        } catch (error) {
            console.error('Error fetching products:', error);
        } finally {
            setLoading(false);
        }
    };

    const clearFilters = () => {
        setSelectedCategory('All');
        setSelectedSubcategory('All');
        setSelectedBrand('All');
        setSelectedPriceRange(PRICE_RANGES[0]);
        setSortBy('relevance');
        setSearch('');
    };

    const hasActiveFilters = selectedCategory !== 'All' ||
        selectedSubcategory !== 'All' ||
        selectedBrand !== 'All' ||
        selectedPriceRange.min > 0 ||
        selectedPriceRange.max !== Infinity ||
        search !== '';

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex flex-col gap-4">
                        {/* Title & Search */}
                        <div className="flex items-center justify-between">
                            <h1 className="text-2xl font-serif font-bold text-gray-900">Shop All Products</h1>
                            <Link
                                href="/directory"
                                className="text-sm text-gray-600 hover:text-black underline"
                            >
                                Browse by Brand →
                            </Link>
                        </div>

                        {/* Search Bar */}
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search products, brands..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
                            />
                        </div>

                        {/* Filter Bar */}
                        <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
                            {/* Category Pills */}
                            {CATEGORIES.map(cat => (
                                <button
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${selectedCategory === cat
                                        ? 'bg-black text-white'
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                        }`}
                                >
                                    {cat}
                                </button>
                            ))}

                            {/* More Filters Button */}
                            <button
                                onClick={() => setShowFilters(!showFilters)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${showFilters ? 'bg-black text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                            >
                                <SlidersHorizontal size={16} />
                                Filters
                            </button>
                        </div>

                        {/* Expanded Filters */}
                        {showFilters && (
                            <div className="flex flex-wrap items-center gap-4 p-4 bg-gray-50 rounded-xl">
                                {/* Subcategory */}
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600">Type:</span>
                                    <select
                                        value={selectedSubcategory}
                                        onChange={(e) => setSelectedSubcategory(e.target.value)}
                                        className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black"
                                    >
                                        {SUBCATEGORIES.map((sub) => (
                                            <option key={sub} value={sub}>{sub}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Brand */}
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600">Brand:</span>
                                    <select
                                        value={selectedBrand}
                                        onChange={(e) => setSelectedBrand(e.target.value)}
                                        className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black max-w-[200px]"
                                    >
                                        <option value="All">All Brands ({brandsWithProducts.length})</option>
                                        {brandsWithProducts.map((brand) => (
                                            <option key={brand.id} value={brand.name}>{brand.name}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Price Range */}
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600">Price:</span>
                                    <select
                                        value={PRICE_RANGES.findIndex(p => p.label === selectedPriceRange.label)}
                                        onChange={(e) => setSelectedPriceRange(PRICE_RANGES[parseInt(e.target.value)])}
                                        className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black"
                                    >
                                        {PRICE_RANGES.map((range, idx) => (
                                            <option key={idx} value={idx}>{range.label}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Sort */}
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600">Sort:</span>
                                    <select
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value)}
                                        className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black"
                                    >
                                        {SORT_OPTIONS.map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Clear Filters */}
                                {hasActiveFilters && (
                                    <button
                                        onClick={clearFilters}
                                        className="flex items-center gap-1 px-3 py-2 text-sm text-red-600 hover:text-red-700"
                                    >
                                        <X size={14} />
                                        Clear All
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Results Count */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <p className="text-sm text-gray-600">
                    {loading ? 'Loading...' : `Showing ${products.length} products from ${brands.length} brands`}
                </p>
            </div>

            {/* Product Grid */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
                {loading ? (
                    <div className="flex justify-center items-center py-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black"></div>
                    </div>
                ) : products.length === 0 ? (
                    <div className="text-center py-20">
                        <p className="text-gray-500 text-lg">No products found</p>
                        <button
                            onClick={clearFilters}
                            className="mt-4 px-6 py-2 bg-black text-white rounded-lg hover:bg-gray-800"
                        >
                            Clear Filters
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6">
                        {products.map((product) => (
                            <a
                                key={product.id}
                                href={product.product_page_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group block bg-white rounded-xl overflow-hidden border border-gray-100 hover:border-gray-300 hover:shadow-lg transition-all duration-300"
                            >
                                {/* Product Image */}
                                <div className="relative aspect-[3/4] bg-gray-100 overflow-hidden">
                                    <img
                                        src={product.primary_image_url}
                                        alt={product.product_name}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                        loading="lazy"
                                    />
                                    {/* Brand Badge */}
                                    <div className="absolute top-2 left-2 px-2 py-1 bg-white/90 backdrop-blur-sm rounded-md text-xs font-medium text-gray-900 max-w-[80%] truncate">
                                        {product.brand_name}
                                    </div>
                                    {/* Sale Badge */}
                                    {product.compare_at_price && product.compare_at_price > product.price && (
                                        <div className="absolute top-2 right-2 px-2 py-1 bg-red-500 text-white text-xs font-bold rounded">
                                            SALE
                                        </div>
                                    )}
                                </div>

                                {/* Product Info */}
                                <div className="p-3 sm:p-4">
                                    <h3 className="text-sm font-medium text-gray-900 mb-2 line-clamp-2 group-hover:text-blue-600 transition-colors min-h-[2.5rem]">
                                        {product.product_name}
                                    </h3>
                                    <div className="flex items-baseline gap-2">
                                        <span className="text-base font-bold text-gray-900">
                                            ₹{product.price.toLocaleString('en-IN')}
                                        </span>
                                        {product.compare_at_price && product.compare_at_price > product.price && (
                                            <span className="text-xs text-gray-400 line-through">
                                                ₹{product.compare_at_price.toLocaleString('en-IN')}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </a>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
