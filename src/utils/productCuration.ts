/**
 * Product Curation Utility
 * Intelligent product scoring and filtering for homepage sections
 * Inspired by Myntra/Ajio curation algorithms
 */

export interface ScoredProduct {
    product: any;
    score: number;
    breakdown?: {
        priceScore: number;
        discountScore: number;
        imageScore: number;
        contextScore: number;
    };
}

export type CurationContext = 'trending' | 'drops' | 'new';

/**
 * Calculate price score based on sweet spot pricing
 * ₹500-₹2000 = 30pts (affordable luxury sweet spot)
 * ₹2000-₹3000 = 20pts (premium but accessible)
 * <₹500 = 10pts (too cheap, might look low quality)
 */
function calculatePriceScore(priceInput: any): number {
    const price = parseFloat(priceInput) || 0;
    if (price >= 500 && price <= 2000) return 30;
    if (price > 2000 && price <= 3000) return 20;
    if (price > 100 && price < 500) return 10;
    return 0;
}

/**
 * Calculate discount score
 * 30-50% = 25pts (sweet spot for perceived value)
 * 20-30% = 20pts (good deal)
 * 10-20% = 15pts (decent discount)
 * >50% = 10pts (might seem suspicious)
 */
function calculateDiscountScore(product: any): number {
    const price = parseFloat(product.price) || 0;
    const compareAt = parseFloat(product.compare_at_price) || 0;

    if (!compareAt || compareAt <= price) {
        return 0;
    }

    const discountPercent = ((compareAt - price) / compareAt) * 100;

    if (discountPercent >= 30 && discountPercent <= 50) return 25;
    if (discountPercent >= 20 && discountPercent < 30) return 20;
    if (discountPercent >= 10 && discountPercent < 20) return 15;
    if (discountPercent > 50) return 10;
    return 5;
}

/**
 * Calculate image quality score
 * Valid image URL = 20pts
 */
function calculateImageScore(product: any): number {
    if (product.primary_image_url &&
        product.primary_image_url.startsWith('http') &&
        !product.primary_image_url.includes('placeholder')) {
        return 20;
    }
    return 0;
}

/**
 * Calculate context-specific bonus score
 * Different contexts prioritize different attributes
 */
function calculateContextScore(product: any, context: CurationContext, brandPopularity?: number): number {
    let score = 0;

    switch (context) {
        case 'trending':
            // Trending prioritizes brand popularity and good discounts
            if (brandPopularity && brandPopularity > 0.7) score += 15;
            else if (brandPopularity && brandPopularity > 0.5) score += 10;

            // Bonus for products with tags suggesting popularity
            const trendingTags = ['bestseller', 'trending', 'popular', 'instagram'];
            if (product.tags?.some((tag: string) =>
                trendingTags.some(t => tag.toLowerCase().includes(t))
            )) {
                score += 10;
            }
            break;

        case 'drops':
            // Limited drops prioritize higher discounts and exclusivity
            const dropPrice = parseFloat(product.price) || 0;
            const dropCompareAt = parseFloat(product.compare_at_price) || 0;
            if (!dropCompareAt || dropCompareAt <= dropPrice) {
                score += 0; // No discount = not a real "drop"
            } else {
                const discountPercent = ((dropCompareAt - dropPrice) / dropCompareAt) * 100;
                if (discountPercent >= 30) score += 25;
                else if (discountPercent >= 20) score += 15;
            }

            // Bonus for limited/exclusive tags
            const dropTags = ['limited', 'exclusive', 'drop', 'sale'];
            if (product.tags?.some((tag: any) => {
                const tagName = typeof tag === 'string' ? tag : (tag?.name || tag?.slug || '');
                return dropTags.some(t => tagName.toLowerCase().includes(t));
            })) {
                score += 10;
            }
            break;

        case 'new':
            // Fresh arrivals prioritize variety and visual appeal
            // Give bonus to products in mid-price range for better visual appeal
            const newPrice = parseFloat(product.price) || 0;
            if (newPrice >= 800 && newPrice <= 2500) {
                score += 15;
            }

            // Bonus for new/fresh tags
            const newTags = ['new', 'fresh', 'latest', 'arrival'];
            if (product.tags?.some((tag: any) => {
                const tagName = typeof tag === 'string' ? tag : (tag?.name || tag?.slug || '');
                return newTags.some(t => tagName.toLowerCase().includes(t));
            })) {
                score += 10;
            }
            break;
    }

    return score;
}

