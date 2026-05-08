/**
 * Script to identify brands with no products or failing fetches
 */

async function checkFailingBrands() {
    const baseUrl = 'http://localhost:3000';

    // Get all brands
    console.log('Fetching all brands...');
    const brandsRes = await fetch(`${baseUrl}/api/brands?limit=500`);
    const brandsData = await brandsRes.json();
    const brands = brandsData.brands || [];

    console.log(`Found ${brands.length} brands. Checking products for each...`);

    const failingBrands: { id: string; name: string; reason: string; shopify_store: string | null }[] = [];
    const workingBrands: { id: string; name: string; productCount: number }[] = [];
    const staleBrands: { id: string; name: string; productCount: number; lastUpdated: string | null }[] = [];

    for (const brand of brands) {
        try {
            const productsRes = await fetch(`${baseUrl}/api/products?brand_id=${brand.id}&limit=50`);
            const productsData = await productsRes.json();

            if (productsData.error) {
                failingBrands.push({
                    id: brand.id,
                    name: brand.name,
                    reason: `API Error: ${productsData.error}`,
                    shopify_store: brand.shopify_store
                });
            } else if (!productsData.products || productsData.products.length === 0) {
                failingBrands.push({
                    id: brand.id,
                    name: brand.name,
                    reason: productsData.source === 'empty' ? 'No products in database' : 'Empty response',
                    shopify_store: brand.shopify_store
                });
            } else if (productsData.is_stale) {
                staleBrands.push({
                    id: brand.id,
                    name: brand.name,
                    productCount: productsData.products.length,
                    lastUpdated: productsData.last_updated
                });
            } else {
                workingBrands.push({
                    id: brand.id,
                    name: brand.name,
                    productCount: productsData.products.length
                });
            }
        } catch (error: any) {
            failingBrands.push({
                id: brand.id,
                name: brand.name,
                reason: `Fetch error: ${error.message}`,
                shopify_store: brand.shopify_store
            });
        }
    }

    console.log('\n=== RESULTS ===\n');
    console.log(`✅ Working brands (fresh data): ${workingBrands.length}`);
    console.log(`⚠️  Stale brands (needs refresh): ${staleBrands.length}`);
    console.log(`❌ Failing brands (no products): ${failingBrands.length}`);

    if (failingBrands.length > 0) {
        console.log('\n=== FAILING BRANDS ===\n');
        for (const brand of failingBrands) {
            console.log(`- ${brand.name} (${brand.id})`);
            console.log(`  Reason: ${brand.reason}`);
            console.log(`  Shopify Store: ${brand.shopify_store || 'NOT SET'}`);
            console.log('');
        }
    }

    if (staleBrands.length > 0) {
        console.log('\n=== STALE BRANDS (needs refresh) ===\n');
        for (const brand of staleBrands) {
            console.log(`- ${brand.name}: ${brand.productCount} products, last updated: ${brand.lastUpdated || 'never'}`);
        }
    }

    // Summary
    console.log('\n=== SUMMARY ===\n');
    console.log(`Total brands: ${brands.length}`);
    console.log(`Working (fresh): ${workingBrands.length} (${((workingBrands.length / brands.length) * 100).toFixed(1)}%)`);
    console.log(`Stale: ${staleBrands.length} (${((staleBrands.length / brands.length) * 100).toFixed(1)}%)`);
    console.log(`Failing: ${failingBrands.length} (${((failingBrands.length / brands.length) * 100).toFixed(1)}%)`);

    // Return data for further processing
    return { failingBrands, staleBrands, workingBrands };
}

checkFailingBrands().catch(console.error);
