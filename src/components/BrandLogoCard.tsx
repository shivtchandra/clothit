'use client';

import Link from 'next/link';
import { Brand } from '@/lib/supabase-catalog';
import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';

interface BrandLogoCardProps {
    brand: Brand;
}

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

// Subtle accent colors per category (very light, editorial feel)
const CATEGORY_BG: Record<string, string> = {
    streetwear: '#F4F1EE',
    formals: '#EEF1F4',
    'ethnic-fusion': '#F4EEEE',
    athleisure: '#EEF4F0',
    accessories: '#F2EEF4',
    footwear: '#F4F2EE',
    womenswear: '#F4EEF2',
    contemporary: '#F0F0F0',
    sustainable: '#EEF4EE',
    jewelry: '#F4F0E8',
    electronics: '#EEF2F4',
    luggage: '#F0EEF4',
    lifestyle: '#F2F4EE',
    default: '#F5F5F3',
};

function getDomain(url: string): string {
    try {
        return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./, '');
    } catch {
        return '';
    }
}

function getInitials(name: string): string {
    return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

export default function BrandLogoCard({ brand }: BrandLogoCardProps) {
    const [logoStage, setLogoStage] = useState(0); // 0=primary, 1=clearbit, 2=google, 3=initials
    const domain = getDomain(brand.website_url || '');

    // Logo priority: Supabase logo_url → Clearbit → Google favicons → initials
    const logoSources = [
        brand.logo_url,
        domain ? `https://logo.clearbit.com/${domain}` : null,
        domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : null,
    ].filter(Boolean) as string[];

    const logoSrc = logoStage < logoSources.length ? logoSources[logoStage] : null;
    const useSmallIcon = logoStage === 2; // Google favicon is small

    const bgColor = CATEGORY_BG[brand.primary_category || ''] || CATEGORY_BG.default;
    const categoryLabel = CATEGORY_LABELS[brand.primary_category || ''] || brand.primary_category || 'Fashion';

    return (
        <Link
            href={`/brands/${brand.slug}`}
            className="group block bg-white border border-black/8 hover:border-black transition-all duration-200 overflow-hidden"
        >
            {/* Logo area */}
            <div
                className="relative h-36 flex items-center justify-center"
                style={{ backgroundColor: bgColor }}
            >
                {logoSrc ? (
                    <img
                        src={logoSrc}
                        alt={brand.name}
                        className={`object-contain select-none ${useSmallIcon ? 'w-12 h-12' : 'max-h-16 max-w-[72%] w-auto'}`}
                        loading="lazy"
                        onError={() => setLogoStage(s => s + 1)}
                    />
                ) : (
                    // Initials fallback
                    <div className="flex items-center justify-center">
                        <span className="text-3xl font-bold tracking-tight text-black/20">
                            {getInitials(brand.name)}
                        </span>
                    </div>
                )}

                {/* Arrow on hover */}
                <div className="absolute top-3 right-3 p-1 border border-black/0 group-hover:border-black/20 transition-all">
                    <ArrowUpRight className="w-3 h-3 text-black/0 group-hover:text-black/40 transition-colors" />
                </div>
            </div>

            {/* Info */}
            <div className="px-4 py-3 border-t border-black/6">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <h3 className="text-[13px] font-bold text-black tracking-tight truncate">
                            {brand.name}
                        </h3>
                        <p className="text-[10px] text-black/40 uppercase tracking-widest mt-0.5">
                            {categoryLabel}
                        </p>
                    </div>
                    <span className="text-[11px] text-black/40 font-mono flex-shrink-0 mt-0.5">
                        {brand.price_band || '₹₹'}
                    </span>
                </div>
            </div>
        </Link>
    );
}