/**
 * Score a single product based on multiple factors
 */
export function scoreProduct(
    product: any,
    context: CurationContext,
    brandPopularity: number = 0.5
): ScoredProduct {
    const priceScore = calculatePriceScore(product.price);
    const discountScore = calculateDiscountScore(product);
    const imageScore = calculateImageScore(product);
    const contextScore = calculateContextScore(product, context, brandPopularity);

    const totalScore = priceScore + discountScore + imageScore + contextScore;

    return {
        product,
        score: totalScore,
        breakdown: {
            priceScore,
            discountScore,
            imageScore,
            contextScore
        }
    };
}

/**
 * Curate products: filter, score, and select the best ones
 */
export function curateProducts(
    products: any[],
    context: CurationContext,
    limit: number = 12,
    maxPrice: number = 3000,
    brandPopularityMap?: Map<string, number>
): any[] {
    // Parse prices as numbers (API returns strings like "2498.00")
    const validProducts = products.filter(p => {
        const price = parseFloat(p.price) || 0;
        return price > 50 && // Minimum price (lowered from 100)
            price <= maxPrice && // Max price cap
            p.product_name; // Must have name
    });

    // If no valid products, return products with just price filter
    if (validProducts.length === 0) {
        const fallbackProducts = products.filter(p => {
            const price = parseFloat(p.price) || 0;
            return price > 10 && price <= maxPrice;
        });
        return fallbackProducts.slice(0, limit);
    }

    // Score all products
    const scoredProducts = validProducts.map(product => {
        const brandPopularity = brandPopularityMap?.get(product.brand_id) || 0.5;
        return scoreProduct(product, context, brandPopularity);
    });

    // Sort by score (highest first)
    scoredProducts.sort((a, b) => b.score - a.score);

    // Ensure diversity: don't show too many products from same brand
    const diverseProducts: ScoredProduct[] = [];
    const brandCount = new Map<string, number>();
    const maxPerBrand = Math.max(2, Math.floor(limit / 4)); // Max 2-3 products per brand

    for (const scored of scoredProducts) {
        const brandId = scored.product.brand_id;
        const currentCount = brandCount.get(brandId) || 0;

        if (currentCount < maxPerBrand) {
            diverseProducts.push(scored);
            brandCount.set(brandId, currentCount + 1);
        }

        if (diverseProducts.length >= limit) break;
    }

    // If we still don't have enough, add remaining high-scoring products
    if (diverseProducts.length < limit) {
        for (const scored of scoredProducts) {
            if (!diverseProducts.includes(scored)) {
                diverseProducts.push(scored);
                if (diverseProducts.length >= limit) break;
            }
        }
    }

    return diverseProducts.slice(0, limit).map(sp => sp.product);
}

/**
 * Calculate brand popularity based on sort order or tags
 * Higher index = more popular (for 'popular' sort)
 */
export function calculateBrandPopularity(brands: any[], sortType: 'popular' | 'new' | 'default'): Map<string, number> {
    const popularityMap = new Map<string, number>();

    brands.forEach((brand, index) => {
        let popularity = 0.5; // Default

        if (sortType === 'popular') {
            // Earlier in list = more popular
            popularity = 1 - (index / brands.length);
        } else if (sortType === 'new') {
            // For new brands, give slight boost to newer ones
            popularity = 0.6 + (0.4 * (1 - index / brands.length));
        }

        // Boost for brands with popular tags
        const popularTags = ['trending', 'popular', 'bestseller', 'featured'];
        if (brand.tags?.some((tag: any) => {
            // Tags can be objects with 'name' property or strings
            const tagName = typeof tag === 'string' ? tag : (tag?.name || tag?.slug || '');
            return popularTags.some(t => tagName.toLowerCase().includes(t));
        })) {
            popularity = Math.min(1, popularity + 0.2);
        }

        popularityMap.set(brand.id, popularity);
    });

    return popularityMap;
}
