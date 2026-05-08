import { query, queryMany, queryOne } from '../src/lib/db';
import { inferProductTags, validateTags } from '../src/lib/tag-inference';

interface ShopifyProduct {
    id: number;
    title: string;
    body_html: string;
    vendor: string;
    product_type: string;
    handle: string;
    images: Array<{ src: string; position: number }>;
    variants: Array<{
        id: number;
        price: string;
        compare_at_price: string | null;
        available: boolean;
    }>;
}

async function fetchShopifyProducts(
    websiteUrl: string,
    limit: number = 20
): Promise<ShopifyProduct[]> {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(`${websiteUrl}/products.json?limit=${limit}`, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; BrandDiscoveryBot/1.0)'
            }
        });

        clearTimeout(timeout);

        if (!response.ok) {
            return [];
        }

        const data = await response.json();
        return data.products || [];

    } catch (error: any) {
        console.error(`Error fetching Shopify products: ${error.message}`);
        return [];
    }
}

async function storeProducts(
    brandId: string,
    brandName: string,
    websiteUrl: string,
    products: ShopifyProduct[]
) {
    if (products.length === 0) return 0;

    // Delete old products
    await query('DELETE FROM products WHERE brand_id = $1', [brandId]);

    let storedCount = 0;

    for (const product of products) {
        try {
            const variant = product.variants[0];
            const price = parseFloat(variant.price);
            const comparePrice = variant.compare_at_price
                ? parseFloat(variant.compare_at_price)
                : null;

            // Infer tags
            const inferredTags = validateTags(
                inferProductTags(product.title, product.body_html || '')
            );

            // Insert product
            const primaryImage = product.images[0]?.src || '';
            const slug = product.handle;

            const result = await query(
                `INSERT INTO products (
          brand_id, product_id, product_name, slug, description,
          price, compare_at_price, primary_image_url, product_page_url, in_stock,
          tags, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
        RETURNING id`,
                [
                    brandId,
                    String(product.id),
                    product.title,
                    slug,
                    product.body_html || '',
                    price,
                    comparePrice,
                    primaryImage,
                    `${websiteUrl}/products/${product.handle}`,
                    variant.available,
                    []  // Empty tags array for now
                ]
            );

            storedCount++;

        } catch (error: any) {
            console.error(`Error storing product ${product.title}: ${error.message}`);
        }
    }

    return storedCount;
}

async function prewarmBrand(
    brandId: string,
    brandName: string,
    websiteUrl: string,
    isShopify: boolean
) {
    console.log(`🔥 Pre-warming ${brandName}...`);

    try {
        if (isShopify) {
            // Fetch from Shopify
            const products = await fetchShopifyProducts(websiteUrl, 20);
            const count = await storeProducts(brandId, brandName, websiteUrl, products);
            console.log(`  ✅ Stored ${count} products`);
            return count;
        } else {
            // Non-Shopify brands already scraped via scrape-non-shopify.ts
            const existingCount = await queryOne(
                'SELECT COUNT(*) as count FROM products WHERE brand_id = $1',
                [brandId]
            );
            console.log(`  ℹ️  ${existingCount.count} products already stored`);
            return parseInt(existingCount.count);
        }
    } catch (error: any) {
        console.error(`  ❌ Error: ${error.message}`);
        return 0;
    }
}

async function prewarmAllBrands() {
    console.log('🚀 Starting Product Pre-Warming\n');

    const brands = await queryMany(
        `SELECT id, name, website_url, shopify_store 
     FROM brands 
     WHERE is_active = true
     ORDER BY total_clicks DESC`
    );

    console.log(`Found ${brands.length} active brands\n`);

    let totalProducts = 0;
    let successfulBrands = 0;
    let failedBrands = 0;

    for (const brand of brands) {
        const productCount = await prewarmBrand(
            brand.id,
            brand.name,
            brand.website_url,
            brand.shopify_store
        );

        if (productCount > 0) {
            totalProducts += productCount;
            successfulBrands++;
        } else {
            failedBrands++;
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Pre-Warming Summary:');
    console.log(`   Total brands: ${brands.length}`);
    console.log(`   Successful: ${successfulBrands}`);
    console.log(`   Failed: ${failedBrands}`);
    console.log(`   Total products: ${totalProducts}`);
    console.log(`   Average per brand: ${Math.round(totalProducts / successfulBrands)}`);
    console.log('='.repeat(60));

    console.log('\n✅ Pre-warming complete!');

    process.exit(0);
}

// Run if executed directly
if (require.main === module) {
    prewarmAllBrands().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

export { prewarmBrand, prewarmAllBrands };
