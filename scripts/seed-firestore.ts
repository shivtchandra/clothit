import { buildTagCatalog, inferBrandTags, loadSeedBrands } from '../src/lib/firebase-catalog';
import { getAdminFirestore } from '../src/lib/firebase-admin';
import { slugify } from '../src/lib/utils';

async function seedFirestore() {
    const firestore = getAdminFirestore();

    if (!firestore) {
        throw new Error(
            'Firebase Admin is not configured. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY, or provide application default credentials.'
        );
    }

    const db = firestore;

    const seedBrands = await loadSeedBrands();
    const tags = buildTagCatalog();
    const tagMap = new Map(tags.map(tag => [tag.slug, tag]));
    const categoryNames = Array.from(new Set(seedBrands.map(brand => brand.category))).sort();

    console.log(`Seeding Firestore with ${seedBrands.length} brands...`);

    const now = new Date().toISOString();
    let batch = db.batch();
    let writesInBatch = 0;

    async function flushBatch() {
        if (writesInBatch === 0) return;
        await batch.commit();
        batch = db.batch();
        writesInBatch = 0;
    }

    async function queueSet(ref: FirebaseFirestore.DocumentReference, data: FirebaseFirestore.DocumentData) {
        batch.set(ref, data, { merge: true });
        writesInBatch += 1;

        if (writesInBatch >= 450) {
            await flushBatch();
        }
    }

    for (const [index, categoryName] of categoryNames.entries()) {
        const categoryRef = db.collection('categories').doc(categoryName);
        await queueSet(categoryRef, {
            name: categoryName,
            slug: categoryName,
            description: '',
            display_order: index + 1,
            created_at: now,
        });
    }

    for (const tag of tags) {
        const tagRef = db.collection('tags').doc(tag.id);
        await queueSet(tagRef, tag);
    }

    for (const [index, brand] of seedBrands.entries()) {
        const brandId = slugify(brand.name);
        const brandTagSlugs = inferBrandTags(brand);
        const createdAt = new Date(Date.now() - index * 86400000).toISOString();

        const brandRef = db.collection('brands').doc(brandId);
        await queueSet(brandRef, {
            name: brand.name,
            slug: brandId,
            website_url: brand.url,
            instagram_handle: brand.instagram,
            shopify_store: brand.shopify,
            primary_category: brand.category,
            price_band: brand.price,
            description: '',
            logo_url: '',
            brand_color: '',
            discovered_via: 'manual_seed',
            discovery_date: createdAt,
            last_validated: createdAt,
            is_active: true,
            instagram_native: true,
            meta_ads_active: brand.metaAds,
            drop_scarcity_language: false,
            influencer_driven: false,
            founder_led_branding: false,
            total_clicks: Math.max(0, 900 - index * 3),
            created_at: createdAt,
            updated_at: createdAt,
            tags: brandTagSlugs.map(tagSlug => tagMap.get(tagSlug)).filter(Boolean),
        });

        for (const tagSlug of brandTagSlugs) {
            const tag = tagMap.get(tagSlug);
            if (!tag) continue;

            const brandTagRef = db.collection('brand_tags').doc(`${brandId}_${tag.id}`);
            await queueSet(brandTagRef, {
                brand_id: brandId,
                tag_id: tag.id,
                created_at: createdAt,
            });
        }
    }

    await flushBatch();

    console.log(`Seeded ${seedBrands.length} brands, ${categoryNames.length} categories, and ${tags.length} tags into Firestore.`);
}

seedFirestore().catch((error) => {
    console.error('Firestore seed failed:', error);
    process.exit(1);
});
