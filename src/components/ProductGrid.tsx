'use client';

import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';

interface Product {
    id: string;
    product_name: string;
    price: number;
    primary_image_url: string;
    product_page_url: string;
    brand_name?: string;
}

interface ProductGridProps {
    products: Product[];
    title?: string;
    subtitle?: string;
}

function formatPrice(price: number): string {
    return `₹${price.toLocaleString('en-IN')}`;
}

export default function ProductGrid({ products, title = "Featured Products", subtitle }: ProductGridProps) {
    if (products.length === 0) return null;

    return (
        <section className="py-16 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="text-center mb-12">
                    <h2 className="text-3xl sm:text-4xl font-serif font-bold text-gray-900 mb-4">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="text-gray-600 max-w-2xl mx-auto">
                            {subtitle}
                        </p>
                    )}
                </div>

                {/* Product Grid */}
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
                                {product.brand_name && (
                                    <div className="absolute top-2 left-2 px-2 py-1 bg-white/90 backdrop-blur-sm rounded-md text-xs font-medium text-gray-900">
                                        {product.brand_name}
                                    </div>
                                )}
                            </div>

                            {/* Product Info */}
                            <div className="p-3 sm:p-4">
                                <h3 className="text-sm font-medium text-gray-900 mb-1 line-clamp-2 group-hover:text-blue-600 transition-colors">
                                    {product.product_name}
                                </h3>
                                <div className="flex items-center justify-between">
                                    <span className="text-base font-bold text-gray-900">
                                        {formatPrice(product.price)}
                                    </span>
                                    <ShoppingBag size={16} className="text-gray-400 group-hover:text-blue-600 transition-colors" />
                                </div>
                            </div>
                        </a>
                    ))}
                </div>
            </div>
        </section>
    );
}
