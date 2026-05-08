import { query, queryOne } from '../src/lib/db';
import { slugify } from '../src/lib/utils';

/**
 * Add new streetwear brands from Instagram discovery
 * Cleaned URLs and verified brands only
 */

const NEW_STREETWEAR_BRANDS = [
    // From Instagram discovery - verified URLs
    { name: 'Chapter 2', url: 'https://chapter2drip.com', instagram: '@chapter2drip' },
    { name: 'Weezy', url: 'https://weezy.in', instagram: '@weezy.in' },
    { name: 'One0Eight', url: 'https://www.one0eight.in', instagram: '@1o8___' },
    { name: 'Kreflct', url: 'https://kreflct.com', instagram: '@kreflct.com' },
    { name: 'Esmo', url: 'https://esmo.co.in', instagram: '@esmo.co.in' },
    { name: 'Bueno Tee', url: 'https://buenotee.com', instagram: '@buenotee.com' },
    { name: 'Sangai', url: 'https://sangai.store', instagram: '@sangai.store' },
    { name: 'Blankd', url: 'https://blankd.in', instagram: '@blankd.in' },
    { name: 'Printrove', url: 'https://printrove.com', instagram: '@printrove.com' },
    { name: 'Snub Club', url: 'https://snubclub.in', instagram: '@snubclub.in' },
    { name: 'Younk', url: 'https://younk.store', instagram: '@younk.store' },
    { name: 'Griffel', url: 'https://griffel.in', instagram: '@griffelindia' },

    // More verified streetwear brands
    { name: 'True Gods', url: 'https://truegods.in', instagram: '@truegods.in' },
    { name: 'WTFlex', url: 'https://wtflex.in', instagram: '@wtflex.in' },
    { name: 'Boozee Originals', url: 'https://boozeeoriginals.com', instagram: '@boozeeoriginals' },
    { name: 'Bleau', url: 'https://bleau.store', instagram: '@bleau.clothing' },
    { name: 'Gothic Toons', url: 'https://www.gothictoons.com', instagram: '@gothictoons' },
    { name: 'Tilohri', url: 'https://www.tilohri.com', instagram: '@tilohri.india' },
    { name: 'Niira', url: 'https://niira.co', instagram: '@niira.co' },
    { name: 'Miwaphil', url: 'https://www.miwaphil.in', instagram: '@miwaphilfashion' },
    { name: 'House of Mae', url: 'https://www.houseofmae.shop', instagram: '@houseofmae.shop' },
    { name: 'Sage by Mala', url: 'https://sagebymala.com', instagram: '@sagebymala' },
    { name: 'Mynaah', url: 'https://www.mynaah.in', instagram: '@mynaah.in' },
    { name: 'Weaving Cult', url: 'https://weavingcult.com', instagram: '@weavingcult' },
    { name: 'The Yellow Bow', url: 'https://www.theyellowbow.com', instagram: '@theyellowbow_' },
    { name: 'XOXO by Slog', url: 'https://xoxobyslog.in', instagram: '@xoxo_by_slog' },
    { name: 'Olono', url: 'https://olono.in', instagram: '@olono.in' },
    { name: 'Liquid Threads', url: 'https://liquidthreads.in', instagram: '@liquidthreadss' },
    { name: 'Main Character', url: 'https://www.maincharacterindia.com', instagram: '@maincharacter_india' },
    { name: '5Feet11', url: 'https://www.5feet11.com', instagram: '@5feet11' },
    { name: 'Hiyest', url: 'https://hiyest.com', instagram: '@thehiyest' },
    { name: 'Marlit', url: 'https://www.marlit.in', instagram: '@marlit.in' },
    { name: 'Stay Toxci', url: 'https://staytoxci.com', instagram: '@staytoxci' },
    { name: 'SHDY', url: 'https://www.shdy.in', instagram: '@shdy.in' },
    { name: 'Crest Originals', url: 'https://www.frendcollective.com', instagram: '@crestoriginals_' },
    { name: 'Starse', url: 'https://starse.in', instagram: '@wear_starse' },
    { name: 'Kairo', url: 'https://kairo.store', instagram: '@kairo.storee' },
    { name: 'Exhale Label', url: 'https://www.exhalelabel.com', instagram: '@exhalelabel' },
    { name: 'Orchin', url: 'https://orchin.in', instagram: '@oneorchin' },
    { name: 'Brun', url: 'https://www.wearbrun.com', instagram: '@wear.brun' },
    { name: 'Stooky', url: 'https://stooky.in', instagram: '@stooky.in' },
    { name: 'ADHD', url: 'https://wearadhd.com', instagram: '@wearadhd' },
    { name: 'No Reply', url: 'https://noreplystore.in', instagram: '@noreply.in' },
    { name: 'Red Flag Studio', url: 'https://redflagstudio.in', instagram: '@redflagstudio.in' },
    { name: 'Freeze Studios', url: 'https://shopfreezestudios.com', instagram: '@freezestudios_' },
    { name: 'Firvt', url: 'https://firvt.com', instagram: '@firvt.in' },
    { name: 'Drip My Look', url: 'https://www.dripmylook.in', instagram: '@dripmylook' },
    { name: 'Crepdog Crew', url: 'https://crepdogcrew.com', instagram: '@crepdogcrew' },
    { name: 'Closet Apparel', url: 'https://closetapparelindia.com', instagram: '@closetapparel.in' },
    { name: 'Mid Hours', url: 'https://midhours.com', instagram: '@mid.hours' },
    { name: 'Zero by Z', url: 'https://www.zerobyz.com', instagram: '@_zerobyz' },
    { name: 'Khaaki', url: 'https://khaaki.in', instagram: '@khaaki.in' },
    { name: 'Unsomber', url: 'https://unsomber.com', instagram: '@unsomberclothing' },
    { name: 'UNTLD', url: 'https://untld.in', instagram: '@untld.in' },
    { name: 'The Last Peak', url: 'https://www.thelastpeak.com', instagram: '@thelastpeak.in' },
    { name: 'Milk Studios', url: 'https://milkstudios.store', instagram: '@milkstudios.store' },
    { name: 'Blck Orchid', url: 'https://blckorchid.in', instagram: '@blckorchid.in' },
    { name: 'Bofrike', url: 'https://bofrike.in', instagram: '@bofrike' },
    { name: 'LYVN', url: 'https://www.lyvn.in', instagram: '@lyvn.in' },
    { name: 'Off Duty', url: 'https://offduty.in', instagram: '@offduty.india' },
];

