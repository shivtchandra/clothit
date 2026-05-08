/**
 * Script to update brand website URLs and enable Shopify scraping
 */

import { Pool } from 'pg';

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'fashion_discovery',
    user: process.env.DB_USER || process.env.USER,
    password: process.env.DB_PASSWORD || '',
});

// Brand data provided by user
// isShopify: true means the website uses Shopify and can be scraped
const brandUpdates = [
    // Fashion & Lifestyle Brands
    { name: 'Campus', website: 'https://campusactivewear.com', isShopify: true },
    { name: 'Turtle', website: 'https://turtle.in', isShopify: true },
    { name: 'Ethnix', website: 'https://raymond.in/ethnix', isShopify: false },
    { name: 'Blackberrys', website: 'https://blackberrys.com', isShopify: true },
    { name: 'John Players', website: 'https://ajio.com/c/john-players', isShopify: false },
    { name: 'Snitch', website: 'https://www.snitch.co.in', isShopify: true },
    { name: 'Levi\'s Online', website: 'https://levi.in', isShopify: false },
    { name: 'Wrangler Online', website: 'https://wrangler.in', isShopify: false },
    { name: 'Pepe Jeans Online', website: 'https://pepejeans.in', isShopify: false },
    { name: 'Jack & Jones Online', website: 'https://jackjones.in', isShopify: false },
    { name: 'H&M Online', website: 'https://www2.hm.com/en_in/', isShopify: false },
    { name: 'Zara Online', website: 'https://www.zara.com/in/', isShopify: false },
    { name: 'Max Fashion Online', website: 'https://www.maxfashion.in', isShopify: false },
    { name: 'Pantaloons Online', website: 'https://pantaloons.com', isShopify: false },
    { name: 'Lifestyle Online', website: 'https://lifestylestores.com', isShopify: false },
    { name: 'Shoppers Stop Online', website: 'https://shoppersstop.com', isShopify: false },
    { name: 'Reliance Trends Online', website: 'https://trends.ajio.com', isShopify: false },
    { name: 'Westside Online', website: 'https://westside.com', isShopify: false },
    { name: 'Biba Online', website: 'https://biba.in', isShopify: true },
    { name: 'Ethnicity', website: 'https://ethnicity.in', isShopify: true },
    { name: 'Fabindia Online', website: 'https://www.fabindia.com', isShopify: false },
    { name: 'Forest Essentials Online', website: 'https://forestessentialsindia.com', isShopify: true },
    { name: 'GoColors', website: 'https://gocolors.com', isShopify: true },
    // Home & Decor
    { name: 'Urban Ladder Online', website: 'https://urbanladder.com', isShopify: false },
    { name: 'Pepperfry Online', website: 'https://pepperfry.com', isShopify: false },
    // Designer & Luxury
    { name: 'Raw Mango', website: 'https://rawmango.com', isShopify: true },
    { name: 'Raghavendra Rathore', website: 'https://rathore.com', isShopify: true },
    { name: 'Rohit Bal Online', website: 'https://rohitbal.com', isShopify: true },
    { name: 'Shantanu & Nikhil Online', website: 'https://shantanunikhil.com', isShopify: true },
    { name: 'Good Earth', website: 'https://goodearth.in', isShopify: true },
    { name: 'Anavila', website: 'https://anavila.com', isShopify: true },
    { name: 'Bodice', website: 'https://bodicestudio.com', isShopify: true },
];

async function updateBrands() {
    const client = await pool.connect();

    try {
        console.log('🚀 Starting brand URL updates...\n');

        let updated = 0;
        let notFound = 0;
        let shopifyEnabled = 0;
        let nonShopify = 0;

        for (const brand of brandUpdates) {
            // Try to find the brand by name (case-insensitive)
            const result = await client.query(
                `UPDATE brands 
                 SET website_url = $1, 
                     shopify_store = $2,
                     updated_at = NOW()
                 WHERE LOWER(name) LIKE LOWER($3)
                 RETURNING id, name`,
                [brand.website, brand.isShopify, `%${brand.name}%`]
            );

            if (result.rowCount && result.rowCount > 0) {
                updated++;
                if (brand.isShopify) {
                    shopifyEnabled++;
                    console.log(`✅ Updated: ${result.rows[0].name} → ${brand.website} (Shopify: YES)`);
                } else {
                    nonShopify++;
                    console.log(`⚠️  Updated: ${result.rows[0].name} → ${brand.website} (Non-Shopify)`);
                }
            } else {
                notFound++;
                console.log(`❌ Not found: ${brand.name}`);
            }
        }

        console.log('\n=== UPDATE SUMMARY ===');
        console.log(`Total brands to update: ${brandUpdates.length}`);
        console.log(`Successfully updated: ${updated}`);
        console.log(`  - Shopify stores: ${shopifyEnabled} (can scrape products)`);
        console.log(`  - Non-Shopify: ${nonShopify} (need custom scraper)`);
        console.log(`Not found in database: ${notFound}`);

    } finally {
        client.release();
        await pool.end();
    }
}

updateBrands().catch(console.error);
