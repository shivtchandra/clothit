import { chromium, Browser, Page } from 'playwright';
import { queryOne, queryMany } from '../src/lib/db';

/**
 * Scrape products from non-Shopify brands using Playwright
 * Targets: Bewakoof, Beyoung, The Souled Store
 */

interface ScrapedProduct {
    name: string;
    price: number;
    compareAtPrice?: number;
    imageUrl: string;
    productUrl: string;
    productId: string;
}

// Brand-specific scraping configurations
const BRAND_CONFIGS: Record<string, {
    url: string;
    selectors: {
        productCard: string;
        name: string;
        price: string;
        comparePrice?: string;
        image: string;
        link: string;
    };
    maxPages?: number;
}> = {
    'bewakoof': {
        url: 'https://www.bewakoof.com/men-tshirts',
        selectors: {
            productCard: '.productCardImg',
            name: '.productCardImg',
            price: '.discountedPriceText',
            comparePrice: '.actualPriceText',
            image: 'img',
            link: 'a'
        },
        maxPages: 5
    },
    'beyoung': {
        url: 'https://www.beyoung.in/men/topwear',
        selectors: {
            productCard: '.product-item',
            name: '.product-title',
            price: '.price',
            image: 'img',
            link: 'a'
        },
        maxPages: 5
    },
    'souledstore': {
        url: 'https://www.thesouledstore.com/men/topwear',
        selectors: {
            productCard: '.product-card',
            name: '.product-name',
            price: '.product-price',
            image: 'img',
            link: 'a'
        },
        maxPages: 5
    }
};

async function scrapeBewakoofProducts(page: Page): Promise<ScrapedProduct[]> {
    console.log('  Navigating to Bewakoof...');
    await page.goto('https://www.bewakoof.com/men-tshirts', { waitUntil: 'networkidle' });

    // Wait for products to load
    await page.waitForSelector('.productCardImg', { timeout: 10000 });

    // Scroll to load more products
    for (let i = 0; i < 3; i++) {
        await page.evaluate(() => window.scrollBy(0, window.innerHeight));
        await page.waitForTimeout(1000);
    }

    const products = await page.$$eval('.productCardImg', (cards) => {
        return cards.slice(0, 100).map((card, index) => {
            const link = card.closest('a');
            const img = card.querySelector('img');
            const priceDiv = card.closest('.productCard')?.querySelector('.discountedPriceText');
            const comparePriceDiv = card.closest('.productCard')?.querySelector('.actualPriceText');

            return {
                name: img?.getAttribute('alt') || `Product ${index}`,
                price: parseFloat(priceDiv?.textContent?.replace(/[^0-9.]/g, '') || '0'),
                compareAtPrice: comparePriceDiv ? parseFloat(comparePriceDiv.textContent?.replace(/[^0-9.]/g, '') || '0') : undefined,
                imageUrl: img?.src || '',
                productUrl: link?.href || '',
                productId: link?.href?.split('/').pop() || `bewakoof-${index}`
            };
        });
    });

    return products.filter(p => p.price > 0);
}

async function scrapeBeyoungProducts(page: Page): Promise<ScrapedProduct[]> {
    console.log('  Navigating to Beyoung...');
    await page.goto('https://www.beyoung.in/men/topwear', { waitUntil: 'networkidle' });

    // Wait for products
    await page.waitForSelector('.product-item, .product-card', { timeout: 10000 });

    // Scroll to load more
    for (let i = 0; i < 3; i++) {
        await page.evaluate(() => window.scrollBy(0, window.innerHeight));
        await page.waitForTimeout(1000);
    }

    const products = await page.$$eval('.product-item, .product-card', (cards) => {
        return cards.slice(0, 100).map((card, index) => {
            const link = card.querySelector('a');
            const img = card.querySelector('img');
            const name = card.querySelector('.product-title, .product-name, h3, h4')?.textContent?.trim();
            const priceText = card.querySelector('.price, .product-price, .discounted-price')?.textContent;

            return {
                name: name || img?.getAttribute('alt') || `Product ${index}`,
                price: parseFloat(priceText?.replace(/[^0-9.]/g, '') || '0'),
                imageUrl: img?.src || img?.getAttribute('data-src') || '',
                productUrl: link?.href || '',
                productId: link?.href?.split('/').pop() || `beyoung-${index}`
            };
        });
    });

    return products.filter(p => p.price > 0);
}

async function scrapeSouledStoreProducts(page: Page): Promise<ScrapedProduct[]> {
    console.log('  Navigating to The Souled Store...');
    await page.goto('https://www.thesouledstore.com/men/topwear', { waitUntil: 'networkidle' });

    // Wait for products
    await page.waitForSelector('.product-card, .product-item', { timeout: 10000 });

    // Scroll to load more
    for (let i = 0; i < 3; i++) {
        await page.evaluate(() => window.scrollBy(0, window.innerHeight));
        await page.waitForTimeout(1000);
    }

    const products = await page.$$eval('.product-card, .product-item', (cards) => {
        return cards.slice(0, 100).map((card, index) => {
            const link = card.querySelector('a');
            const img = card.querySelector('img');
            const name = card.querySelector('.product-name, .product-title, h3, h4')?.textContent?.trim();
            const priceText = card.querySelector('.product-price, .price, .discounted-price')?.textContent;

            return {
                name: name || img?.getAttribute('alt') || `Product ${index}`,
                price: parseFloat(priceText?.replace(/[^0-9.]/g, '') || '0'),
                imageUrl: img?.src || img?.getAttribute('data-src') || '',
                productUrl: link?.href || '',
                productId: link?.href?.split('/').pop() || `souledstore-${index}`
            };
        });
    });

    return products.filter(p => p.price > 0);
}

