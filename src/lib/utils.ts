import { BrandWithTags } from '@/types/database';

interface BrandSignals {
    instagram_native?: boolean;
    meta_ads_active?: boolean;
    drop_scarcity_language?: boolean;
    shopify_store?: boolean;
    influencer_driven?: boolean;
    founder_led_branding?: boolean;
    total_clicks?: number;
    last_click_at?: string | null;
}

export function calculateBrandScore(brand: BrandSignals): number {
    let score = 0;

    // Signal-based scoring
    if (brand.instagram_native) score += 2;
    if (brand.meta_ads_active) score += 3;
    if (brand.drop_scarcity_language) score += 2;
    if (brand.shopify_store) score += 2;
    if (brand.influencer_driven) score += 1;
    if (brand.founder_led_branding) score += 1;

    // Engagement scoring (clicks)
    const clicks = brand.total_clicks || 0;
    if (clicks > 1000) score += 5;
    else if (clicks > 500) score += 3;
    else if (clicks > 100) score += 1;

    // Recency boost (clicked in last 7 days)
    if (brand.last_click_at) {
        const daysSinceClick = (Date.now() - new Date(brand.last_click_at).getTime()) / (1000 * 60 * 60 * 24);
        if (daysSinceClick <= 7) score += 2;
    }

    return score;
}

export function sortBrandsByScore(brands: BrandWithTags[]): BrandWithTags[] {
    return brands.sort((a, b) => {
        const scoreA = calculateBrandScore(a);
        const scoreB = calculateBrandScore(b);

        if (scoreA !== scoreB) {
            return scoreB - scoreA; // Higher score first
        }

        // Tie-breaker: total clicks
        return b.total_clicks - a.total_clicks;
    });
}

export function generateFingerprint(userAgent: string, ip?: string): string {
    const data = `${userAgent}-${ip || 'unknown'}`;
    // Simple hash function (in production, use crypto)
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
        const char = data.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
}

export function slugify(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
