// Diversity ranking utilities

export interface Brand {
    id: string;
    name: string;
    total_clicks: number;
    created_at: string;
    score: number;
    [key: string]: any;
}

export function calculateBrandScore(brand: Brand): number {
    let score = 0;

    // Meta Ads active
    if (brand.meta_ads_active) score += 3;

    // Shopify store
    if (brand.shopify_store) score += 2;

    // Instagram native
    if (brand.instagram_native) score += 2;

    // Influencer driven
    if (brand.influencer_driven) score += 1;

    // Founder-led branding
    if (brand.founder_led_branding) score += 1;

    // Click-based boost
    if (brand.total_clicks > 1000) score += 5;
    else if (brand.total_clicks > 500) score += 3;
    else if (brand.total_clicks > 100) score += 1;

    return score;
}

export function applyDiversityRanking(brands: Brand[]): Brand[] {
    if (brands.length === 0) return brands;

    // Calculate scores for all brands
    const scoredBrands = brands.map(brand => ({
        ...brand,
        score: calculateBrandScore(brand)
    }));

    // Sort by relevance score
    const sortedByScore = [...scoredBrands].sort((a, b) => b.score - a.score);

    // Identify new brands (< 30 days old)
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const newBrands = scoredBrands.filter(b =>
        new Date(b.created_at).getTime() > thirtyDaysAgo
    );

    // Identify low-click brands (< 100 clicks)
    const lowClickBrands = scoredBrands.filter(b => b.total_clicks < 100);

    // Calculate split counts
    const total = brands.length;
    const top60Count = Math.floor(total * 0.6);
    const next20Count = Math.floor(total * 0.2);
    const remaining = total - top60Count - (next20Count * 2);

    // Build result with 60/20/20 split
    const result: Brand[] = [];
    const used = new Set<string>();

    // 1. Top 60% by relevance score
    for (let i = 0; i < top60Count && i < sortedByScore.length; i++) {
        result.push(sortedByScore[i]);
        used.add(sortedByScore[i].id);
    }

    // 2. Next 20% from new brands (shuffled)
    const shuffledNew = shuffle(newBrands.filter(b => !used.has(b.id)));
    for (let i = 0; i < next20Count && i < shuffledNew.length; i++) {
        result.push(shuffledNew[i]);
        used.add(shuffledNew[i].id);
    }

    // 3. Next 20% from low-click brands (shuffled)
    const shuffledLowClick = shuffle(lowClickBrands.filter(b => !used.has(b.id)));
    for (let i = 0; i < next20Count && i < shuffledLowClick.length; i++) {
        result.push(shuffledLowClick[i]);
        used.add(shuffledLowClick[i].id);
    }

    // 4. Fill remaining with any unused brands
    const unused = scoredBrands.filter(b => !used.has(b.id));
    for (let i = 0; i < remaining && i < unused.length; i++) {
        result.push(unused[i]);
    }

    return result;
}

function shuffle<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// Helper: Get diversity stats
export function getDiversityStats(brands: Brand[]): {
    topBrands: number;
    newBrands: number;
    lowClickBrands: number;
} {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const newCount = brands.filter(b =>
        new Date(b.created_at).getTime() > thirtyDaysAgo
    ).length;

    const lowClickCount = brands.filter(b => b.total_clicks < 100).length;

    return {
        topBrands: brands.length - newCount - lowClickCount,
        newBrands: newCount,
        lowClickBrands: lowClickCount
    };
}
