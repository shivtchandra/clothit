// Migration: seeds all 250+ brands to Firestore using client SDK
// Run: node scripts/migrate-to-firebase.mjs

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, writeBatch } from 'firebase/firestore';
import { readFileSync } from 'fs';

const firebaseConfig = {
    apiKey: 'AIzaSyBWxFButejeH_hx3ZoJJOc8FXxMCkfsSAU',
    authDomain: 'loth-dce26.firebaseapp.com',
    projectId: 'loth-dce26',
    storageBucket: 'loth-dce26.firebasestorage.app',
    messagingSenderId: '1059382011550',
    appId: '1:1059382011550:web:e13aee87c2da377a7ffd8f',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

function slugify(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function inferTags(brand) {
    const tags = [];
    if (brand.shopify) tags.push('shopify-backed');
    if (brand.metaAds) tags.push('meta-ads');
    tags.push('instagram-native');
    if (['streetwear', 'contemporary', 'womenswear'].includes(brand.category) && brand.metaAds) {
        tags.push('limited-drops');
    }
    return tags;
}

// Extract ALL_BRANDS from seed-brands.ts
const source = readFileSync('./scripts/seed-brands.ts', 'utf8');
const match = source.match(/const ALL_BRANDS = \[([\s\S]*?)\];/);
if (!match) { console.error('Could not parse ALL_BRANDS'); process.exit(1); }

const ALL_BRANDS = new Function(`return [${match[1]}];`)();
console.log(`\n📦 Found ${ALL_BRANDS.length} brands to migrate\n`);

async function migrate() {
    const now = new Date().toISOString();
    let success = 0, failed = 0;

    // Firestore batch max = 500 ops, use chunks of 400
    for (let i = 0; i < ALL_BRANDS.length; i += 400) {
        const chunk = ALL_BRANDS.slice(i, i + 400);
        const batch = writeBatch(db);

        for (const brand of chunk) {
            const slug = slugify(brand.name);
            const ref = doc(collection(db, 'brands'), slug);
            batch.set(ref, {
                name: brand.name,
                slug,
                website_url: brand.url,
                instagram_handle: brand.instagram,
                primary_category: brand.category,
                price_band: brand.price,
                shopify_store: brand.shopify,
                instagram_native: true,
                meta_ads_active: brand.metaAds,
                drop_scarcity_language: false,
                influencer_driven: brand.metaAds,
                founder_led_branding: false,
                is_active: true,
                total_clicks: 0,
                tags: inferTags(brand),
                discovered_via: 'seed',
                description: '',
                logo_url: '',
                brand_color: '',
                created_at: now,
                updated_at: now,
            }, { merge: true });
        }

        try {
            await batch.commit();
            success += chunk.length;
            console.log(`✅ ${success}/${ALL_BRANDS.length} brands committed`);
        } catch (err) {
            failed += chunk.length;
            console.error(`❌ Batch failed:`, err.message);
        }
    }

    console.log(`\n📊 Done — ${success} seeded, ${failed} failed`);
    process.exit(0);
}

migrate().catch(err => { console.error(err); process.exit(1); });
