import { query } from '../src/lib/db';
import {
    extractUrls,
    extractBrandName,
    isFashionWebsite,
    isBigBrand,
    isMarketplace,
    isDuplicate,
    validateWebsite,
    normalizeUrl
} from '../src/lib/discovery-utils';

interface DiscoveredBrand {
    name: string;
    url: string;
    source: string;
}

async function scrapeGoogleSearch(query: string): Promise<DiscoveredBrand[]> {
    console.log(`🔍 Searching Google: "${query}"`);

    try {
        // Use SerpAPI or similar service (free tier available)
        // For now, we'll use a simple fetch approach
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

        const response = await fetch(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
            }
        });

        const html = await response.text();

        // Extract URLs from search results
        const urlMatches = html.match(/https?:\/\/[^\s"<>]+/g) || [];
        const uniqueUrls = [...new Set(urlMatches)];

        const brands: DiscoveredBrand[] = [];

        for (const url of uniqueUrls) {
            // Filter out Google URLs and common non-brand sites
            if (url.includes('google.com') ||
                url.includes('youtube.com') ||
                url.includes('facebook.com') ||
                url.includes('instagram.com')) {
                continue;
            }

            // Check if it's a fashion website
            if (!isFashionWebsite(url)) continue;

            // Check if it's a marketplace
            if (isMarketplace(url)) continue;

            const name = extractBrandName(url);

            // Check if it's a big brand
            if (isBigBrand(name)) continue;

            // Normalize URL
            const normalizedUrl = normalizeUrl(url);

            // Check for duplicates
            if (await isDuplicate(name, normalizedUrl)) continue;

            brands.push({
                name,
                url: normalizedUrl,
                source: 'google_search'
            });

            // Limit to 10 per query to avoid overwhelming
            if (brands.length >= 10) break;
        }

        return brands;

    } catch (error) {
        console.error(`Error scraping Google for "${query}":`, error);
        return [];
    }
}

async function discoverFromGoogle(): Promise<DiscoveredBrand[]> {
    console.log('\n🔍 Starting Google Search Discovery...\n');

    const queries = [
        'indian streetwear brands shopify',
        'd2c fashion brands india',
        'instagram fashion brands india online',
        'limited drop clothing india',
        'oversized t-shirt brands india',
        'indian athleisure brands online',
        'ethnic fusion wear brands india',
        'sustainable fashion brands india',
        'made to measure shirts india',
        'indie fashion brands india'
    ];

    const allBrands: DiscoveredBrand[] = [];

    for (const query of queries) {
        const brands = await scrapeGoogleSearch(query);
        allBrands.push(...brands);

        // Rate limiting: wait 2 seconds between queries
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Remove duplicates
    const uniqueBrands = allBrands.filter((brand, index, self) =>
        index === self.findIndex(b => b.url === brand.url)
    );

    console.log(`\n✅ Found ${uniqueBrands.length} unique brands from Google\n`);

    return uniqueBrands;
}

async function addToDiscoveryQueue(brand: DiscoveredBrand) {
    try {
        // Validate website first
        const isValid = await validateWebsite(brand.url);
        if (!isValid) {
            console.log(`  ⚠️  Skipping ${brand.name} (website not accessible)`);
            return;
        }

        // Check Shopify
        const isShopify = await detectShopify(brand.url);

        // Calculate score
        let score = 0;
        if (isShopify) score += 2;
        if (brand.source === 'google_search') score += 1;

        await query(
            `INSERT INTO discovery_queue (
        brand_name, website_url, discovered_via, score,
        shopify_backed, instagram_native, no_offline_stores,
        status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (website_url) DO NOTHING`,
            [
                brand.name,
                brand.url,
                brand.source,
                score,
                isShopify,
                false, // Will be updated by Instagram discovery
                true,  // Assume digital-first
                'pending'
            ]
        );

        console.log(`  ✅ Added ${brand.name} (score: ${score}, Shopify: ${isShopify})`);

    } catch (error) {
        console.error(`  ❌ Error adding ${brand.name}:`, error);
    }
}

async function detectShopify(url: string): Promise<boolean> {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(`${url}/products.json?limit=1`, {
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (response.ok) {
            const data = await response.json();
            return data.products && Array.isArray(data.products);
        }

        return false;
    } catch {
        return false;
    }
}

async function runGoogleDiscovery() {
    console.log('🚀 Starting Google Search Discovery\n');

    try {
        const brands = await discoverFromGoogle();

        console.log(`\n📝 Adding ${brands.length} brands to discovery queue...\n`);

        for (const brand of brands) {
            await addToDiscoveryQueue(brand);
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        console.log('\n✅ Google discovery complete!');
        process.exit(0);

    } catch (error) {
        console.error('Fatal error:', error);
        process.exit(1);
    }
}

runGoogleDiscovery();
