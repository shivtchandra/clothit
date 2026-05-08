import { brandExistsByNameOrUrl } from './firebase-catalog';

// Helper functions for brand discovery

export function extractUrls(text: string): string[] {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const matches = text.match(urlRegex) || [];
    return matches.map(url => url.replace(/[.,;!?)]$/, '')); // Remove trailing punctuation
}

export function extractBrandName(url: string): string {
    try {
        const domain = new URL(url).hostname.replace('www.', '');
        const name = domain.split('.')[0];
        return name.charAt(0).toUpperCase() + name.slice(1);
    } catch {
        return '';
    }
}

export function isFashionWebsite(url: string): boolean {
    const fashionKeywords = [
        'fashion', 'clothing', 'apparel', 'wear', 'style',
        'tshirt', 'shirt', 'pants', 'dress', 'shoes',
        'streetwear', 'athleisure', 'ethnic', 'boutique'
    ];

    const lowerUrl = url.toLowerCase();
    return fashionKeywords.some(keyword => lowerUrl.includes(keyword));
}

export function isBigBrand(name: string): boolean {
    const bigBrands = [
        'zara', 'h&m', 'hm', 'nike', 'adidas', 'puma', 'reebok',
        'levis', 'tommy', 'calvin', 'gap', 'uniqlo', 'forever',
        'mango', 'marks', 'spencer', 'myntra', 'ajio', 'amazon',
        'flipkart', 'nykaa', 'tata', 'reliance', 'aditya birla'
    ];

    const normalized = name.toLowerCase();
    return bigBrands.some(big => normalized.includes(big));
}

export function isMarketplace(url: string): boolean {
    const marketplaces = [
        'myntra.com', 'ajio.com', 'amazon.in', 'flipkart.com',
        'nykaa.com', 'tatacliq.com', 'shopclues.com', 'snapdeal.com',
        'meesho.com', 'paytmmall.com'
    ];

    return marketplaces.some(m => url.includes(m));
}

export async function isDuplicate(name: string, url: string): Promise<boolean> {
    return brandExistsByNameOrUrl(name, url);
}

export async function validateWebsite(url: string): Promise<boolean> {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(url, {
            method: 'HEAD',
            signal: controller.signal
        });

        clearTimeout(timeout);
        return response.ok;
    } catch {
        return false;
    }
}

export function normalizeUrl(url: string): string {
    try {
        const parsed = new URL(url);
        return `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`.replace(/\/$/, '');
    } catch {
        return url;
    }
}
