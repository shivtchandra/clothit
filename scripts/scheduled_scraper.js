#!/usr/bin/env node
/**
 * Scheduled Brand Scraper
 * Scrapes all brands (Shopify + Savana) and updates database
 * Run every 6 hours via cron
 */

const https = require('https');
const http = require('http');
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'fashion_discovery',
    user: process.env.DB_USER || process.env.USER,
    password: process.env.DB_PASSWORD || '',
});

const DELAY_BETWEEN_BRANDS = 2000; // 2 seconds to respect rate limits
const PRODUCTS_PER_BRAND = 50;

// Fetch from Shopify
async function fetchShopifyProducts(domain, brandId) {
    return new Promise((resolve) => {
        const url = `https://${domain}/products.json?limit=${PRODUCTS_PER_BRAND}`;

        https.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*',
                'Accept-Language': 'en-US,en;q=0.9',
                'Accept-Encoding': 'gzip, deflate, br',
                'Referer': `https://${domain}/`,
                'Origin': `https://${domain}`,
                'Connection': 'keep-alive',
                'Sec-Fetch-Dest': 'empty',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Site': 'same-origin',
            },
            timeout: 10000
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    const products = (json.products || []).map(p => ({
                        brand_id: brandId,
                        product_id: p.id.toString(),
                        product_name: p.title,
                        slug: p.handle,
                        price: parseFloat(p.variants?.[0]?.price || 0),
                        compare_at_price: p.variants?.[0]?.compare_at_price ? parseFloat(p.variants[0].compare_at_price) : null,
                        primary_image_url: p.images?.[0]?.src || '',
                        product_page_url: `https://${domain}/products/${p.handle}`,
                        in_stock: p.variants?.some(v => v.available) || false,
                        subcategory: 'other'
                    }));
                    resolve(products);
                } catch (e) {
                    resolve([]);
                }
            });
        }).on('error', () => resolve([]));
    });
}

// Fetch from Savana
async function fetchSavanaProducts(brandId) {
    return new Promise((resolve) => {
        const postData = JSON.stringify({
            flowId: '12023',
            flowType: 'ACTIVITY',
            pageIndex: 1,
            pageSize: PRODUCTS_PER_BRAND,
            visitedGoodsIdList: [],
            screenParam: {},
            multiTopGoodsIdList: []
        });

        const options = {
            hostname: 'api-shop-in.savana.com',
            path: '/n/api/buyer/guide/user/goods-flow/pageList',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(postData),
                'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)',
            },
            timeout: 10000
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    if (json.ret !== 200) return resolve([]);

                    const products = (json.data?.goodsList || []).map(p => {
                        const images = (p.imageList || []).map(img =>
                            img.goodsThumb || img.skcMainImg || ''
                        ).filter(Boolean);

                        return {
                            brand_id: brandId,
                            product_id: p.goodsId.toString(),
                            product_name: p.goodsName,
                            slug: p.goodsName.toLowerCase().replace(/[^a-z0-9]+/g, '-').substring(0, 500),
                            price: parseFloat(p.promotePrice || 0),
                            compare_at_price: p.salePrice ? parseFloat(p.salePrice) : null,
                            primary_image_url: images[0] || '',
                            product_page_url: `https://www.savana.com/goods/${p.goodsId}`,
                            in_stock: true,
                            subcategory: 'other'
                        };
                    });
                    resolve(products);
                } catch (e) {
                    resolve([]);
                }
            });
        }).on('error', () => resolve([]));

        req.write(postData);
        req.end();
    });
}

