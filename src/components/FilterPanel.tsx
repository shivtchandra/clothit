'use client';

import { Category, Tag } from '@/types/database';
import { X, ChevronDown } from 'lucide-react';
import { useState } from 'react';

interface FilterPanelProps {
    categories: Category[];
    tags: Tag[];
    selectedCategories: string[];
    selectedPriceBands: string[];
    selectedTags: string[];
    onCategoryChange: (categories: string[]) => void;
    onPriceBandChange: (priceBands: string[]) => void;
    onTagChange: (tags: string[]) => void;
    onClear: () => void;
}

const PRICE_BANDS = ['₹', '₹₹', '₹₹₹', '₹₹₹₹'];

// Display labels for price bands
const PRICE_BAND_LABELS: Record<string, string> = {
    '₹': 'Under ₹1,000',
    '₹₹': '₹1,000 - ₹3,000',
    '₹₹₹': '₹3,000 - ₹10,000',
    '₹₹₹₹': 'Above ₹10,000'
};

export default function FilterPanel({
    categories,
    tags,
    selectedCategories,
    selectedPriceBands,
    selectedTags,
    onCategoryChange,
    onPriceBandChange,
    onTagChange,
    onClear
}: FilterPanelProps) {
    const [expandedSections, setExpandedSections] = useState<Set<string>>(
        new Set(['categories', 'price'])
    );

    const toggleSection = (section: string) => {
        const newExpanded = new Set(expandedSections);
        if (newExpanded.has(section)) {
            newExpanded.delete(section);
        } else {
            newExpanded.add(section);
        }
        setExpandedSections(newExpanded);
    };

    const toggleCategory = (slug: string) => {
        if (selectedCategories.includes(slug)) {
            onCategoryChange(selectedCategories.filter(c => c !== slug));
        } else {
            onCategoryChange([...selectedCategories, slug]);
        }
    };

    const togglePriceBand = (band: string) => {
        if (selectedPriceBands.includes(band)) {
            onPriceBandChange(selectedPriceBands.filter(p => p !== band));
        } else {
            onPriceBandChange([...selectedPriceBands, band]);
        }
    };

    const toggleTag = (slug: string) => {
        if (selectedTags.includes(slug)) {
            onTagChange(selectedTags.filter(t => t !== slug));
        } else {
            onTagChange([...selectedTags, slug]);
        }
    };

    // Group tags by category
    const tagsByCategory = tags.reduce((acc, tag) => {
        if (!acc[tag.category]) {
            acc[tag.category] = [];
        }
        acc[tag.category].push(tag);
        return acc;
    }, {} as Record<string, Tag[]>);

    const activeFilterCount = selectedCategories.length + selectedPriceBands.length + selectedTags.length;

    return (
        <div className="bg-white/80 backdrop-blur-sm rounded-xl border border-gray-100 p-6 sticky top-24 shadow-sm max-h-[calc(100vh-7rem)] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-8 sticky top-0 bg-white/95 backdrop-blur-sm -mx-6 px-6 py-4 z-10 border-b border-gray-50">
                <h2 className="text-lg font-serif font-bold text-gray-900">
                    Filters
                    {activeFilterCount > 0 && (
                        <span className="ml-2 text-sm font-sans font-normal text-gray-500">
                            ({activeFilterCount})
                        </span>
                    )}
                </h2>
                {activeFilterCount > 0 && (
                    <button
                        onClick={onClear}
                        className="text-xs font-medium text-red-500 hover:text-red-700 transition-colors uppercase tracking-wide"
                    >
                        Clear all
                    </button>
                )}
            </div>

            {/* Categories */}
            <div className="mb-8 border-b border-gray-50 pb-6 last:border-0 last:pb-0">
                <button
                    onClick={() => toggleSection('categories')}
                    className="flex items-center justify-between w-full mb-4 group"
                >
                    <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide group-hover:text-blue-600 transition-colors">Categories</h3>
                    <ChevronDown
                        className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${expandedSections.has('categories') ? 'rotate-180' : ''
                            }`}
                    />
                </button>

                <div className={`space-y-3 transition-all duration-300 overflow-hidden ${expandedSections.has('categories') ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                    {categories.map((category) => (
                        <label
                            key={category.id}
                            className="flex items-center gap-3 cursor-pointer group"
                        >
                            <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${selectedCategories.includes(category.slug) ? 'bg-black border-black text-white' : 'border-gray-300 bg-white group-hover:border-gray-400'}`}>
                                {selectedCategories.includes(category.slug) && <div className="w-2 h-2 bg-white rounded-full" />}
                            </div>
                            <input
                                type="checkbox"
                                checked={selectedCategories.includes(category.slug)}
                                onChange={() => toggleCategory(category.slug)}
                                className="hidden"
                            />
                            <span className={`text-sm transition-colors ${selectedCategories.includes(category.slug) ? 'text-gray-900 font-medium' : 'text-gray-600 group-hover:text-gray-900'}`}>
                                {category.name}
                            </span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Price Bands */}
            <div className="mb-8 border-b border-gray-50 pb-6 last:border-0 last:pb-0">
                <button
                    onClick={() => toggleSection('price')}
                    className="flex items-center justify-between w-full mb-4 group"
                >
                    <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide group-hover:text-blue-600 transition-colors">Price Range</h3>
                    <ChevronDown
                        className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${expandedSections.has('price') ? 'rotate-180' : ''
                            }`}
                    />
                </button>

                <div className={`grid grid-cols-1 gap-2 transition-all duration-300 overflow-hidden ${expandedSections.has('price') ? 'max-h-48 opacity-100' : 'max-h-0 opacity-0'}`}>
                    {PRICE_BANDS.map((band) => (
                        <button
                            key={band}
                            onClick={() => togglePriceBand(band)}
                            className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-all duration-200 text-left ${selectedPriceBands.includes(band)
                                ? 'border-black bg-black text-white shadow-md'
                                : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-300 hover:bg-white'
                                }`}
                        >
                            {PRICE_BAND_LABELS[band]}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tags by Category */}
            {Object.entries(tagsByCategory).map(([category, categoryTags]) => (
                <div key={category} className="mb-8 border-b border-gray-50 pb-6 last:border-0 last:pb-0">
                    <button
                        onClick={() => toggleSection(category)}
                        className="flex items-center justify-between w-full mb-4 group"
                    >
                        <h3 className="font-semibold text-gray-900 text-sm uppercase tracking-wide capitalize group-hover:text-blue-600 transition-colors">
                            {category.replace('_', ' ')}
                        </h3>
                        <ChevronDown
                            className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${expandedSections.has(category) ? 'rotate-180' : ''
                                }`}
                        />
                    </button>

                    <div className={`flex flex-wrap gap-2 transition-all duration-300 overflow-hidden ${expandedSections.has(category) ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                        {categoryTags.map((tag) => (
                            <button
                                key={tag.id}
                                onClick={() => toggleTag(tag.slug)}
                                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-all duration-200 ${selectedTags.includes(tag.slug)
                                    ? 'bg-black text-white border-black'
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400 hover:text-black'
                                    }`}
                            >
                                {tag.name}
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
