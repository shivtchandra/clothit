/**
 * Script to test and fetch products for the updated Shopify brands
 */

import { Pool } from 'pg';

const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'fashion_discovery',
    user: process.env.USER,
    password: '',
});

// Brands we updated as Shopify stores
const shopifyBrands = [
    'Snitch',
    'Raw Mango',
    'Good Earth',
    'Biba Online',
    'Campus Sutra',
    'Blackberrys Online'
];

interface ShopifyProduct {
    id: number;
    title: string;
    handle: string;
    body_html: string;
    product_type: string;
    tags: string[];
    variants: Array<{
        price: string;
        compare_at_price: string | null;
        available: boolean;
    }>;
    images: Array<{ src: string }>;
}

async function testBrand(brandName: string) {
    const client = await pool.connect();

    try {
        // Get brand info
        const brandResult = await client.query(
            'SELECT id, name, website_url, shopify_store FROM brands WHERE name = $1',
            [brandName]
        );

        if (brandResult.rows.length === 0) {
            console.log(`❌ Brand not found: ${brandName}`);
            return { brand: brandName, status: 'not_found', products: 0 };
        }

        const brand = brandResult.rows[0];

        if (!brand.shopify_store) {
            console.log(`⚠️  ${brand.name}: Not a Shopify store`);
            return { brand: brandName, status: 'non_shopify', products: 0 };
        }

        // Extract domain from website URL
        const domain = new URL(brand.website_url).hostname.replace('www.', '');
        console.log(`\n🔄 Testing ${brand.name} (${domain})...`);

        // Try to fetch products
        const response = await fetch(`https://${domain}/products.json?limit=20`, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)',
            },
        });

        if (!response.ok) {
            console.log(`❌ ${brand.name}: HTTP ${response.status}`);
            return { brand: brandName, status: 'fetch_failed', products: 0, error: `HTTP ${response.status}` };
        }

        const data = await response.json();
        const products: ShopifyProduct[] = data.products || [];

        if (products.length === 0) {
            console.log(`⚠️  ${brand.name}: No products returned`);
            return { brand: brandName, status: 'empty', products: 0 };
        }

        console.log(`✅ ${brand.name}: Found ${products.length} products`);

        // Show first 3 products with prices
        console.log('   Sample products:');
        for (const p of products.slice(0, 3)) {
            const price = parseFloat(p.variants[0]?.price || '0');
            console.log(`   - ${p.title} (₹${price})`);
        }

        // Delete old products and insert new ones
        await client.query('DELETE FROM products WHERE brand_id = $1', [brand.id]);

        let inserted = 0;
        for (const p of products.slice(0, 20)) {
            try {
                const price = parseFloat(p.variants[0]?.price || '0');
                const comparePrice = p.variants[0]?.compare_at_price
                    ? parseFloat(p.variants[0].compare_at_price)
                    : null;

                await client.query(
                    `INSERT INTO products (
                        brand_id, shopify_product_id, title, description,
                        price, compare_at_price, product_url, 
                        primary_image_url, in_stock, subcategory,
                        created_at, updated_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
                    [
                        brand.id,
                        p.id.toString(),
                        p.title,
                        p.body_html?.replace(/<[^>]*>/g, '').substring(0, 500) || '',
                        price,
                        comparePrice,
                        `https://${domain}/products/${p.handle}`,
                        p.images[0]?.src || '',
                        p.variants.some(v => v.available),
                        p.product_type || 'other'
                    ]
                );
                inserted++;
            } catch (e: any) {
                console.log(`   ⚠️  Failed to insert: ${p.title} - ${e.message}`);
            }
        }

        console.log(`   💾 Stored ${inserted} products in database`);

        return { brand: brandName, status: 'success', products: inserted };

    } finally {
        client.release();
    }
}

async function main() {
    console.log('🚀 Testing Shopify brand product fetching...\n');

    const results = [];

    for (const brandName of shopifyBrands) {
        const result = await testBrand(brandName);
        results.push(result);
    }

    console.log('\n=== RESULTS SUMMARY ===\n');

    const working = results.filter(r => r.status === 'success');
    const failed = results.filter(r => r.status !== 'success');

    console.log(`✅ Working: ${working.length}/${results.length}`);
    for (const r of working) {
        console.log(`   - ${r.brand}: ${r.products} products`);
    }

    if (failed.length > 0) {
        console.log(`\n❌ Failed: ${failed.length}/${results.length}`);
        for (const r of failed) {
            console.log(`   - ${r.brand}: ${r.status}`);
        }
    }

    await pool.end();
}

main().catch(console.error);
