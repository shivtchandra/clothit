import puppeteer, { Browser } from 'puppeteer';
import { queryMany, query } from '../src/lib/db';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Capture brand homepage screenshots and extract hero images
 * using Puppeteer for brands without product images
 */

interface Brand {
    id: string;
    name: string;
    website_url: string;
    primary_category: string;
}

const SCREENSHOT_DIR = path.join(process.cwd(), 'public', 'brand-images');

async function ensureDir() {
    if (!fs.existsSync(SCREENSHOT_DIR)) {
        fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    }
}

async function captureBrandImage(browser: Browser, brand: Brand): Promise<string | null> {
    const page = await browser.newPage();

    try {
        // Set viewport for desktop
        await page.setViewport({ width: 1280, height: 720 });

        // Set user agent to avoid bot detection
        await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36');

        console.log(`  📸 Loading ${brand.website_url}...`);

        // Navigate with timeout
        await page.goto(brand.website_url, {
            waitUntil: 'networkidle2',
            timeout: 15000
        });

        // Wait for images to load
        await new Promise(r => setTimeout(r, 2000));

        // Try to find the best hero/product image
        const imageUrl = await page.evaluate(() => {
            // Priority order for finding good images
            const selectors = [
                '.hero img',
                '.banner img',
                '.carousel img',
                '.slider img',
                'main img:first-of-type',
                'article img:first-of-type',
                '.product img',
                '[class*="hero"] img',
                '[class*="banner"] img',
                'img[src*="hero"]',
                'img[src*="banner"]',
                'img[src*="collection"]'
            ];

            for (const selector of selectors) {
                const img = document.querySelector(selector) as HTMLImageElement;
                if (img && img.src && img.naturalHeight > 200) {
                    return img.src;
                }
            }

            // Fallback: find largest image on page
            const images = Array.from(document.querySelectorAll('img')) as HTMLImageElement[];
            const validImages = images.filter(img =>
                img.naturalWidth > 300 &&
                img.naturalHeight > 200 &&
                !img.src.includes('logo') &&
                !img.src.includes('icon') &&
                !img.src.includes('svg')
            );

            if (validImages.length > 0) {
                // Sort by area, get largest
                validImages.sort((a, b) => (b.naturalWidth * b.naturalHeight) - (a.naturalWidth * a.naturalHeight));
                return validImages[0].src;
            }

            return null;
        });

        await page.close();

        if (imageUrl) {
            console.log(`  ✅ Found image: ${imageUrl.substring(0, 60)}...`);
            return imageUrl;
        } else {
            console.log(`  ❌ No suitable image found`);
            return null;
        }

    } catch (error: any) {
        console.log(`  ❌ Error: ${error.message}`);
        await page.close();
        return null;
    }
}

async function captureBrandImages() {
    console.log('🚀 Starting Puppeteer Brand Image Capture\n');

    await ensureDir();

    // Get brands without images
    const brands = await queryMany(
        `SELECT b.id, b.name, b.website_url, b.primary_category
         FROM brands b
         LEFT JOIN products p ON b.id = p.brand_id
         WHERE b.is_active = true 
         AND p.id IS NULL
         ORDER BY b.total_clicks DESC NULLS LAST
         LIMIT 20`
    ) as Brand[];

    console.log(`Found ${brands.length} brands to capture\n`);

    // Launch browser
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    let successCount = 0;

    for (const brand of brands) {
        console.log(`\n🔍 ${brand.name}`);

        const imageUrl = await captureBrandImage(browser, brand);

        if (imageUrl) {
            // Store in database
            await query(
                `INSERT INTO products (
                    brand_id, product_id, product_name, slug, price,
                    primary_image_url, product_page_url, description, in_stock, tags
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                ON CONFLICT DO NOTHING`,
                [
                    brand.id,
                    `puppeteer-${brand.id}`,
                    `${brand.name} Collection`,
                    brand.name.toLowerCase().replace(/\s+/g, '-'),
                    0,
                    imageUrl,
                    brand.website_url,
                    'Captured from brand website',
                    true,
                    []
                ]
            );
            successCount++;
        }

        // Rate limit
        await new Promise(r => setTimeout(r, 1000));
    }

    await browser.close();

    console.log(`\n${'='.repeat(50)}`);
    console.log(`✅ Captured images for ${successCount}/${brands.length} brands`);
    console.log(`${'='.repeat(50)}\n`);

    process.exit(0);
}

captureBrandImages().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
