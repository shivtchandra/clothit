import { query, queryMany, queryOne } from '../src/lib/db';
import { scrapeShopifyProducts } from '../src/lib/scrapers/shopify';
import { Product } from '../src/types/products';

async function saveProducts(products: Product[], brandId: string): Promise<{ added: number; updated: number }> {
    let added = 0;
    let updated = 0;

    for (const product of products) {
        try {
            const existing = await queryOne(
                'SELECT id FROM products WHERE brand_id = $1 AND product_id = $2',
                [brandId, product.product_id]
            );

            if (existing) {
                await query(
                    `UPDATE products SET
            product_name = $1,
            price = $2,
            compare_at_price = $3,
            description = $4,
            primary_image_url = $5,
            in_stock = $6,
            available_sizes = $7,
            available_colors = $8,
            category = $9,
            tags = $10,
            last_fetched_at = NOW(),
            updated_at = NOW(),
            is_stale = false
          WHERE brand_id = $11 AND product_id = $12`,
                    [
                        product.product_name,
                        product.price,
                        product.compare_at_price,
                        product.description,
                        product.primary_image_url,
                        product.in_stock,
                        product.available_sizes,
                        product.available_colors,
                        product.category,
                        product.tags,
                        brandId,
                        product.product_id
                    ]
                );
                updated++;
            } else {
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
            }
        } catch (error: any) {
            console.error(`Error saving product ${product.product_name}:`, error.message);
        }
    }

    return { added, updated };
}

async function scrapeBrand(brandId: string, brandName: string, websiteUrl: string) {
    const job = await queryOne(
        `INSERT INTO scraping_jobs (brand_id, status, job_type, started_at)
     VALUES ($1, 'running', 'incremental', NOW())
     RETURNING id`,
        [brandId]
    );

    try {
        const products = await scrapeShopifyProducts(websiteUrl, brandId);

        if (products.length === 0) {
            await query(
                `UPDATE scraping_jobs SET
          status = 'completed',
          products_found = 0,
          completed_at = NOW()
         WHERE id = $1`,
                [job.id]
            );
            return { name: brandName, found: 0, added: 0, updated: 0 };
        }

        const { added, updated } = await saveProducts(products, brandId);

        await query(
            `UPDATE scraping_jobs SET
        status = 'completed',
        products_found = $1,
        products_added = $2,
        products_updated = $3,
        completed_at = NOW()
       WHERE id = $4`,
            [products.length, added, updated, job.id]
        );

        return { name: brandName, found: products.length, added, updated };

    } catch (error: any) {
        await query(
            `UPDATE scraping_jobs SET
        status = 'failed',
        error_message = $1,
        completed_at = NOW()
       WHERE id = $2`,
            [error.message, job.id]
        );

        return { name: brandName, found: 0, added: 0, updated: 0, error: error.message };
    }
}

async function refreshProducts(priority: 'high' | 'normal' | 'low' = 'normal') {
    console.log(`\n🔄 Starting ${priority}-priority product refresh...\n`);

    let whereClause = 'WHERE b.is_active = true AND b.shopify_store = true';
    let hoursThreshold = 24; // Default: daily

    // Priority-based refresh intervals
    if (priority === 'high') {
        // High priority: Meta Ads active, refresh every 12 hours
        whereClause += ' AND b.meta_ads_active = true';
        hoursThreshold = 12;
    } else if (priority === 'low') {
        // Low priority: No Meta Ads, refresh weekly
        whereClause += ' AND b.meta_ads_active = false';
        hoursThreshold = 168; // 7 days
    }

    // Get brands that need refresh
    const brands = await queryMany(`
    SELECT b.id, b.name, b.website_url,
           MAX(p.last_fetched_at) as last_fetched
    FROM brands b
    LEFT JOIN products p ON b.id = p.brand_id
    ${whereClause}
    GROUP BY b.id, b.name, b.website_url
    HAVING MAX(p.last_fetched_at) IS NULL 
        OR MAX(p.last_fetched_at) < NOW() - INTERVAL '${hoursThreshold} hours'
    ORDER BY b.name
  `);

    console.log(`Found ${brands.length} brands needing refresh (${priority} priority)\n`);

    const results = [];

    for (const brand of brands) {
        console.log(`🔍 ${brand.name}...`);
        const result = await scrapeBrand(brand.id, brand.name, brand.website_url);
        results.push(result);

        if (result.error) {
            console.log(`  ❌ Error: ${result.error}`);
        } else if (result.found === 0) {
            console.log(`  ⚠️  No products found`);
        } else {
            console.log(`  ✅ ${result.added} added, ${result.updated} updated (${result.found} total)`);
        }

        // Rate limiting: 2 seconds between brands
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Summary
    const totalFound = results.reduce((sum, r) => sum + r.found, 0);
    const totalAdded = results.reduce((sum, r) => sum + r.added, 0);
    const totalUpdated = results.reduce((sum, r) => sum + r.updated, 0);
    const failed = results.filter(r => r.error).length;

    console.log('\n📊 Refresh Summary:');
    console.log(`   Brands processed: ${brands.length}`);
    console.log(`   Products found: ${totalFound}`);
    console.log(`   Added: ${totalAdded}`);
    console.log(`   Updated: ${totalUpdated}`);
    console.log(`   Failed: ${failed}`);
    console.log(`\n✅ Refresh complete!`);

    process.exit(0);
}

// Get priority from command line argument
const priority = (process.argv[2] as 'high' | 'normal' | 'low') || 'normal';
refreshProducts(priority).catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
