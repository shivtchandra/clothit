import { X, ExternalLink, Tag } from 'lucide-react';
import { useState } from 'react';

interface ProductModalProps {
    isOpen: boolean;
    onClose: () => void;
    product: any; // Using any to be flexible with DB/Scraped shapes
    brandName?: string;
    brandSlug?: string; // For redirect tracking URL construction if needed
}

export default function ProductModal({ isOpen, onClose, product, brandName }: ProductModalProps) {
    const [activeImageIndex, setActiveImageIndex] = useState(0);

    if (!isOpen || !product) return null;

    // Normalize data
    const title = product.title || 'Untitled Product';
    const price = product.price ? `₹${product.price}` : 'Price unavailable';
    const description = product.description || 'No description available.';
    const productUrl = product.product_url || '#';

    // Handle images
    const images = Array.isArray(product.images) && product.images.length > 0
        ? product.images.map((img: any) => typeof img === 'string' ? img : img.url || img.src)
        : ['/placeholder.jpg'];

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Modal Content */}
            <div className="relative bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col md:flex-row animate-in fade-in zoom-in-95 duration-200">

                {/* Close Button (Mobile: Top Right, Desktop: Outside or Top Right inside) */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 z-10 p-2 bg-white/80 backdrop-blur rounded-full hover:bg-white text-gray-500 hover:text-black transition-colors"
                >
                    <X size={20} />
                </button>

                {/* Image Gallery Section (Left - 50%) */}
                <div className="w-full md:w-1/2 bg-gray-50 relative h-[40vh] md:h-auto md:min-h-[600px]">
                    <img
                        src={images[activeImageIndex]}
                        alt={title}
                        className="w-full h-full object-cover"
                    />

                    {/* Thumbnails (Overlay at bottom) */}
                    {images.length > 1 && (
                        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2 px-4 overflow-x-auto">
                            {images.map((img: string, idx: number) => (
                                <button
                                    key={idx}
                                    onClick={() => setActiveImageIndex(idx)}
                                    className={`w-12 h-12 rounded-lg border-2 overflow-hidden flex-shrink-0 transition-all ${activeImageIndex === idx ? 'border-black shadow-lg scale-110' : 'border-white/50 opacity-70 hover:opacity-100'
                                        }`}
                                >
                                    <img src={img} alt="" className="w-full h-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Details Section (Right - 50%) */}
                <div className="w-full md:w-1/2 p-6 md:p-10 overflow-y-auto flex flex-col">
                    <div className="mb-2">
                        {brandName && (
                            <span className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-2 block">
                                {brandName}
                            </span>
                        )}
                        <h2 className="text-2xl md:text-3xl font-serif font-bold text-gray-900 leading-tight mb-4">
                            {title}
                        </h2>
                        <div className="flex items-center gap-3 mb-6">
                            <span className="text-xl font-medium text-gray-900">{price}</span>
                            {product.compare_at_price && product.compare_at_price > product.price && (
                                <span className="text-base text-gray-400 line-through">
                                    ₹{product.compare_at_price}
                                </span>
                            )}
                            {product.compare_at_price && product.compare_at_price > product.price && (
                                <span className="px-2 py-1 bg-red-50 text-red-600 text-xs font-bold rounded">
                                    SAVE {(100 - (product.price / product.compare_at_price * 100)).toFixed(0)}%
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="prose prose-sm text-gray-600 mb-8 max-w-none">
                        <div dangerouslySetInnerHTML={{ __html: description }} />
                    </div>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-2 mb-8">
                        {product.inferred_fit && product.inferred_fit.map((tag: string) => (
                            <span key={tag} className="px-3 py-1 bg-gray-50 border border-gray-100 rounded-md text-xs font-medium text-gray-600 uppercase flex items-center gap-1">
                                <Tag size={12} /> {tag}
                            </span>
                        ))}
                        {product.inferred_fabric && product.inferred_fabric.map((tag: string) => (
                            <span key={tag} className="px-3 py-1 bg-gray-50 border border-gray-100 rounded-md text-xs font-medium text-gray-600 uppercase flex items-center gap-1">
                                <Tag size={12} /> {tag}
                            </span>
                        ))}
                    </div>

                    {/* Action Footer */}
                    <div className="mt-auto pt-6 border-t border-gray-100">
                        <a
                            href={productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full flex items-center justify-center gap-2 bg-black text-white py-4 rounded-xl font-bold hover:bg-gray-900 transition-all hover:shadow-lg transform active:scale-[0.98]"
                        >
                            View on Brand Website <ExternalLink size={18} />
                        </a>
                        <p className="text-center text-xs text-gray-400 mt-3">
                            You will be redirected to the official brand store to complete purchase.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
