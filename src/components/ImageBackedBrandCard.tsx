'use client';

import Link from 'next/link';
import { BrandWithTags } from '@/types/database';
import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';

interface ImageBackedBrandCardProps {
    brand: BrandWithTags;
    productImages?: string[];
    priceRange?: { min: number; max: number } | null;
    size?: 'full' | 'fixed'; // 'full' for grid, 'fixed' for horizontal scroll
}

function formatPrice(price: number): string {
    if (price >= 100000) {
        return `₹${(price / 100000).toFixed(1)}L`;
    } else if (price >= 1000) {
        return `₹${(price / 1000).toFixed(price >= 10000 ? 0 : 1)}K`;
    }
    return `₹${price.toLocaleString('en-IN')}`;
}

export default function ImageBackedBrandCard({ brand, productImages = [], priceRange, size = 'fixed' }: ImageBackedBrandCardProps) {
    const [imageLoaded, setImageLoaded] = useState(false);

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

    const categoryPlaceholder = categoryImages[brand.primary_category || ''] ||
        'https://images.unsplash.com/photo-1445205170230-053b83016050?w=800&q=80';

    const logoAsBackground = Boolean(brand.logo_url);
    const backgroundImage = brand.logo_url || productImages[0] || categoryPlaceholder;
    const displayCategory = brand.primary_category || 'Fashion';
    const displayTags = brand.tags?.slice(0, 2).map(t => t.name) || [];

    const widthClass = size === 'full' ? 'w-full' : 'flex-shrink-0 w-80';

    return (
        <Link
            href={`/brands/${brand.slug}`}
            className={`group block relative h-80 ${widthClass} bg-white border border-black/10 hover:border-black transition-all duration-200 overflow-hidden`}
        >
            {!imageLoaded && (
                <div className="absolute inset-0 bg-gray-100 animate-pulse" />
            )}

            {/* Background Asset */}
            <div
                className={`absolute inset-0 transition-opacity duration-300 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
                style={{
                    backgroundColor: logoAsBackground ? 'var(--paper-white)' : undefined,
                    backgroundImage: `url(${backgroundImage})`,
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: logoAsBackground ? '62%' : 'cover',
                    opacity: logoAsBackground ? 0.22 : 0.4,
                }}
            />

            {logoAsBackground && (
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.0),rgba(255,255,255,0.65)_72%,rgba(255,255,255,0.92)_100%)]" />
            )}

            <img
                src={backgroundImage}
                alt=""
                className="hidden"
                onLoad={() => setImageLoaded(true)}
            />

            {/* Content - Black text on white */}
            <div className="absolute inset-0 p-4 flex flex-col justify-end">
                {brand.logo_url && !logoAsBackground && (
                    <div className="mb-3">
                        <img
                            src={brand.logo_url}
                            alt={brand.name}
                            className="w-10 h-10 object-cover border border-black/10"
                        />
                    </div>
                )}

                <h3 className="text-lg font-bold text-black mb-2 tracking-tight">
                    {brand.name}
                </h3>

                {/* Tags - Minimal */}
                <div className="flex flex-wrap gap-1 mb-3">
                    <span className="text-xs px-2 py-0.5 border border-black/10 text-black/60 tracking-wide">
                        {displayCategory}
                    </span>
                    {displayTags.map((tag, idx) => (
                        <span
                            key={idx}
                            className="text-xs px-2 py-0.5 border border-black/10 text-black/60 tracking-wide"
                        >
                            {tag}
                        </span>
                    ))}
                </div>

                {/* Price & Arrow */}
                <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-black/80 tracking-wide">
                        {priceRange && priceRange.min > 0
                            ? `${formatPrice(priceRange.min)} - ${formatPrice(priceRange.max)}`
                            : brand.price_band || '₹₹'
                        }
                    </span>

                    <div className="p-1 border border-black/20 group-hover:bg-black group-hover:border-black transition-all">
                        <ArrowUpRight className="w-3 h-3 text-black group-hover:text-white transition-colors" />
                    </div>
                </div>
            </div>
        </Link>
    );
}
