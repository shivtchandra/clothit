'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

interface HeroBannerProps {
    title: string;
    subtitle?: string;
    imageUrl?: string;
    height?: string;
}

export default function HeroBanner({
    title,
    subtitle,
    imageUrl = '/images/clark-street-mercantile-qnKhZJPKFD8-unsplash.jp',
    height = '400px'
}: HeroBannerProps) {
    return (
        <div
            className="relative w-full overflow-hidden bg-paper-white"
            style={{ height }}
        >
            {/* Background Image - Subtle, not dominant */}
            <div
                className="absolute inset-0 bg-cover bg-center opacity-20"
                style={{
                    backgroundImage: `url(${imageUrl})`,
                }}
            />

            {/* Content - Hard Left Aligned */}
            <div className="relative h-full flex items-center">
                <div className="px-4 sm:px-6 lg:px-8 w-full">
                    <div className="max-w-2xl">
                        {/* Title - Typewriter style, left-aligned */}
                        <h1 className="text-display text-black mb-4 leading-tight">
                            {title}
                        </h1>

                        {subtitle && (
                            <p className="text-sm text-black/70 mb-8 max-w-lg leading-relaxed tracking-wide">
                                {subtitle}
                            </p>
                        )}

                        {/* CTA Buttons - Minimal, bordered */}
                        <div className="flex flex-wrap gap-3">
                            <Link
                                href="/shop"
                                className="inline-flex items-center gap-2 px-6 py-2.5 border border-black text-black text-xs font-medium tracking-wide hover:bg-black hover:text-white transition-all duration-200"
                            >
                                SHOP NOW
                                <ArrowRight className="w-3 h-3" />
                            </Link>
                            <Link
                                href="/directory"
                                className="inline-flex items-center gap-2 px-6 py-2.5 border border-black/30 text-black text-xs font-medium tracking-wide hover:border-black transition-all duration-200"
                            >
                                BROWSE BRANDS
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
