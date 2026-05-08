import { queryMany, query } from '../src/lib/db';

/**
 * Verify and fix brand website URLs by searching for official websites
 */

interface Brand {
    id: string;
    name: string;
    website_url: string;
}

async function searchBrandWebsite(brandName: string): Promise<string | null> {
    try {
        // Use DuckDuckGo HTML search
        const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(brandName + ' official website india')}`;

        const response = await fetch(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
            }
        });

        const html = await response.text();

        // Extract first non-ad link
        const linkMatch = html.match(/href="([^"]+)"[^>]*class="result__a"/);
        if (linkMatch && linkMatch[1]) {
            let url = linkMatch[1];

            // Clean up DuckDuckGo redirect
            if (url.includes('uddg=')) {
                const uddgMatch = url.match(/uddg=([^&]+)/);
                if (uddgMatch) {
                    url = decodeURIComponent(uddgMatch[1]);
                }
            }

            // Normalize URL
            try {
                const urlObj = new URL(url);
                return urlObj.origin;
            } catch {
                return null;
            }
        }

        return null;
    } catch (error) {
        console.error(`  Error searching for ${brandName}:`, error);
        return null;
    }
}

async function verifyBrandUrls() {
    console.log('🔍 Verifying Brand Website URLs\n');

    // Get all active brands
    const brands = await queryMany(
        `SELECT id, name, website_url 
         FROM brands 
         WHERE is_active = true 
         ORDER BY name`
    ) as Brand[];

    console.log(`Found ${brands.length} brands to verify\n`);

    let updatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const brand of brands) {
        console.log(`\n📌 ${brand.name}`);
        console.log(`   Current: ${brand.website_url}`);

        // Search for official website
        const officialUrl = await searchBrandWebsite(brand.name);

        if (officialUrl) {
            console.log(`   Found: ${officialUrl}`);

            // Check if URL needs updating
            if (brand.website_url !== officialUrl) {
                try {
                    await query(
                        'UPDATE brands SET website_url = $1 WHERE id = $2',
                        [officialUrl, brand.id]
                    );
                    console.log(`   ✅ Updated!`);
                    updatedCount++;
                } catch (error) {
                    console.log(`   ❌ Error updating`);
                    errorCount++;
                }
            } else {
                console.log(`   ✓ Already correct`);
                skippedCount++;
            }
        } else {
            console.log(`   ⚠️  Could not find official website`);
            skippedCount++;
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 URL Verification Summary:');
    console.log(`   Total brands: ${brands.length}`);
    console.log(`   Updated: ${updatedCount}`);
    console.log(`   Skipped (already correct): ${skippedCount}`);
    console.log(`   Errors: ${errorCount}`);
    console.log('='.repeat(60) + '\n');

    process.exit(0);
}

verifyBrandUrls().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
