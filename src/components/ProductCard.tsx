'use client';

import { Product } from '@/types/products';
import { ExternalLink, Heart } from 'lucide-react';
import { useState } from 'react';

interface ProductCardProps {
    product: Product;
    onView?: () => void;
}

export default function ProductCard({ product, onView }: ProductCardProps) {
    const [isLiked, setIsLiked] = useState(false);
    const [imageLoaded, setImageLoaded] = useState(false);

    const imageUrl = product.primary_image_url || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80';
    const displayTags = product.tags?.slice(0, 2) || [];

    // Calculate discount percentage
    const discountPercent = product.compare_at_price && product.compare_at_price > product.price
        ? Math.round((1 - product.price / product.compare_at_price) * 100)
        : 0;

    return (
        <a
            href={product.product_page_url}
            target="_blank"
            rel="noopener noreferrer"
            className="group cursor-pointer flex-shrink-0 w-72 bg-white border border-black/10 hover:border-black transition-all duration-200 block"
        >
            {/* Product Image - No rounded corners */}
            <div className="relative aspect-[3/4] overflow-hidden bg-gray-50">
                {!imageLoaded && (
                    <div className="absolute inset-0 bg-gray-100 animate-pulse" />
                )}

                <img
                    src={imageUrl}
                    alt={product.product_name}
                    className={`w-full h-full object-cover transition-opacity duration-300 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
                    loading="lazy"
                    onLoad={() => setImageLoaded(true)}
                />

                {/* Wishlist - Minimal */}
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsLiked(!isLiked);
                    }}
                    className={`absolute top-2 right-2 p-1.5 bg-white border border-black/10 hover:border-black transition-all ${isLiked ? 'bg-black text-white' : 'text-black'}`}
                >
                    <Heart className={`w-3 h-3 ${isLiked ? 'fill-current' : ''}`} />
                </button>

                {/* Sale Badge - Minimal */}
                {discountPercent > 0 && (
                    <div className="absolute top-2 left-2 px-2 py-1 bg-black text-white text-xs font-medium tracking-wide">
                        -{discountPercent}%
                    </div>
                )}

                {/* External Link on Hover */}
                <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <div className="p-1.5 bg-white border border-black/20">
                        <ExternalLink className="w-3 h-3 text-black" />
                    </div>
                </div>
            </div>

            {/* Product Info - Minimal spacing */}
            <div className="p-3 border-t border-black/10">
                <h3 className="text-xs font-medium text-black line-clamp-2 mb-2 leading-tight tracking-wide">
                    {product.product_name}
                </h3>

                <div className="flex items-baseline gap-2 mb-2">
                    <span className="text-sm font-bold text-black">
                        ₹{product.price.toLocaleString('en-IN')}
                    </span>
                    {product.compare_at_price && product.compare_at_price > product.price && (
                        <span className="text-xs text-black/40 line-through">
                            ₹{product.compare_at_price.toLocaleString('en-IN')}
                        </span>
                    )}
                </div>

                {displayTags.length > 0 && (
                    <div className="flex gap-1 flex-wrap">
                        {displayTags.map((tag, idx) => (
                            <span
                                key={idx}
                                className="px-2 py-0.5 text-xs border border-black/10 text-black/60 tracking-wide"
                            >
                                {tag}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        </a>
    );
}
