import { queryMany, queryOne } from '../src/lib/db';

/**
 * Auto-categorize products based on their names
 * Detects: t-shirts, oversized, cargos, hoodies, joggers, shirts, jackets
 */

function detectSubcategory(productName: string): string {
    const name = productName.toLowerCase();

    // Order matters - check specific terms first
    if (name.includes('cargo')) return 'cargos';
    if (name.includes('oversized') || name.includes('oversize')) return 'oversized';
    if (name.includes('t-shirt') || name.includes('tshirt') || name.includes('tee ') || name.includes(' tee')) return 't-shirts';
    if (name.includes('hoodie') || name.includes('sweatshirt')) return 'hoodies';
    if (name.includes('jogger') || name.includes('track pant')) return 'joggers';
    if (name.includes('jacket') || name.includes('bomber')) return 'jackets';
    if (name.includes('shirt') && !name.includes('t-shirt')) return 'shirts';
    if (name.includes('jeans') || name.includes('denim')) return 'jeans';
    if (name.includes('shorts')) return 'shorts';
    if (name.includes('polo')) return 'polos';

    return 'other';
}

async function categorizeProducts() {
    console.log('🏷️  Starting product categorization...\n');

    try {
        // Get all products without subcategory
        const products = await queryMany(`
      SELECT id, product_name, brand_id 
      FROM products 
      WHERE subcategory IS NULL OR subcategory = ''
    `);

        console.log(`Found ${products.length} products to categorize\n`);

        let categorized = 0;
        const stats: Record<string, number> = {};

        for (const product of products) {
            const subcategory = detectSubcategory(product.product_name);

            await queryOne(`
        UPDATE products 
        SET subcategory = $1 
        WHERE id = $2
      `, [subcategory, product.id]);

            stats[subcategory] = (stats[subcategory] || 0) + 1;
            categorized++;

            if (categorized % 100 === 0) {
                console.log(`  Categorized ${categorized}/${products.length} products...`);
            }
        }

        console.log(`\n✅ Categorized ${categorized} products\n`);
        console.log('📊 Breakdown:');
        Object.entries(stats)
            .sort((a, b) => b[1] - a[1])
            .forEach(([category, count]) => {
                console.log(`  ${category}: ${count}`);
            });

        // Show streetwear breakdown
        const streetwearStats = await queryMany(`
      SELECT p.subcategory, COUNT(*) as count
      FROM products p
      JOIN brands b ON p.brand_id = b.id
      WHERE b.primary_category = 'streetwear'
      GROUP BY p.subcategory
      ORDER BY count DESC
    `);

        console.log('\n📊 Streetwear Products by Subcategory:');
        streetwearStats.forEach((row: any) => {
            console.log(`  ${row.subcategory}: ${row.count}`);
        });

    } catch (error: any) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }

    process.exit(0);
}

categorizeProducts();
