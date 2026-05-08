'use client';

import { useState, useEffect, useMemo } from 'react';
import { Brand } from '@/lib/supabase-catalog';
import { fetchBrands } from '@/lib/supabase-catalog';
import BrandLogoCard from '@/components/BrandLogoCard';
import { Search, SlidersHorizontal, X, ChevronDown } from 'lucide-react';

// ─── Price band helper ────────────────────────────────────────────────────────

const PRICE_BANDS = [
    { label: 'Under ₹1,000', value: '₹', min: 0, max: 999 },
    { label: '₹1,000 – ₹3,000', value: '₹₹', min: 1000, max: 3000 },
    { label: '₹3,000 – ₹10,000', value: '₹₹₹', min: 3000, max: 10000 },
    { label: 'Above ₹10,000', value: '₹₹₹₹', min: 10000, max: Infinity },
];

const PRICE_BAND_MAP: Record<string, string> = {
    '₹': 'Under ₹1,000',
    '₹₹': '₹1,000 – ₹3,000',
    '₹₹₹': '₹3,000 – ₹10,000',
    '₹₹₹₹': 'Above ₹10,000',
};

function priceBandMatches(brand: Brand, bands: string[]): boolean {
    if (!bands.length) return true;
    return bands.some(b => brand.price_band === b);
}

