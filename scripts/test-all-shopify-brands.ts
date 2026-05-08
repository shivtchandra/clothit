/**
 * Test all 170 Shopify-enabled brands and report results by category
 */

import { Pool } from 'pg';

const pool = new Pool({
    host: 'localhost',
    port: 5432,
    database: 'fashion_discovery',
    user: process.env.USER,
    password: '',
});

interface TestResult {
    name: string;
    category: string;
    website: string;
    status: 'working' | 'failed' | 'empty';
    productCount: number;
    sampleProducts: string[];
    error?: string;
}

function extractDomain(url: string): string {
    try {
        return new URL(url).hostname.replace('www.', '');
    } catch {
        return url;
    }
}

async function testBrand(brand: any): Promise<TestResult> {
    const domain = extractDomain(brand.website_url);

    try {
        const response = await fetch(`https://${domain}/products.json?limit=5`, {
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FashionDiscovery/1.0)' },
            signal: AbortSignal.timeout(10000),
        });

        if (!response.ok) {
            return {
                name: brand.name,
                category: brand.primary_category,
                website: domain,
                status: 'failed',
                productCount: 0,
                sampleProducts: [],
                error: `HTTP ${response.status}`
            };
        }

        const data = await response.json();
        const products = data.products || [];

        if (products.length === 0) {
            return {
                name: brand.name,
                category: brand.primary_category,
                website: domain,
                status: 'empty',
                productCount: 0,
                sampleProducts: []
            };
        }

        return {
            name: brand.name,
            category: brand.primary_category,
            website: domain,
            status: 'working',
            productCount: products.length,
            sampleProducts: products.slice(0, 3).map((p: any) =>
                `${p.title} (₹${parseFloat(p.variants[0]?.price || 0)})`
            )
        };

    } catch (error: any) {
        return {
            name: brand.name,
            category: brand.primary_category,
            website: domain,
            status: 'failed',
            productCount: 0,
            sampleProducts: [],
            error: error.name || error.message
        };
    }
}

async function main() {
    const client = await pool.connect();

    try {
        // Get all Shopify-enabled brands
        const result = await client.query(
            `SELECT name, website_url, primary_category 
             FROM brands 
             WHERE shopify_store = true 
             ORDER BY primary_category, name`
        );

        const brands = result.rows;
        console.log(`Testing ${brands.length} Shopify-enabled brands...\n`);

        const results: TestResult[] = [];
        let tested = 0;

        // Test in batches of 5 for speed
        for (let i = 0; i < brands.length; i += 5) {
            const batch = brands.slice(i, i + 5);
            const batchResults = await Promise.all(batch.map(testBrand));
            results.push(...batchResults);
            tested += batch.length;
            process.stdout.write(`\rTested: ${tested}/${brands.length}`);
        }

        console.log('\n\n');

        // Group by category
        const byCategory = new Map<string, TestResult[]>();
        for (const r of results) {
            if (!byCategory.has(r.category)) {
                byCategory.set(r.category, []);
            }
            byCategory.get(r.category)!.push(r);
        }

        // Generate report
        console.log('# Shopify Brands Test Report\n');
        console.log(`**Tested:** ${results.length} brands`);
        console.log(`**Working:** ${results.filter(r => r.status === 'working').length}`);
        console.log(`**Failed:** ${results.filter(r => r.status === 'failed').length}`);
        console.log(`**Empty:** ${results.filter(r => r.status === 'empty').length}`);
        console.log('\n---\n');

        for (const [category, categoryResults] of byCategory) {
            const working = categoryResults.filter(r => r.status === 'working');
            const failed = categoryResults.filter(r => r.status !== 'working');

            console.log(`## ${category.toUpperCase()} (${working.length}/${categoryResults.length} working)\n`);

            if (working.length > 0) {
                console.log('### ✅ Working\n');
                console.log('| Brand | Website | Sample Products |');
                console.log('|-------|---------|-----------------|');
                for (const r of working) {
                    console.log(`| ${r.name} | ${r.website} | ${r.sampleProducts[0] || 'N/A'} |`);
                }
                console.log('');
            }

            if (failed.length > 0) {
                console.log('### ❌ Failed\n');
                console.log('| Brand | Website | Error |');
                console.log('|-------|---------|-------|');
                for (const r of failed) {
                    console.log(`| ${r.name} | ${r.website} | ${r.error || 'Empty'} |`);
                }
                console.log('');
            }

            console.log('---\n');
        }

    } finally {
        client.release();
        await pool.end();
    }
}

main().catch(console.error);
