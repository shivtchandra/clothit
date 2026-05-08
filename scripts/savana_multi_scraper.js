#!/usr/bin/env node
/**
 * Savana Multi-Category Scraper
 * Scrapes multiple product categories from Savana
 */

const https = require('https');
const fs = require('fs');
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'fashion_discovery',
    user: process.env.DB_USER || process.env.USER,
    password: process.env.DB_PASSWORD || '',
});

const SAVANA_BRAND_ID = '39b17abd-4ae0-4717-99d3-40370558f144';

// Savana category IDs (extracted from their URLs)
const CATEGORIES = [
    { id: '12023', name: 'Dresses', subcategory: 'dresses' },
    { id: '12024', name: 'Tops', subcategory: 'tops' },
    { id: '12025', name: 'Bottoms', subcategory: 'trousers' },
    { id: '12026', name: 'Co-ords', subcategory: 'co-ords' },
    { id: '12027', name: 'Outerwear', subcategory: 'jackets' },
];

class SavanaScraper {
    constructor() {
        this.baseApiUrl = 'api-shop-in.savana.com';
        this.baseProductUrl = 'https://www.savana.com/goods';
    }

    async scrapeCategory(flowId, flowType = 'ACTIVITY', maxPages = 10, subcategory = 'other') {
        const allProducts = [];
        const visitedGoodsIds = [];
        let pageIndex = 1;

        while (pageIndex <= maxPages) {
            const payload = {
                flowId,
                flowType,
                pageIndex,
                pageSize: 20,
                visitedGoodsIdList: visitedGoodsIds,
                screenParam: {},
                multiTopGoodsIdList: []
            };

            try {
                const data = await this.makeRequest(payload);

                if (data.ret !== 200) {
                    console.log(`  ❌ API error: ${data.msg}`);
                    break;
                }

                const goodsList = data.data?.goodsList || [];
                const hasNextPage = data.data?.hasNextPage || false;

                if (goodsList.length === 0) {
                    break;
                }

                for (const product of goodsList) {
                    const productData = this.parseProduct(product, subcategory);
                    allProducts.push(productData);
                    visitedGoodsIds.push(product.goodsId);
                }

                if (!hasNextPage) break;
                pageIndex++;
                await this.sleep(1000);

            } catch (error) {
                console.log(`  ❌ Request failed: ${error.message}`);
                break;
            }
        }

        return allProducts;
    }

    makeRequest(payload) {
        return new Promise((resolve, reject) => {
            const postData = JSON.stringify(payload);

            const options = {
                hostname: this.baseApiUrl,
                path: '/n/api/buyer/guide/user/goods-flow/pageList',
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(postData),
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                    'Accept': 'application/json',
                    'Origin': 'https://www.savana.com',
                    'Referer': 'https://www.savana.com/'
                }
            };

            const req = https.request(options, (res) => {
                let data = '';
                res.on('data', (chunk) => { data += chunk; });
                res.on('end', () => {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(new Error('Failed to parse JSON response'));
                    }
                });
            });

            req.on('error', (error) => { reject(error); });
            req.write(postData);
            req.end();
        });
    }

    parseProduct(rawProduct, subcategory = 'other') {
        const goodsId = rawProduct.goodsId;
        const images = (rawProduct.imageList || []).map(img => {
            if (typeof img === 'object') return img.url || '';
            return img;
        }).filter(Boolean);

        return {
            product_id: String(goodsId),
            product_name: rawProduct.goodsName || '',
            price: parseFloat(rawProduct.promotePrice || 0),
            compare_at_price: rawProduct.salePrice ? parseFloat(rawProduct.salePrice) : null,
            primary_image_url: images[0] || '',
            product_page_url: `${this.baseProductUrl}/${goodsId}`,
            in_stock: true,
            subcategory
        };
    }

    async importToDatabase(products) {
        let imported = 0;
        let skipped = 0;

        for (const product of products) {
            try {
                const slug = product.product_name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-+|-+$/g, '')
                    .substring(0, 500);

                await pool.query(`
                    INSERT INTO products (
                        brand_id, product_id, product_name, slug, price, compare_at_price,
                        primary_image_url, product_page_url, in_stock, subcategory
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                `, [
                    SAVANA_BRAND_ID,
                    product.product_id,
                    product.product_name,
                    slug,
                    product.price,
                    product.compare_at_price,
                    product.primary_image_url,
                    product.product_page_url,
                    product.in_stock,
                    product.subcategory
                ]);
                imported++;
            } catch (error) {
                if (error.code === '23505') {
                    skipped++;
                } else {
                    skipped++;
                }
            }
        }

        return { imported, skipped };
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

async function main() {
    const scraper = new SavanaScraper();
    let totalProducts = 0;
    let totalImported = 0;

    console.log('🚀 Starting Savana multi-category scrape...\n');

    for (const category of CATEGORIES) {
        console.log(`📦 Scraping ${category.name} (ID: ${category.id})...`);

        const products = await scraper.scrapeCategory(
            category.id,
            'ACTIVITY',
            5, // 5 pages per category
            category.subcategory
        );

        console.log(`  ✅ Scraped ${products.length} products`);

        if (products.length > 0) {
            console.log(`  💾 Importing to database...`);
            const { imported, skipped } = await scraper.importToDatabase(products);
            console.log(`  ✅ Imported: ${imported}, Skipped: ${skipped}\n`);
            totalImported += imported;
        }

        totalProducts += products.length;
    }

    console.log(`\n🎉 Complete! Total scraped: ${totalProducts}, Total imported: ${totalImported}`);
    await pool.end();
}

main().catch(console.error);