// Save products to database
async function saveProducts(products) {
    let inserted = 0;
    let updated = 0;

    for (const product of products) {
        try {
            const existing = await pool.query(
                'SELECT id FROM products WHERE brand_id = $1 AND product_id = $2',
                [product.brand_id, product.product_id]
            );

            if (existing.rows.length > 0) {
                // Update existing
                await pool.query(`
                    UPDATE products SET
                        product_name = $1,
                        price = $2,
                        compare_at_price = $3,
                        primary_image_url = $4,
                        in_stock = $5,
                        updated_at = NOW()
                    WHERE brand_id = $6 AND product_id = $7
                `, [
                    product.product_name,
                    product.price,
                    product.compare_at_price,
                    product.primary_image_url,
                    product.in_stock,
                    product.brand_id,
                    product.product_id
                ]);
                updated++;
            } else {
                // Insert new
                await pool.query(`
                    INSERT INTO products (
                        brand_id, product_id, product_name, slug, price, compare_at_price,
                        primary_image_url, product_page_url, in_stock, subcategory
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                `, [
                    product.brand_id,
                    product.product_id,
                    product.product_name,
                    product.slug,
                    product.price,
                    product.compare_at_price,
                    product.primary_image_url,
                    product.product_page_url,
                    product.in_stock,
                    product.subcategory
                ]);
                inserted++;
            }
        } catch (error) {
            // Skip errors
        }
    }

    return { inserted, updated };
}

// Sleep helper
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Main scraper
async function runScraper() {
    const startTime = Date.now();
    console.log(`\n🚀 Starting scheduled scraper at ${new Date().toISOString()}\n`);

    // Get all brands
    const brandsResult = await pool.query(`
        SELECT id, name, website_url, shopify_store 
        FROM brands 
        WHERE shopify_store = true OR name = 'Savana'
        ORDER BY name
    `);

    const brands = brandsResult.rows;
    console.log(`📦 Found ${brands.length} brands to scrape\n`);

    let totalProducts = 0;
    let totalInserted = 0;
    let totalUpdated = 0;
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < brands.length; i++) {
        const brand = brands[i];
        const progress = `[${i + 1}/${brands.length}]`;

        try {
            console.log(`${progress} Scraping ${brand.name}...`);

            let products = [];

            if (brand.name.toLowerCase() === 'savana') {
                products = await fetchSavanaProducts(brand.id);
            } else if (brand.shopify_store && brand.website_url) {
                const domain = brand.website_url.replace(/^https?:\/\//, '').replace(/\/$/, '');
                products = await fetchShopifyProducts(domain, brand.id);
            }

            if (products.length > 0) {
                const { inserted, updated } = await saveProducts(products);
                totalProducts += products.length;
                totalInserted += inserted;
                totalUpdated += updated;
                successCount++;
                console.log(`  ✅ ${products.length} products (${inserted} new, ${updated} updated)`);
            } else {
                failCount++;
                console.log(`  ❌ No products fetched`);
            }

        } catch (error) {
            failCount++;
            console.log(`  ❌ Error: ${error.message}`);
        }

        // Rate limiting delay
        if (i < brands.length - 1) {
            await sleep(DELAY_BETWEEN_BRANDS);
        }
    }

    const duration = ((Date.now() - startTime) / 1000 / 60).toFixed(2);

    console.log(`\n${'='.repeat(80)}`);
    console.log(`✅ Scraping Complete!`);
    console.log(`${'='.repeat(80)}`);
    console.log(`Duration: ${duration} minutes`);
    console.log(`Brands processed: ${brands.length}`);
    console.log(`Success: ${successCount} | Failed: ${failCount}`);
    console.log(`Total products: ${totalProducts}`);
    console.log(`Inserted: ${totalInserted} | Updated: ${totalUpdated}`);
    console.log(`${'='.repeat(80)}\n`);

    // Log to file
    const logEntry = {
        timestamp: new Date().toISOString(),
        duration_minutes: parseFloat(duration),
        brands_processed: brands.length,
        success: successCount,
        failed: failCount,
        total_products: totalProducts,
        inserted: totalInserted,
        updated: totalUpdated
    };

    fs.appendFileSync(
        'logs/scraper.log',
        JSON.stringify(logEntry) + '\n'
    );

    await pool.end();
}

// Run scraper
runScraper().catch(console.error);
