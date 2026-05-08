import { query, queryMany, queryOne } from '../src/lib/db';
import { scrapeShopifyProducts } from '../src/lib/scrapers/shopify';
import { Product } from '../src/types/products';

const MAX_PRODUCTS_PER_BRAND = 12; // Only store top 12 products per brand

async function saveTopProducts(products: Product[], brandId: string): Promise<{ added: number; updated: number }> {
    let added = 0;
    let updated = 0;

    // Sort by price (descending) and take top 12
    const topProducts = products
        .sort((a, b) => b.price - a.price)
        .slice(0, MAX_PRODUCTS_PER_BRAND);

    // Delete old products for this brand
    await query('DELETE FROM products WHERE brand_id = $1', [brandId]);

    // Insert top products
    for (const product of topProducts) {
        try {
            await query(
                `INSERT INTO products (
          brand_id, product_id, product_name, slug, price, compare_at_price,
          currency, description, primary_image_url, product_page_url,
          in_stock, available_sizes, available_colors, category, tags,
          source_type, last_fetched_at, is_stale
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), false)`,
                [
                    product.brand_id,
                    product.product_id,
                    product.product_name,
                    product.slug,
                    product.price,
                    product.compare_at_price,
                    product.currency,
                    product.description,
                    product.primary_image_url,
                    product.product_page_url,
                    product.in_stock,
                    product.available_sizes,
                    product.available_colors,
                    product.category,
                    product.tags,
                    product.source_type
                ]
            );
            added++;
        } catch (error: any) {
            console.error(`Error saving product ${product.product_name}:`, error.message);
        }
    }

    return { added, updated: 0 };
}

async function scrapeBrand(brandId: string, brandName: string, websiteUrl: string) {
    console.log(`🔍 ${brandName}...`);

    const job = await queryOne(
        `INSERT INTO scraping_jobs (brand_id, status, job_type, started_at)
     VALUES ($1, 'running', 'top_products', NOW())
     RETURNING id`,
        [brandId]
    );

    try {
        const products = await scrapeShopifyProducts(websiteUrl, brandId);

        if (products.length === 0) {
            console.log(`  ⚠️  No products found`);
            await query(
                `UPDATE scraping_jobs SET
          status = 'completed',
          products_found = 0,
          completed_at = NOW()
         WHERE id = $1`,
                [job.id]
            );
            return;
        }

        const { added } = await saveTopProducts(products, brandId);

        await query(
            `UPDATE scraping_jobs SET
        status = 'completed',
        products_found = $1,
        products_added = $2,
        completed_at = NOW()
       WHERE id = $3`,
            [products.length, added, job.id]
        );

        console.log(`  ✅ Stored ${added} top products (${products.length} total found)`);

    } catch (error: any) {
        console.error(`  ❌ Error: ${error.message}`);

        await query(
            `UPDATE scraping_jobs SET
        status = 'failed',
        error_message = $1,
        completed_at = NOW()
       WHERE id = $2`,
            [error.message, job.id]
        );
    }
}

async function scrapeTopProducts() {
    console.log('🚀 Scraping top products for all brands...\n');
    console.log(`📊 Strategy: Store only top ${MAX_PRODUCTS_PER_BRAND} products per brand\n`);

    const brands = await queryMany(
        'SELECT id, name, website_url FROM brands WHERE is_active = true AND shopify_store = true ORDER BY name'
    );

    console.log(`Found ${brands.length} brands\n`);

    for (const brand of brands) {
        await scrapeBrand(brand.id, brand.name, brand.website_url);
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Summary
    const summary = await queryOne(`
    SELECT 
      COUNT(*) as total_products,
      COUNT(DISTINCT brand_id) as brands_with_products
    FROM products
  `);

    console.log('\n📊 Storage Summary:');
    console.log(`   Total products stored: ${summary.total_products}`);
    console.log(`   Brands with products: ${summary.brands_with_products}`);
    console.log(`   Avg per brand: ${Math.round(summary.total_products / summary.brands_with_products)}`);
    console.log(`   Estimated storage: ~${Math.round(summary.total_products * 2 / 1024)} MB`);
    console.log('\n✅ Top products scraping complete!');

    process.exit(0);
}

scrapeTopProducts().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
