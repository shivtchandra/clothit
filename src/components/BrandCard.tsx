import Link from 'next/link';
import { BrandWithTags } from '@/types/database';
import { ShoppingBag, ArrowUpRight } from 'lucide-react';

interface BrandCardProps {
    brand: BrandWithTags;
}

export default function BrandCard({ brand }: BrandCardProps) {
    const displayCategory = brand.primary_category || 'Fashion';

    return (
        <Link href={`/brands/${brand.slug}`} className="group block h-full">
            <div className="card-premium h-full flex flex-col">
                {/* Brand Header */}
                <div className="p-5 flex items-start justify-between border-b border-gray-100 bg-gray-50/50">
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            {brand.logo_url ? (
                                <img
                                    src={brand.logo_url}
                                    alt={brand.name}
                                    className="w-14 h-14 rounded-xl object-cover ring-2 ring-gray-100 shadow-sm group-hover:ring-gray-200 transition-all"
                                />
                            ) : (
                                <div className="w-14 h-14 rounded-xl bg-gray-900 text-white flex items-center justify-center text-lg font-bold shadow-sm">
                                    {brand.name.substring(0, 2).toUpperCase()}
                                </div>
                            )}
                            {brand.shopify_store && (
                                <div className="absolute -bottom-1 -right-1 bg-green-100 text-green-600 p-1 rounded-full border-2 border-white" title="Live Products">
                                    <ShoppingBag size={10} strokeWidth={3} />
                                </div>
                            )}
                        </div>

                        <div>
                            <h3 className="font-bold text-gray-900 group-hover:text-gray-600 transition-colors line-clamp-1 text-lg">
                                {brand.name}
                            </h3>
                            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mt-0.5">
                                {displayCategory}
                            </p>
                        </div>
                    </div>

                    <span className="tag-premium">
                        {brand.price_band}
                    </span>
                </div>

                {/* Description & Tags */}
                <div className="p-5 flex-grow flex flex-col">
                    {brand.description && (
                        <p className="text-sm text-gray-600 line-clamp-3 mb-4 leading-relaxed">
                            {brand.description}
                        </p>
                    )}

                    {/* Tags */}
                    <div className="flex flex-wrap gap-2 mt-auto">
                        {brand.tags && brand.tags.slice(0, 3).map(tag => (
                            <span
                                key={tag.id}
                                className="text-xs font-medium text-gray-500 bg-gray-100 px-2.5 py-1 rounded-md"
                            >
                                {tag.name}
                            </span>
                        ))}
                        {brand.tags && brand.tags.length > 3 && (
                            <span className="text-xs text-gray-400 px-1 py-1">+{brand.tags.length - 3}</span>
                        )}
                    </div>
                </div>

                {/* Footer CTA */}
                <div className="px-5 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between group-hover:bg-gray-100 transition-colors">
                    <span className="text-sm font-semibold text-gray-700">
                        View Collection
                    </span>
                    <div className="w-8 h-8 rounded-full bg-gray-200 group-hover:bg-gray-900 flex items-center justify-center transition-all">
                        <ArrowUpRight size={16} className="text-gray-500 group-hover:text-white transition-colors" />
                    </div>
                </div>
            </div>
        </Link>
    );
}
