import { queryMany, query } from '../src/lib/db';

/**
 * Use DuckDuckGo image search to find brand images
 */

interface Brand {
    id: string;
    name: string;
    primary_category: string;
    website_url: string;
}

async function searchBrandImage(brandName: string, category: string): Promise<string | null> {
    try {
        // DuckDuckGo image search via their instant answer API
        const searchQuery = encodeURIComponent(`${brandName} ${category} clothing india`);

        // Try DuckDuckGo's vqd token endpoint first
        const vqdResponse = await fetch(`https://duckduckgo.com/?q=${searchQuery}&t=h_&iax=images&ia=images`, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
            }
        });

        const html = await vqdResponse.text();

        // Extract image URLs from the HTML (DuckDuckGo embeds some in the page)
        const imageRegex = /https:\/\/[^"'\s]+\.(?:jpg|jpeg|png|webp)/gi;
        const matches = html.match(imageRegex);

        if (matches && matches.length > 0) {
            // Filter for likely product images (not icons/logos)
            const productImages = matches.filter(url =>
                !url.includes('icon') &&
                !url.includes('logo') &&
                !url.includes('favicon') &&
                url.includes('http')
            );

            if (productImages.length > 0) {
                return productImages[0];
            }
        }

        return null;
    } catch (error: any) {
        console.error(`  Search error: ${error.message}`);
        return null;
    }
}

// Alternative: Use Unsplash search API (no key needed for basic)
async function searchUnsplash(query: string): Promise<string | null> {
    try {
        const searchUrl = `https://unsplash.com/napi/search/photos?query=${encodeURIComponent(query)}&per_page=1`;
        const response = await fetch(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'
            }
        });

        if (!response.ok) return null;

        const data = await response.json();
        if (data.results && data.results.length > 0) {
            return data.results[0].urls?.regular || data.results[0].urls?.small;
        }
        return null;
    } catch {
        return null;
    }
}

async function findBrandImages() {
    console.log('🔍 Starting Brand Image Search\n');

    // Get brands without product images
    const brands = await queryMany(
        `SELECT b.id, b.name, b.primary_category, b.website_url, b.total_clicks
         FROM brands b
         LEFT JOIN products p ON b.id = p.brand_id
         WHERE b.is_active = true 
         AND p.id IS NULL
         ORDER BY b.total_clicks DESC NULLS LAST
         LIMIT 30`
    ) as Brand[];

    console.log(`Found ${brands.length} brands needing images\n`);

    let successCount = 0;

    for (const brand of brands) {
        console.log(`🔍 Searching for ${brand.name}...`);

        // Try Unsplash first (more reliable)
        let imageUrl = await searchUnsplash(`${brand.name} ${brand.primary_category} fashion`);

        // Fallback to DuckDuckGo search
        if (!imageUrl) {
            imageUrl = await searchBrandImage(brand.name, brand.primary_category || 'fashion');
        }

        if (imageUrl) {
            await query(
                `INSERT INTO products (
                    brand_id, product_id, product_name, slug, price,
                    primary_image_url, product_page_url, description, in_stock, tags
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                ON CONFLICT DO NOTHING`,
                [
                    brand.id,
                    `search-${brand.id}`,
                    `${brand.name} Collection`,
                    brand.name.toLowerCase().replace(/\s+/g, '-'),
                    0,
                    imageUrl,
                    brand.website_url,
                    'Brand image from search',
                    true,
                    []
                ]
            );
            console.log(`  ✅ Found image!`);
            successCount++;
        } else {
            console.log(`  ❌ No image found`);
        }

        // Rate limit
        await new Promise(r => setTimeout(r, 500));
    }

    console.log(`\n✅ Done! Found images for ${successCount}/${brands.length} brands`);
    process.exit(0);
}

findBrandImages().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
