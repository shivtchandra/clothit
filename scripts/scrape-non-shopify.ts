import { query, queryMany, queryOne } from '../src/lib/db';
import { findSitemap } from '../src/lib/scrapers/sitemap';
import { parseSchemaOrg, parseMetaTags } from '../src/lib/scrapers/schema-org';

interface ScrapedProduct {
    brand_id: string;
    title: string;
    description: string;
    price: number;
    product_url: string;
    available: boolean;
    images: string[];
}

async function scrapeNonShopifyBrand(
    brandId: string,
    brandName: string,
    websiteUrl: string
): Promise<number> {
    console.log(`\n🔍 Scraping ${brandName} (${websiteUrl})...`);

    // Step 1: Find sitemap and extract product URLs
    const productUrls = await findSitemap(websiteUrl);

    if (productUrls.length === 0) {
        console.log(`  ⚠️  No products found in sitemap`);
        return 0;
    }

    console.log(`  Found ${productUrls.length} product URLs`);

    // Step 2: Parse each product page
    const products: ScrapedProduct[] = [];
    let successCount = 0;
    let failCount = 0;

    for (const url of productUrls.slice(0, 20)) {
        try {
            // Try Schema.org first
            let product = await parseSchemaOrg(url);

            // Fallback to meta tags if Schema.org fails
            if (!product || !product.name) {
                const metaProduct = await parseMetaTags(url);
                if (metaProduct && metaProduct.name) {
                    product = {
                        name: metaProduct.name,
                        price: metaProduct.price || 0,
                        currency: 'INR',
                        description: metaProduct.description || '',
                        image: metaProduct.image || [],
                        url: url,
                        availability: 'InStock'
                    };
                }
            }

            if (product && product.name) {
                products.push({
                    brand_id: brandId,
                    title: product.name,
                    description: product.description,
                    price: product.price,
                    product_url: product.url,
                    available: product.availability === 'InStock',
                    images: product.image
                });

                successCount++;
                console.log(`  ✅ ${product.name} (₹${product.price})`);
            } else {
                failCount++;
                console.log(`  ❌ Failed to parse ${url}`);
            }

        } catch (error: any) {
            failCount++;
            console.log(`  ❌ Error parsing ${url}: ${error.message}`);
        }

        // Rate limiting: 2 seconds between requests
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log(`\n  📊 Success: ${successCount}, Failed: ${failCount}`);

    if (products.length === 0) {
        console.log(`  ⚠️  No products scraped for ${brandName}`);
        return 0;
    }

    // Step 3: Delete old products
    await query('DELETE FROM products WHERE brand_id = $1', [brandId]);
    console.log(`  🗑️  Deleted old products`);

    // Step 4: Insert new products
    for (const product of products) {
        try {
            const result = await query(
                `INSERT INTO products (
          brand_id, title, description, price, product_url, available,
          created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        RETURNING id`,
                [
                    product.brand_id,
                    product.title,
                    product.description,
                    product.price,
                    product.product_url,
                    product.available
                ]
            );

            const productId = result.rows[0].id;

            // Insert images
            for (let i = 0; i < product.images.length; i++) {
                await query(
                    `INSERT INTO product_images (product_id, image_url, position)
           VALUES ($1, $2, $3)`,
                    [productId, product.images[i], i]
                );
            }

        } catch (error: any) {
            console.error(`  ❌ Error storing product: ${error.message}`);
        }
    }

    console.log(`  ✅ Stored ${products.length} products for ${brandName}`);

    return products.length;
}

async function scrapeAllNonShopifyBrands() {
    console.log('🚀 Starting Non-Shopify Brand Scraping\n');

    const brands = await queryMany(
        `SELECT id, name, website_url 
     FROM brands 
     WHERE shopify_store = false 
     AND is_active = true
     ORDER BY name`
    );

    console.log(`Found ${brands.length} non-Shopify brands\n`);

    let totalProducts = 0;
    let successfulBrands = 0;
    let failedBrands = 0;

    for (const brand of brands) {
        try {
            const productCount = await scrapeNonShopifyBrand(
                brand.id,
                brand.name,
                brand.website_url
            );

            if (productCount > 0) {
                totalProducts += productCount;
                successfulBrands++;
            } else {
                failedBrands++;
            }

            // Rate limiting between brands
            await new Promise(resolve => setTimeout(resolve, 3000));

        } catch (error: any) {
            console.error(`\n❌ Fatal error scraping ${brand.name}:`, error.message);
            failedBrands++;
        }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Scraping Summary:');
    console.log(`   Total brands: ${brands.length}`);
    console.log(`   Successful: ${successfulBrands}`);
    console.log(`   Failed: ${failedBrands}`);
    console.log(`   Total products: ${totalProducts}`);
    console.log(`   Average per brand: ${Math.round(totalProducts / successfulBrands)}`);
    console.log('='.repeat(60));

    console.log('\n✅ Non-Shopify scraping complete!');

    process.exit(0);
}

// Run if executed directly
if (require.main === module) {
    scrapeAllNonShopifyBrands().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

export { scrapeNonShopifyBrand, scrapeAllNonShopifyBrands };