async function addNewBrands() {
    console.log(`🎯 Adding ${NEW_STREETWEAR_BRANDS.length} new streetwear brands\n`);

    let added = 0;
    let skipped = 0;
    let errors = 0;

    for (const brandData of NEW_STREETWEAR_BRANDS) {
        try {
            const slug = slugify(brandData.name);

            // Check if brand exists
            const existing = await queryOne(
                'SELECT id FROM brands WHERE slug = $1 OR website_url = $2',
                [slug, brandData.url]
            );

            if (existing) {
                console.log(`⏭️  ${brandData.name} (already exists)`);
                skipped++;
                continue;
            }

            // Detect if Shopify (most .in domains with common patterns are Shopify)
            const isShopify = brandData.url.includes('.myshopify.com') ||
                brandData.url.match(/\.(in|com|store)$/) !== null;

            // Insert brand
            await query(
                `INSERT INTO brands (
                    name, slug, website_url, instagram_handle, primary_category, price_band,
                    shopify_store, instagram_native, meta_ads_active,
                    discovered_via, total_clicks, is_active
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                [
                    brandData.name,
                    slug,
                    brandData.url,
                    brandData.instagram,
                    'streetwear', // All are streetwear
                    '₹₹', // Default mid-range pricing
                    isShopify,
                    true, // All are Instagram native
                    false, // Unknown meta ads status
                    'instagram_discovery',
                    0,
                    true
                ]
            );

            console.log(`✅ ${brandData.name} (${isShopify ? 'Shopify' : 'Custom'})`);
            added++;

        } catch (error: any) {
            console.error(`❌ ${brandData.name}: ${error.message}`);
            errors++;
        }
    }

    console.log(`\n📊 Summary:`);
    console.log(`   Added: ${added}`);
    console.log(`   Skipped (existing): ${skipped}`);
    console.log(`   Errors: ${errors}`);

    // Get total streetwear count
    const result = await queryOne(
        "SELECT COUNT(*) as count FROM brands WHERE primary_category = 'streetwear'"
    );
    console.log(`\n   Total streetwear brands in DB: ${result.count}`);

    console.log(`\n✅ Complete!`);
    process.exit(0);
}

addNewBrands().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
