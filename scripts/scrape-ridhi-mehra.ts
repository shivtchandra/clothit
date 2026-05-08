import { query } from '../src/lib/db';

/**
 * Scrape Ridhi Mehra menswear collection
 */

interface ShopifyProduct {
    id: number;
    title: string;
    handle: string;
    body_html: string;
    variants: Array<{
        id: number;
        price: string;
        compare_at_price: string | null;
        available: boolean;
    }>;
    images: Array<{
        src: string;
    }>;
}

async function scrapeRidhiMehraMenswear() {
    console.log('🛍️  Scraping Ridhi Mehra Menswear Collection\n');

    const brandId = 'fbcb7a9b-f518-45fd-9a38-5f42d56f7b6e'; // Ridhi Mehra
    const websiteUrl = 'https://ridhimehra.com';

    try {
        // Fetch products from Shopify collection
        const response = await fetch('https://ridhimehra.com/collections/menswear-1/products.json');
        const data = await response.json();
        const products: ShopifyProduct[] = data.products || [];

        console.log(`Found ${products.length} menswear products\n`);

        let successCount = 0;

        for (const product of products) {
            try {
                const variant = product.variants[0];
                const price = parseFloat(variant.price);
                const comparePrice = variant.compare_at_price ? parseFloat(variant.compare_at_price) : null;
                const primaryImage = product.images[0]?.src || '';

                // Insert product
                await query(
                    `INSERT INTO products (
                        brand_id, product_id, product_name, slug, description,
                        price, compare_at_price, primary_image_url, product_page_url, in_stock,
                        tags, created_at, updated_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
                    ON CONFLICT (product_id) DO UPDATE SET
                        product_name = EXCLUDED.product_name,
                        price = EXCLUDED.price,
                        compare_at_price = EXCLUDED.compare_at_price,
                        primary_image_url = EXCLUDED.primary_image_url,
                        in_stock = EXCLUDED.in_stock,
                        updated_at = NOW()`,
                    [
                        brandId,
                        String(product.id),
                        product.title,
                        product.handle,
                        product.body_html || '',
                        price,
                        comparePrice,
                        primaryImage,
                        `${websiteUrl}/products/${product.handle}`,
                        variant.available,
                        []
                    ]
                );

                console.log(`✅ ${product.title} - ₹${price.toLocaleString('en-IN')}`);
                successCount++;
            } catch (error: any) {
                console.error(`❌ Error adding ${product.title}: ${error.message}`);
            }
        }

        console.log(`\n${'='.repeat(60)}`);
        console.log(`✅ Successfully added ${successCount}/${products.length} products`);
        console.log(`${'='.repeat(60)}\n`);

    } catch (error: any) {
        console.error('Error scraping Ridhi Mehra:', error.message);
    }

    process.exit(0);
}

scrapeRidhiMehraMenswear().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