function generateSlug(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function detectSubcategory(productName: string): string {
    const name = productName.toLowerCase();

    if (name.includes('cargo')) return 'cargos';
    if (name.includes('oversized') || name.includes('oversize')) return 'oversized';
    if (name.includes('t-shirt') || name.includes('tshirt') || name.includes('tee ') || name.includes(' tee')) return 't-shirts';
    if (name.includes('hoodie') || name.includes('sweatshirt')) return 'hoodies';
    if (name.includes('jogger') || name.includes('track pant')) return 'joggers';
    if (name.includes('jacket') || name.includes('bomber')) return 'jackets';
    if (name.includes('shirt') && !name.includes('t-shirt')) return 'shirts';
    if (name.includes('jeans') || name.includes('denim')) return 'jeans';
    if (name.includes('shorts')) return 'shorts';
    if (name.includes('polo')) return 'polos';

    return 'other';
}

async function storeProducts(brandName: string, products: ScrapedProduct[]) {
    const brand = await queryOne('SELECT id FROM brands WHERE LOWER(name) = LOWER($1)', [brandName]);

    if (!brand) {
        console.log(`  ⚠️ Brand "${brandName}" not found in database`);
        return;
    }

    let stored = 0;
    for (const product of products) {
        try {
            const slug = generateSlug(product.name);
            const subcategory = detectSubcategory(product.name);

            await queryOne(`
        INSERT INTO products (
          brand_id, product_id, product_name, slug, subcategory,
          price, compare_at_price, primary_image_url, product_page_url, 
          in_stock, is_stale, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, NOW(), NOW())
        ON CONFLICT (brand_id, product_id) DO UPDATE SET
          product_name = EXCLUDED.product_name,
          price = EXCLUDED.price,
          compare_at_price = EXCLUDED.compare_at_price,
          primary_image_url = EXCLUDED.primary_image_url,
          subcategory = EXCLUDED.subcategory,
          in_stock = EXCLUDED.in_stock,
          is_stale = false,
          updated_at = NOW()
      `, [
                brand.id,
                product.productId,
                product.name,
                slug,
                subcategory,
                product.price,
                product.compareAtPrice || null,
                product.imageUrl,
                product.productUrl,
                true
            ]);

            stored++;
        } catch (error: any) {
            console.error(`    Error storing product: ${error.message}`);
        }
    }

    console.log(`  ✅ Stored ${stored} products`);
}

async function main() {
    console.log('🎭 Starting Playwright scraper for major streetwear brands\n');

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
    });
    const page = await context.newPage();

    try {
        // Bewakoof
        console.log('[1/3] Scraping Bewakoof...');
        try {
            const bewakoofProducts = await scrapeBewakoofProducts(page);
            console.log(`  Found ${bewakoofProducts.length} products`);
            await storeProducts('Bewakoof', bewakoofProducts);
        } catch (error: any) {
            console.error(`  ❌ Error: ${error.message}`);
        }

        await page.waitForTimeout(2000);

        // Beyoung
        console.log('\n[2/3] Scraping Beyoung...');
        try {
            const beyoungProducts = await scrapeBeyoungProducts(page);
            console.log(`  Found ${beyoungProducts.length} products`);
            await storeProducts('Beyoung', beyoungProducts);
        } catch (error: any) {
            console.error(`  ❌ Error: ${error.message}`);
        }

        await page.waitForTimeout(2000);

        // The Souled Store
        console.log('\n[3/3] Scraping The Souled Store...');
        try {
            const souledProducts = await scrapeSouledStoreProducts(page);
            console.log(`  Found ${souledProducts.length} products`);
            await storeProducts('The Souled Store', souledProducts);
        } catch (error: any) {
            console.error(`  ❌ Error: ${error.message}`);
        }

    } finally {
        await browser.close();
    }

    // Show final stats
    const streetwearStats = await queryMany(`
    SELECT b.name, COUNT(p.id) as products
    FROM brands b
    LEFT JOIN products p ON b.id = p.brand_id
    WHERE b.primary_category = 'streetwear'
    AND b.name IN ('Bewakoof', 'Beyoung', 'The Souled Store')
    GROUP BY b.name
    ORDER BY products DESC
  `);

    console.log('\n📊 Final Product Counts:');
    streetwearStats.forEach((row: any) => {
        console.log(`  ${row.name}: ${row.products} products`);
    });

    process.exit(0);
}

main();
