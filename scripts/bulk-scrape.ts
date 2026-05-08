import { query, queryMany, queryOne } from '../src/lib/db';
import { scrapeShopifyProducts } from '../src/lib/scrapers/shopify';

// Bulk scrape products from all Shopify brands
async function bulkScrapeProducts() {
    console.log('🚀 Starting bulk product scrape...\n');

    // Get Shopify brands without products
    const brandsWithoutProducts = await queryMany(`
        SELECT b.id, b.name, b.website_url, b.primary_category
        FROM brands b
        WHERE b.shopify_store = true
        AND NOT EXISTS (
            SELECT 1 FROM products p WHERE p.brand_id = b.id
        )
        ORDER BY b.name
    `);

    console.log(`Found ${brandsWithoutProducts.length} Shopify brands without products\n`);

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < brandsWithoutProducts.length; i++) {
        const brand = brandsWithoutProducts[i];
        console.log(`[${i + 1}/${brandsWithoutProducts.length}] Scraping: ${brand.name}`);

        try {
            const products = await scrapeShopifyProducts(brand.website_url, brand.id);

            if (products.length > 0) {
                // Store ALL products
                let stored = 0;
                for (const product of products) {
                    try {
                        // Generate slug from product name
                        const slug = product.product_name
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, '')
                            .substring(0, 100);

                        await query(
                            `INSERT INTO products (
                                brand_id, product_id, product_name, slug, description,
                                price, compare_at_price, primary_image_url, product_page_url, 
                                in_stock, is_stale, created_at, updated_at
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, NOW(), NOW())
                            ON CONFLICT (brand_id, product_id) DO UPDATE SET
                                product_name = EXCLUDED.product_name,
                                price = EXCLUDED.price,
                                compare_at_price = EXCLUDED.compare_at_price,
                                primary_image_url = EXCLUDED.primary_image_url,
                                in_stock = EXCLUDED.in_stock,
                                is_stale = false,
                                updated_at = NOW()`,
                            [
                                brand.id,
                                product.product_id,
                                product.product_name,
                                slug,
                                product.description || '',
                                product.price,
                                product.compare_at_price || null,
                                product.primary_image_url,
                                product.product_page_url,
                                product.in_stock
                            ]
                        );
                        stored++;
                    } catch (err: any) {
                        console.log(`    Error storing: ${err.message.substring(0, 50)}`);
                    }
                }
                console.log(`  ✅ Stored ${stored} products`);
                if (stored > 0) successCount++;
            } else {
                console.log(`  ⚠️ No products found`);
            }
        } catch (error: any) {
            console.log(`  ❌ Error: ${error.message.substring(0, 50)}`);
            errors.push(`${brand.name}: ${error.message}`);
            errorCount++;
        }

        // Rate limiting: wait 1 second between requests
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log('\n📊 Summary:');
    console.log(`  Success: ${successCount}`);
    console.log(`  Errors: ${errorCount}`);

    // Get final product count
    const result = await queryOne('SELECT COUNT(*) as count FROM products');
    console.log(`\n  Total products in DB: ${result?.count}`);

    process.exit(0);
}

bulkScrapeProducts().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
