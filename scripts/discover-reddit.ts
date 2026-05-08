import { query } from '../src/lib/db';
import {
    extractUrls,
    extractBrandName,
    isFashionWebsite,
    isBigBrand,
    isMarketplace,
    isDuplicate,
    normalizeUrl
} from '../src/lib/discovery-utils';

interface DiscoveredBrand {
    name: string;
    url: string;
    source: string;
}

async function scrapeRedditSubreddit(subreddit: string): Promise<DiscoveredBrand[]> {
    console.log(`🔍 Scraping r/${subreddit}...`);

    try {
        // Use Reddit JSON API (no auth needed for public posts)
        const response = await fetch(
            `https://www.reddit.com/r/${subreddit}/search.json?q=brand+OR+website+OR+store&limit=100&sort=new`,
            {
                headers: {
                    'User-Agent': 'BrandDiscoveryBot/1.0'
                }
            }
        );

        const data = await response.json();
        const posts = data.data?.children || [];

        const brands: DiscoveredBrand[] = [];

        for (const post of posts) {
            const postData = post.data;
            const text = `${postData.title} ${postData.selftext} ${postData.url}`;

            // Extract URLs
            const urls = extractUrls(text);

            for (const url of urls) {
                // Skip Reddit URLs
                if (url.includes('reddit.com') || url.includes('redd.it')) continue;

                // Check if fashion website
                if (!isFashionWebsite(url)) continue;

                // Check if marketplace
                if (isMarketplace(url)) continue;

                const name = extractBrandName(url);

                // Check if big brand
                if (isBigBrand(name)) continue;

                const normalizedUrl = normalizeUrl(url);

                // Check for duplicates
                if (await isDuplicate(name, normalizedUrl)) continue;

                brands.push({
                    name,
                    url: normalizedUrl,
                    source: `reddit_${subreddit}`
                });
            }
        }

        return brands;

    } catch (error) {
        console.error(`Error scraping r/${subreddit}:`, error);
        return [];
    }
}

async function discoverFromReddit(): Promise<DiscoveredBrand[]> {
    console.log('\n🔍 Starting Reddit Discovery...\n');

    const subreddits = [
        'IndianFashionAddicts',
        'IndianStreetwear',
        'malefashionadvice', // Will filter for India
        'streetwear',
        'FashionReps',
        'DesignerReps'
    ];

    const allBrands: DiscoveredBrand[] = [];

    for (const subreddit of subreddits) {
        const brands = await scrapeRedditSubreddit(subreddit);
        allBrands.push(...brands);

        console.log(`  Found ${brands.length} brands from r/${subreddit}`);

        // Rate limiting: wait 2 seconds between subreddits
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Remove duplicates
    const uniqueBrands = allBrands.filter((brand, index, self) =>
        index === self.findIndex(b => b.url === brand.url)
    );

    console.log(`\n✅ Found ${uniqueBrands.length} unique brands from Reddit\n`);

    return uniqueBrands;
}

async function addToDiscoveryQueue(brand: DiscoveredBrand) {
    try {
        // Check Shopify
        const isShopify = await detectShopify(brand.url);

        // Calculate score
        let score = 0;
        if (isShopify) score += 2;
        if (brand.source.includes('reddit')) score += 1; // Reddit mentions are valuable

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
                false,
                true,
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

async function runRedditDiscovery() {
    console.log('🚀 Starting Reddit Discovery\n');

    try {
        const brands = await discoverFromReddit();

        console.log(`\n📝 Adding ${brands.length} brands to discovery queue...\n`);

        for (const brand of brands) {
            await addToDiscoveryQueue(brand);
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        console.log('\n✅ Reddit discovery complete!');
        process.exit(0);

    } catch (error) {
        console.error('Fatal error:', error);
        process.exit(1);
    }
}

runRedditDiscovery();
