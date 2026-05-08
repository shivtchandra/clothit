import { query, queryMany } from '../src/lib/db';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface DiscoverySignals {
    meta_ads_active?: boolean;
    shopify_backed?: boolean;
    limited_drop_language?: boolean;
    instagram_native?: boolean;
    no_offline_stores?: boolean;
}

function calculateDiscoveryScore(signals: DiscoverySignals): number {
    let score = 0;

    if (signals.meta_ads_active) score += 3;
    if (signals.shopify_backed) score += 2;
    if (signals.limited_drop_language) score += 2;
    if (signals.instagram_native) score += 2;
    if (signals.no_offline_stores) score += 1;

    return score;
}

async function autoApproveHighScoreBrands() {
    console.log('\n✅ Auto-approving high-score brands...');

    const result = await query(
        `UPDATE discovery_queue 
     SET status = 'approved', reviewed_at = NOW()
     WHERE status = 'pending' AND score >= 7
     RETURNING *`
    );

    console.log(`✓ Auto-approved ${result.rowCount || 0} brands`);
}

async function runDiscoveryMethod(method: string, scriptName: string) {
    console.log(`\n🔍 Running ${method}...`);

    try {
        const { stdout, stderr } = await execAsync(`npm run ${scriptName}`);
        console.log(stdout);
        if (stderr) console.error(stderr);
    } catch (error: any) {
        console.error(`Error running ${method}:`, error.message);
    }
}

async function runWeeklyDiscovery() {
    console.log('🚀 Starting weekly brand discovery...\n');

    try {
        // Run all discovery methods
        await runDiscoveryMethod('Google Search', 'discovery:google');
        await runDiscoveryMethod('Reddit Mining', 'discovery:reddit');
        await runDiscoveryMethod('Marketplace Scraping', 'discovery:marketplaces');

        // Auto-approve high-scoring brands
        await autoApproveHighScoreBrands();

        // Get summary
        const pending = await queryMany(
            "SELECT * FROM discovery_queue WHERE status = 'pending' ORDER BY score DESC"
        );

        const approved = await queryMany(
            "SELECT * FROM discovery_queue WHERE status = 'approved' ORDER BY discovered_at DESC LIMIT 20"
        );

        console.log('\n📊 Discovery Summary:');
        console.log(`   Pending review: ${pending?.length || 0}`);
        console.log(`   Auto-approved: ${approved?.length || 0}`);

        if (approved && approved.length > 0) {
            console.log('\n🎉 Recently Approved Brands:');
            approved.slice(0, 10).forEach((brand: any) => {
                console.log(`   - ${brand.brand_name} (${brand.website_url}) - Score: ${brand.score}`);
            });
        }

        console.log('\n✅ Weekly discovery complete!');

        process.exit(0);

    } catch (error) {
        console.error('Discovery error:', error);
        process.exit(1);
    }
}

runWeeklyDiscovery();
