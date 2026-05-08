'use client';

import { ReactNode, useRef, useState, useEffect } from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';

interface SectionRailProps {
    title: string;
    icon?: ReactNode;
    backgroundColor?: string;
    children: ReactNode;
    viewAllLink?: string;
}

export default function SectionRail({
    title,
    icon,
    backgroundColor = 'white',
    children,
    viewAllLink
}: SectionRailProps) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(true);

    const checkScroll = () => {
        if (scrollRef.current) {
            const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
            setCanScrollLeft(scrollLeft > 10);
            setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
        }
    };

    useEffect(() => {
        checkScroll();
        const scrollEl = scrollRef.current;
        if (scrollEl) {
            scrollEl.addEventListener('scroll', checkScroll);
            return () => scrollEl.removeEventListener('scroll', checkScroll);
        }
    }, [children]);

    const scroll = (direction: 'left' | 'right') => {
        if (scrollRef.current) {
            const scrollAmount = 400;
            scrollRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    return (
        <section className="py-12 bg-white border-b border-black/10">
            <div className="px-4 sm:px-6 lg:px-8">
                {/* Header - Left aligned, minimal */}
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <h2 className="text-h2 text-black">
                            {title}
                        </h2>
                    </div>

                    {viewAllLink && (
                        <a
                            href={viewAllLink}
                            className="text-xs text-black hover:opacity-60 transition-opacity tracking-wide border-b border-black/20 hover:border-black"
                        >
                            VIEW ALL
                        </a>
                    )}
                </div>

                {/* Scrollable Content */}
                <div className="relative">
                    {/* Left Arrow */}
                    {canScrollLeft && (
                        <button
                            onClick={() => scroll('left')}
                            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 p-2 bg-white border border-black/20 hover:border-black transition-all"
                            aria-label="Scroll left"
                        >
                            <ChevronLeft className="w-4 h-4 text-black" />
                        </button>
                    )}

                    {/* Right Arrow */}
                    {canScrollRight && (
                        <button
                            onClick={() => scroll('right')}
                            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 p-2 bg-white border border-black/20 hover:border-black transition-all"
                            aria-label="Scroll right"
                        >
                            <ChevronRight className="w-4 h-4 text-black" />
                        </button>
                    )}

                    {/* Scroll Container */}
                    <div
                        ref={scrollRef}
                        className="flex gap-6 overflow-x-auto scrollbar-hide scroll-smooth pb-2"
                    >
                        {children}
                    </div>
                </div>
            </div>
        </section>
    );
}
