import { query } from '../src/lib/db';
import {
    extractBrandName,
    isBigBrand,
    isMarketplace,
    isDuplicate,
    normalizeUrl
} from '../src/lib/discovery-utils';

interface DiscoveredBrand {
    name: string;
    url: string;
    source: string;
    category?: string;
}

async function scrapeFurrl(): Promise<DiscoveredBrand[]> {
    console.log('🔍 Scraping Furrl...');

    try {
        // Furrl has a public API/directory
        // For now, we'll use a manual list of known D2C brands from Furrl
        const furrlBrands = [
            { name: 'Overstorey', url: 'https://overstorey.in', category: 'streetwear' },
            { name: 'Beyours', url: 'https://beyours.in', category: 'streetwear' },
            { name: 'Nobero', url: 'https://nobero.com', category: 'athleisure' },
            { name: 'Sassafras', url: 'https://sassafras.in', category: 'womenswear' },
            { name: 'Chemistry', url: 'https://chemistry.co.in', category: 'womenswear' },
            { name: 'Rare Rabbit Women', url: 'https://rarerabbit.in/women', category: 'womenswear' },
            { name: 'Performax', url: 'https://performax.in', category: 'athleisure' },
            { name: 'Ranger', url: 'https://ranger.in', category: 'outdoor' },
            { name: 'Blacksmith', url: 'https://blacksmith.in', category: 'formals' },
            { name: 'Strutt', url: 'https://strutt.in', category: 'footwear' }
        ];

        const brands: DiscoveredBrand[] = [];

        for (const brand of furrlBrands) {
            const normalizedUrl = normalizeUrl(brand.url);

            if (await isDuplicate(brand.name, normalizedUrl)) continue;
            if (isBigBrand(brand.name)) continue;

            brands.push({
                name: brand.name,
                url: normalizedUrl,
                source: 'marketplace_furrl',
                category: brand.category
            });
        }

        return brands;

    } catch (error) {
        console.error('Error scraping Furrl:', error);
        return [];
    }
}

async function scrapeLBB(): Promise<DiscoveredBrand[]> {
    console.log('🔍 Scraping LBB (Little Black Book)...');

    try {
        // LBB curated D2C brands
        const lbbBrands = [
            { name: 'Gully Gen', url: 'https://gullygen.com', category: 'streetwear' },
            { name: 'Atrangi Store', url: 'https://atrangistore.com', category: 'streetwear' },
            { name: 'Urbano Fashion', url: 'https://urbanofashion.in', category: 'streetwear' },
            { name: 'Maniac', url: 'https://maniacstore.in', category: 'streetwear' },
            { name: 'Tripr', url: 'https://tripr.in', category: 'streetwear' },
            { name: 'Kica', url: 'https://kica.in', category: 'athleisure' },
            { name: 'Fitspire', url: 'https://fitspire.in', category: 'athleisure' },
            { name: 'Harpa', url: 'https://harpa.in', category: 'womenswear' },
            { name: 'Karmic Vision', url: 'https://karmicvision.com', category: 'womenswear' },
            { name: 'Voylla', url: 'https://voylla.com', category: 'accessories' }
        ];

        const brands: DiscoveredBrand[] = [];

        for (const brand of lbbBrands) {
            const normalizedUrl = normalizeUrl(brand.url);

            if (await isDuplicate(brand.name, normalizedUrl)) continue;
            if (isBigBrand(brand.name)) continue;

            brands.push({
                name: brand.name,
                url: normalizedUrl,
                source: 'marketplace_lbb',
                category: brand.category
            });
        }

        return brands;

    } catch (error) {
        console.error('Error scraping LBB:', error);
        return [];
    }
}

async function discoverFromMarketplaces(): Promise<DiscoveredBrand[]> {
    console.log('\n🔍 Starting Marketplace Discovery...\n');

    const furrlBrands = await scrapeFurrl();
    console.log(`  Found ${furrlBrands.length} brands from Furrl`);

    const lbbBrands = await scrapeLBB();
    console.log(`  Found ${lbbBrands.length} brands from LBB`);

    const allBrands = [...furrlBrands, ...lbbBrands];

    // Remove duplicates
    const uniqueBrands = allBrands.filter((brand, index, self) =>
        index === self.findIndex(b => b.url === brand.url)
    );

    console.log(`\n✅ Found ${uniqueBrands.length} unique brands from marketplaces\n`);

    return uniqueBrands;
}

async function addToDiscoveryQueue(brand: DiscoveredBrand) {
    try {
        // Check Shopify
        const isShopify = await detectShopify(brand.url);

        // Calculate score
        let score = 2; // Marketplace discovery is valuable
        if (isShopify) score += 2;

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

async function runMarketplaceDiscovery() {
    console.log('🚀 Starting Marketplace Discovery\n');

    try {
        const brands = await discoverFromMarketplaces();

        console.log(`\n📝 Adding ${brands.length} brands to discovery queue...\n`);

        for (const brand of brands) {
            await addToDiscoveryQueue(brand);
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        console.log('\n✅ Marketplace discovery complete!');
        process.exit(0);

    } catch (error) {
        console.error('Fatal error:', error);
        process.exit(1);
    }
}

runMarketplaceDiscovery();
