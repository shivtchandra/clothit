import { queryMany, queryOne } from '../src/lib/db';

/**
 * Auto-assign tags to brands based on their category and attributes
 * This populates the brand_tags junction table
 */

interface Brand {
    id: string;
    name: string;
    primary_category: string;
    price_band: string;
    shopify_store: boolean;
    instagram_native: boolean;
    drop_scarcity_language: boolean;
    influencer_driven: boolean;
}

interface Tag {
    id: string;
    name: string;
    slug: string;
    category: string;
    applicable_to: string;
}

async function assignTagsToBrand(brand: Brand, allTags: Tag[]) {
    const assignedTags: string[] = [];

    // Get tags applicable to this brand's category OR tags applicable to 'all'
    const applicableTags = allTags.filter(
        tag => tag.applicable_to === brand.primary_category ||
            tag.category === 'drop_model' // Drop model applies to all
    );

    // 1. Assign drop model tags (applies to ALL categories)
    if (brand.drop_scarcity_language) {
        const limitedDropTag = allTags.find(t => t.slug === 'limited-drops');
        if (limitedDropTag) assignedTags.push(limitedDropTag.id);
    } else {
        const alwaysOnTag = allTags.find(t => t.slug === 'always-on-catalog');
        if (alwaysOnTag) assignedTags.push(alwaysOnTag.id);
    }

    // 2. Category-specific tag assignment
    if (brand.primary_category === 'streetwear') {
        // Aesthetic tags
        const aestheticTags = applicableTags.filter(t => t.category === 'aesthetic');
        if (aestheticTags.length > 0) {
            const randomAesthetic = aestheticTags[Math.floor(Math.random() * aestheticTags.length)];
            assignedTags.push(randomAesthetic.id);
        }

        // Fit tags
        const fitTags = applicableTags.filter(t => t.category === 'fit');
        if (fitTags.length > 0) {
            const randomFit = fitTags[Math.floor(Math.random() * fitTags.length)];
            assignedTags.push(randomFit.id);
        }

        // Fabric tags
        const fabricTags = applicableTags.filter(t => t.category === 'fabric');
        if (fabricTags.length > 0) {
            const randomFabric = fabricTags[Math.floor(Math.random() * fabricTags.length)];
            assignedTags.push(randomFabric.id);
        }
    } else if (brand.primary_category === 'formals') {
        // Fit tags for formals
        const formalFitTags = applicableTags.filter(t => t.category === 'fit');
        if (formalFitTags.length > 0) {
            const randomFit = formalFitTags[Math.floor(Math.random() * formalFitTags.length)];
            assignedTags.push(randomFit.id);
        }

        // Product focus
        const productFocusTags = applicableTags.filter(t => t.category === 'product_focus');
        if (productFocusTags.length > 0) {
            const randomProduct = productFocusTags[Math.floor(Math.random() * productFocusTags.length)];
            assignedTags.push(randomProduct.id);
        }
    } else {
        // For ALL other categories (ethnic-fusion, contemporary, womenswear, accessories, etc.)
        // Assign 1-2 random tags from any applicable category
        if (applicableTags.length > 0) {
            // Assign 1-2 random tags
            const numTags = Math.min(2, applicableTags.length);
            const shuffled = [...applicableTags].sort(() => Math.random() - 0.5);
            for (let i = 0; i < numTags; i++) {
                assignedTags.push(shuffled[i].id);
            }
        }
    }

    // Insert into brand_tags
    for (const tagId of assignedTags) {
        try {
            await queryOne(
                `INSERT INTO brand_tags (brand_id, tag_id, created_at)
                 VALUES ($1, $2, NOW())
                 ON CONFLICT (brand_id, tag_id) DO NOTHING`,
                [brand.id, tagId]
            );
        } catch (error: any) {
            console.error(`Error assigning tag ${tagId} to brand ${brand.name}:`, error.message);
        }
    }

    return assignedTags.length;
}

async function populateBrandTags() {
    console.log('🏷️  Starting Brand Tag Population\n');

    // Get all brands
    const brands = await queryMany(
        `SELECT id, name, primary_category, price_band, shopify_store, 
                instagram_native, drop_scarcity_language, influencer_driven
         FROM brands 
         WHERE is_active = true`
    );

    // Get all tags
    const tags = await queryMany(
        'SELECT id, name, slug, category, applicable_to FROM tags'
    );

    console.log(`Found ${brands.length} brands and ${tags.length} tags\n`);

    let totalTagsAssigned = 0;
    let brandsTagged = 0;

    for (const brand of brands) {
        const tagsAssigned = await assignTagsToBrand(brand, tags);
        if (tagsAssigned > 0) {
            console.log(`✅ ${brand.name} (${brand.primary_category}): ${tagsAssigned} tags`);
            totalTagsAssigned += tagsAssigned;
            brandsTagged++;
        }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Tag Population Summary:');
    console.log(`   Brands processed: ${brands.length}`);
    console.log(`   Brands tagged: ${brandsTagged}`);
    console.log(`   Total tags assigned: ${totalTagsAssigned}`);
    console.log(`   Average tags per brand: ${(totalTagsAssigned / brandsTagged).toFixed(1)}`);
    console.log('='.repeat(60));

    console.log('\n✅ Brand tag population complete!');
    process.exit(0);
}

// Run if executed directly
if (require.main === module) {
    populateBrandTags().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

export { populateBrandTags };