// ─── Category labels ──────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
    streetwear: 'Streetwear',
    formals: 'Formals',
    'ethnic-fusion': 'Ethnic & Fusion',
    athleisure: 'Athleisure',
    accessories: 'Accessories',
    footwear: 'Footwear',
    womenswear: 'Womenswear',
    contemporary: 'Contemporary',
    sustainable: 'Sustainable',
    kidswear: 'Kidswear',
    lifestyle: 'Lifestyle',
    outdoor: 'Outdoor',
    jewelry: 'Jewelry',
    electronics: 'Electronics',
    luggage: 'Luggage & Travel',
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DirectoryPage() {
    const [allBrands, setAllBrands] = useState<Brand[]>([]);
    const [loading, setLoading] = useState(true);

    // Active filters
    const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
    const [selectedPriceBands, setSelectedPriceBands] = useState<string[]>([]);
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState<'relevance' | 'popular' | 'new'>('relevance');
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [catExpanded, setCatExpanded] = useState(true);
    const [priceExpanded, setPriceExpanded] = useState(true);

    // Fetch all brands once (client-side → Supabase works)
    useEffect(() => {
        fetchBrands({ limit: 300, sort: 'popular' })
            .then(setAllBrands)
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    // Derive categories from actual data
    const availableCategories = useMemo(() => {
        const cats = new Set(allBrands.map(b => b.primary_category).filter(Boolean));
        return Array.from(cats).sort();
    }, [allBrands]);

    // Apply filters + search + sort client-side
    const filtered = useMemo(() => {
        let result = [...allBrands];

        if (search.trim()) {
            const q = search.toLowerCase();
            result = result.filter(b =>
                b.name.toLowerCase().includes(q) ||
                b.primary_category?.toLowerCase().includes(q) ||
                b.description?.toLowerCase().includes(q)
            );
        }

        if (selectedCategories.length) {
            result = result.filter(b => selectedCategories.includes(b.primary_category));
        }

        if (selectedPriceBands.length) {
            result = result.filter(b => priceBandMatches(b, selectedPriceBands));
        }

        if (sortBy === 'popular') result.sort((a, b) => (b.total_clicks || 0) - (a.total_clicks || 0));
        else if (sortBy === 'new') result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        return result;
    }, [allBrands, search, selectedCategories, selectedPriceBands, sortBy]);

    const activeFilterCount = selectedCategories.length + selectedPriceBands.length;

    function clearFilters() {
        setSelectedCategories([]);
        setSelectedPriceBands([]);
        setSearch('');
    }

    function toggleCategory(slug: string) {
        setSelectedCategories(prev =>
            prev.includes(slug) ? prev.filter(c => c !== slug) : [...prev, slug]
        );
    }

    function togglePriceBand(band: string) {
        setSelectedPriceBands(prev =>
            prev.includes(band) ? prev.filter(p => p !== band) : [...prev, band]
        );
    }

    // ── Filter sidebar (shared desktop + mobile) ──────────────────────────────
    const FilterSidebar = () => (
        <div className="bg-white border border-black/10 p-6 sticky top-6">
            <div className="flex items-center justify-between mb-6">
                <span className="text-[11px] uppercase tracking-widest font-semibold text-black">
                    Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
                </span>
                {activeFilterCount > 0 && (
                    <button onClick={clearFilters}
                        className="text-[10px] uppercase tracking-widest text-black/40 hover:text-black transition-colors">
                        Clear all
                    </button>
                )}
            </div>

            {/* Categories */}
            <div className="mb-6 border-b border-black/8 pb-6">
                <button
                    onClick={() => setCatExpanded(v => !v)}
                    className="flex items-center justify-between w-full mb-4"
                >
                    <span className="text-[10px] uppercase tracking-widest font-semibold text-black">Categories</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-black/40 transition-transform ${catExpanded ? 'rotate-180' : ''}`} />
                </button>
                {catExpanded && (
                    <div className="space-y-2.5">
                        {availableCategories.map(slug => (
                            <label key={slug} className="flex items-center gap-2.5 cursor-pointer group">
                                <div
                                    onClick={() => toggleCategory(slug)}
                                    className={`w-4 h-4 border flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer
                                        ${selectedCategories.includes(slug) ? 'bg-black border-black' : 'border-black/20 group-hover:border-black'}`}
                                >
                                    {selectedCategories.includes(slug) && (
                                        <div className="w-1.5 h-1.5 bg-white" />
                                    )}
                                </div>
                                <span
                                    onClick={() => toggleCategory(slug)}
                                    className={`text-[12px] transition-colors cursor-pointer
                                        ${selectedCategories.includes(slug) ? 'text-black font-semibold' : 'text-black/60 group-hover:text-black'}`}
                                >
                                    {CATEGORY_LABELS[slug] || slug}
                                </span>
                            </label>
                        ))}
                    </div>
                )}
            </div>

            {/* Price Range */}
            <div>
                <button
                    onClick={() => setPriceExpanded(v => !v)}
                    className="flex items-center justify-between w-full mb-4"
                >
                    <span className="text-[10px] uppercase tracking-widest font-semibold text-black">Price Range</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-black/40 transition-transform ${priceExpanded ? 'rotate-180' : ''}`} />
                </button>
                {priceExpanded && (
                    <div className="space-y-2">
                        {PRICE_BANDS.map(band => (
                            <button
                                key={band.value}
                                onClick={() => togglePriceBand(band.value)}
                                className={`w-full text-left py-2 px-3 text-[12px] border transition-colors
                                    ${selectedPriceBands.includes(band.value)
                                        ? 'bg-black text-white border-black'
                                        : 'border-black/12 text-black/60 hover:border-black hover:text-black'}`}
                            >
                                {band.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#FAFAF8]">
            {/* Header */}
            <div className="bg-white border-b border-black/8">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <h1 className="text-[32px] font-bold tracking-tight text-black mb-1">Brand Directory</h1>
                    <p className="text-[13px] text-black/50 font-mono">
                        Explore India's best D2C fashion brands. Filter by category and price.
                    </p>
                </div>
            </div>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Toolbar */}
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between mb-6">
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        {/* Mobile filter toggle */}
                        <button
                            onClick={() => setIsFilterOpen(true)}
                            className="lg:hidden flex items-center gap-2 px-4 py-2 border border-black/15 text-[11px] uppercase tracking-widest font-semibold"
                        >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
                        </button>
                        {/* Search */}
                        <div className="relative flex-1 sm:flex-none">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-black/30" />
                            <input
                                type="text"
                                placeholder="Search brands..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="pl-9 pr-4 py-2 border border-black/12 bg-white text-[13px] w-full sm:w-64 focus:outline-none focus:border-black font-mono"
                            />
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-[12px] text-black/40 font-mono">{filtered.length} brands</span>
                        <select
                            value={sortBy}
                            onChange={e => setSortBy(e.target.value as any)}
                            className="px-3 py-2 bg-white border border-black/12 text-[12px] font-mono focus:outline-none focus:border-black"
                        >
                            <option value="relevance">Relevance</option>
                            <option value="popular">Most Popular</option>
                            <option value="new">Newest</option>
                        </select>
                    </div>
                </div>

                <div className="flex gap-8">
                    {/* Desktop filter sidebar */}
                    <aside className="hidden lg:block w-60 flex-shrink-0">
                        <FilterSidebar />
                    </aside>

                    {/* Mobile filter drawer */}
                    {isFilterOpen && (
                        <div className="fixed inset-0 z-50 lg:hidden">
                            <div className="absolute inset-0 bg-black/40" onClick={() => setIsFilterOpen(false)} />
                            <div className="absolute left-0 top-0 bottom-0 w-72 bg-white p-6 overflow-y-auto">
                                <div className="flex justify-between items-center mb-6">
                                    <span className="text-[11px] uppercase tracking-widest font-semibold">Filters</span>
                                    <button onClick={() => setIsFilterOpen(false)}><X className="w-4 h-4" /></button>
                                </div>
                                <FilterSidebar />
                            </div>
                        </div>
                    )}

                    {/* Grid */}
                    <div className="flex-1 min-w-0">
                        {loading ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                {Array.from({ length: 9 }).map((_, i) => (
                                    <div key={i} className="h-52 bg-black/5 animate-pulse" />
                                ))}
                            </div>
                        ) : filtered.length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-4">
                                {filtered.map(brand => (
                                    <BrandLogoCard key={brand.id} brand={brand} />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-20 border border-dashed border-black/12">
                                <p className="text-[13px] text-black/40 font-mono mb-4">No brands match your filters.</p>
                                <button onClick={clearFilters}
                                    className="text-[11px] uppercase tracking-widest font-semibold text-black hover:text-black/60 transition-colors">
                                    Clear all filters
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
