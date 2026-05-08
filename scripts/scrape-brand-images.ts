import { queryMany, query } from '../src/lib/db';
import * as cheerio from 'cheerio';

/**
 * Scrape og:image and other meta images from brand websites
 * to use as brand cover images when products aren't available
 */

interface Brand {
    id: string;
    name: string;
    website_url: string;
    logo_url: string | null;
}

async function scrapeOgImage(websiteUrl: string): Promise<string | null> {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const response = await fetch(websiteUrl, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                'Accept': 'text/html,application/xhtml+xml'
            }
        });

        clearTimeout(timeout);

        if (!response.ok) return null;

        const html = await response.text();
        const $ = cheerio.load(html);

        // Try multiple meta image sources
        const ogImage = $('meta[property="og:image"]').attr('content');
        if (ogImage && ogImage.startsWith('http')) return ogImage;

        const twitterImage = $('meta[name="twitter:image"]').attr('content');
        if (twitterImage && twitterImage.startsWith('http')) return twitterImage;

        const schemaImage = $('script[type="application/ld+json"]').text();
        if (schemaImage) {
            try {
                const schema = JSON.parse(schemaImage);
                if (schema.image) return Array.isArray(schema.image) ? schema.image[0] : schema.image;
            } catch { }
        }

        // Look for hero images
        const heroImg = $('img.hero, img.banner, .hero img, .banner img, header img').first().attr('src');
        if (heroImg) {
            return heroImg.startsWith('http') ? heroImg : `${websiteUrl}${heroImg}`;
        }

        return null;
    } catch (error: any) {
        console.error(`  Error scraping ${websiteUrl}: ${error.message}`);
        return null;
    }
}

async function scrapeBrandImages() {
    console.log('🖼️  Starting Brand Image Scraping\n');

    // Get brands without products
    const brands = await queryMany(
        `SELECT b.id, b.name, b.website_url, b.logo_url
         FROM brands b
         LEFT JOIN products p ON b.id = p.brand_id
         WHERE b.is_active = true AND p.id IS NULL
         ORDER BY b.total_clicks DESC
         LIMIT 50`
    ) as Brand[];

    console.log(`Found ${brands.length} brands without product images\n`);

    let successCount = 0;
    let failCount = 0;

    for (const brand of brands) {
        console.log(`🔍 Scraping ${brand.name}...`);

        const imageUrl = await scrapeOgImage(brand.website_url);

        if (imageUrl) {
            // Store image as a placeholder product or update brand
            await query(
                `INSERT INTO products (
                    brand_id, product_id, product_name, slug, price, 
                    primary_image_url, product_page_url, description, in_stock, tags
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                ON CONFLICT DO NOTHING`,
                [
                    brand.id,
                    `og-${brand.id}`,
                    `${brand.name} Collection`,
                    brand.name.toLowerCase().replace(/\s+/g, '-'),
                    0, // No price for OG image
                    imageUrl,
                    brand.website_url,
                    'Brand featured image',
                    true,
                    []
                ]
            );
            console.log(`  ✅ Found: ${imageUrl.substring(0, 60)}...`);
            successCount++;
        } else if (brand.logo_url) {
            // Use logo as fallback
            await query(
                `INSERT INTO products (
                    brand_id, product_id, product_name, slug, price,
                    primary_image_url, product_page_url, description, in_stock, tags
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                ON CONFLICT DO NOTHING`,
                [
                    brand.id,
                    `logo-${brand.id}`,
                    `${brand.name}`,
                    brand.name.toLowerCase().replace(/\s+/g, '-'),
                    0,
                    brand.logo_url,
                    brand.website_url,
                    'Brand logo',
                    true,
                    []
                ]
            );
            console.log(`  ℹ️  Using logo: ${brand.logo_url.substring(0, 60)}...`);
            successCount++;
        } else {
            console.log(`  ❌ No image found`);
            failCount++;
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Image Scraping Summary:');
    console.log(`   Brands processed: ${brands.length}`);
    console.log(`   Images found: ${successCount}`);
    console.log(`   Failed: ${failCount}`);
    console.log('='.repeat(60));

    process.exit(0);
}

// Run
scrapeBrandImages().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
