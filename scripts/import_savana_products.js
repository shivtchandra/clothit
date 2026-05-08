#!/usr/bin/env node
/**
 * Import Savana products from JSON to database
 */

const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'fashion_discovery',
    user: process.env.DB_USER || process.env.USER,
    password: process.env.DB_PASSWORD || '',
});

async function importProducts(jsonFile, brandId) {
    const data = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
    const products = data.products;

    console.log(`📦 Importing ${products.length} products for brand ${brandId}...`);

    let imported = 0;
    let skipped = 0;

    for (const product of products) {
        try {
            // Generate slug from product name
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
                brandId,
                product.product_id,
                product.product_name,
                slug,
                product.price,
                product.compare_at_price,
                product.primary_image_url,
                product.product_page_url,
                product.in_stock,
                product.subcategory || 'other'
            ]);
            imported++;
        } catch (error) {
            if (error.code === '23505') { // Duplicate key
                skipped++;
            } else {
                console.error(`❌ Failed to import ${product.product_name}:`, error.message);
                skipped++;
            }
        }
    }

    console.log(`✅ Imported: ${imported}, Skipped: ${skipped}`);
    await pool.end();
}

// Get brand ID and run import
const brandId = '39b17abd-4ae0-4717-99d3-40370558f144'; // Savana brand ID
const jsonFile = process.argv[2] || 'savana_products_2025-12-30.json';

importProducts(jsonFile, brandId).catch(console.error);
