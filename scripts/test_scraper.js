#!/usr/bin/env node
/**
 * Test Scraper - Scrapes 5 brands to verify functionality
 */

const https = require('https');
const { Pool } = require('pg');

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'fashion_discovery',
    user: process.env.DB_USER || process.env.USER,
    password: process.env.DB_PASSWORD || '',
});

async function testScraper() {
    console.log('🧪 Testing scraper with 5 brands...\n');

    const result = await pool.query(`
        SELECT id, name, website_url, shopify_store 
        FROM brands 
        WHERE shopify_store = true 
        LIMIT 5
    `);

    for (const brand of result.rows) {
        console.log(`Testing ${brand.name}...`);
        const domain = brand.website_url.replace(/^https?:\/\//, '').replace(/\/$/, '');
        const url = `https://${domain}/products.json?limit=5`;

        try {
            const response = await new Promise((resolve, reject) => {
                https.get(url, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Accept': 'application/json',
                        'Accept-Language': 'en-US,en;q=0.9',
                        'Referer': `https://${domain}/`,
                    },
                    timeout: 5000
                }, (res) => {
                    let data = '';
                    res.on('data', chunk => data += chunk);
                    res.on('end', () => resolve({ status: res.statusCode, data }));
                }).on('error', reject);
            });

            if (response.status === 200) {
                const json = JSON.parse(response.data);
                console.log(`  ✅ ${json.products?.length || 0} products found\n`);
            } else {
                console.log(`  ❌ HTTP ${response.status}\n`);
            }
        } catch (error) {
            console.log(`  ❌ Error: ${error.message}\n`);
        }

        await new Promise(r => setTimeout(r, 2000));
    }

    await pool.end();
    console.log('✅ Test complete!');
}

testScraper().catch(console.error);
