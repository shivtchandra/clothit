import { queryMany, queryOne } from '../src/lib/db';
import * as cheerio from 'cheerio';

interface BrandCandidate {
    name: string;
    url: string;
    discoveredFrom: string;
    context?: string;
}

/**
 * Competitor Mining Discovery
 * Scrapes existing brand websites to find mentions of other brands
 * No API keys required - pure web scraping
 */

async function fetchWithRetry(url: string, retries = 3): Promise<string | null> {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                },
                signal: AbortSignal.timeout(10000), // 10s timeout
            });

            if (response.ok) {
                return await response.text();
            }
        } catch (error: any) {
            console.error(`  ⚠️  Attempt ${i + 1} failed: ${error.message}`);
            if (i < retries - 1) {
                await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1))); // Exponential backoff
            }
        }
    }
    return null;
}

async function extractBrandMentions(html: string, sourceUrl: string): Promise<BrandCandidate[]> {
    const $ = cheerio.load(html);
    const candidates: BrandCandidate[] = [];
    const seenUrls = new Set<string>();

    // Strategy 1: Look for external links in specific sections
    const sections = [
        'footer',
        '.about',
        '.partners',
        '.collaborations',
        '.similar-brands',
        '.recommended',
        'article',
        '.blog-post',
    ];

    sections.forEach(selector => {
        $(selector).find('a[href]').each((_, el) => {
            const href = $(el).attr('href');
            const text = $(el).text().trim();

            if (!href || seenUrls.has(href)) return;

            // Filter for external fashion-related links
            if (
                href.startsWith('http') &&
                !href.includes(new URL(sourceUrl).hostname) &&
                isFashionRelated(href, text)
            ) {
                seenUrls.add(href);
                candidates.push({
                    name: text || extractDomainName(href),
                    url: normalizeUrl(href),
                    discoveredFrom: sourceUrl,
                    context: selector,
                });
            }
        });
    });

    // Strategy 2: Look for brand mentions in text content
    const textContent = $('p, article, .about-us, .story').text();
    const brandPatterns = [
        /(?:inspired by|similar to|like|check out)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/g,
        /(?:brands like|other brands:|also try:)\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/gi,
    ];

    brandPatterns.forEach(pattern => {
        let match;
        while ((match = pattern.exec(textContent)) !== null) {
            const brandName = match[1].trim();
            if (brandName.length > 3 && brandName.length < 30) {
                candidates.push({
                    name: brandName,
                    url: '', // Will need to search for this
                    discoveredFrom: sourceUrl,
                    context: 'text-mention',
                });
            }
        }
    });

    // Strategy 3: Look for Instagram handles mentioned (DISABLED - too many false positives)
    // Most brand websites don't mention competitor Instagram handles
    // This strategy is better suited for manual curation or API-based approaches

    /*
    const instagramPattern = /@([a-zA-Z0-9._]{3,30})/g;
    let igMatch;
    while ((igMatch = instagramPattern.exec(textContent)) !== null) {
        const handle = igMatch[1];
        
        // Filter out common false positives
        if (
            handle.includes('instagram') || 
            handle.includes('follow') ||
            handle.includes('.jpg') ||
            handle.includes('.png') ||
            handle.includes('.webp') ||
            handle.match(/^\d+x$/) || // 2x, 3x, etc.
            handle.length < 4 ||
            handle.match(/^[0-9]+$/) // Only numbers
        ) {
            continue;
        }
        
        candidates.push({
            name: handle,
            url: `https://instagram.com/${handle}`,
            discoveredFrom: sourceUrl,
            context: 'instagram-mention',
        });
    }
    */

    return candidates;
}

function isFashionRelated(url: string, text: string): boolean {
    const fashionKeywords = [
        'wear', 'apparel', 'fashion', 'clothing', 'style', 'brand',
        'tee', 'shirt', 'denim', 'streetwear', 'outfit', 'wardrobe',
    ];

    const combined = (url + ' ' + text).toLowerCase();
    return fashionKeywords.some(keyword => combined.includes(keyword));
}

function extractDomainName(url: string): string {
    try {
        const domain = new URL(url).hostname.replace('www.', '');
        return domain.split('.')[0];
    } catch {
        return 'Unknown';
    }
}

function normalizeUrl(url: string): string {
    try {
        const parsed = new URL(url);
        return `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`.replace(/\/$/, '');
    } catch {
        return url;
    }
}

async function validateCandidate(candidate: BrandCandidate): Promise<boolean> {
    // Skip if no URL
    if (!candidate.url || candidate.url === '') return false;

    // Check if already in database
    const existing = await queryOne(
        'SELECT id FROM brands WHERE website_url ILIKE $1',
        [`%${new URL(candidate.url).hostname}%`]
    );

    if (existing) {
        console.log(`  ⏭️  Already exists: ${candidate.name}`);
        return false;
    }

    // Check if already in discovery queue
    const inQueue = await queryOne(
        'SELECT id FROM discovery_queue WHERE website_url ILIKE $1',
        [`%${new URL(candidate.url).hostname}%`]
    );

    if (inQueue) {
        console.log(`  ⏭️  Already in queue: ${candidate.name}`);
        return false;
    }

    // Basic validation: website must be reachable
    const html = await fetchWithRetry(candidate.url);
    if (!html) {
        console.log(`  ❌ Website unreachable: ${candidate.url}`);
        return false;
    }

    return true;
}

async function addToDiscoveryQueue(candidate: BrandCandidate) {
    try {
        await queryOne(
            `INSERT INTO discovery_queue (
        id, brand_name, website_url, discovered_via, 
        score, status, created_at
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, 5, 'pending', NOW()
      ) ON CONFLICT (website_url) DO NOTHING
      RETURNING id`,
            [candidate.name, candidate.url, `competitor-mining:${candidate.discoveredFrom}`]
        );
        console.log(`  ✅ Added to queue: ${candidate.name}`);
    } catch (error: any) {
        console.error(`  ❌ Error adding to queue: ${error.message}`);
    }
}

async function mineCompetitors() {
    console.log('🔍 Starting Competitor Mining Discovery\n');

    // Get active brands from database
    const brands = await queryMany(
        `SELECT id, name, website_url 
     FROM brands 
     WHERE is_active = true 
     ORDER BY total_clicks DESC 
     LIMIT 50`
    );

    console.log(`Found ${brands.length} brands to mine\n`);

    let totalCandidates = 0;
    let validCandidates = 0;

    for (const brand of brands) {
        console.log(`\n🔎 Mining: ${brand.name} (${brand.website_url})`);

        const html = await fetchWithRetry(brand.website_url);
        if (!html) {
            console.log(`  ⚠️  Could not fetch website`);
            continue;
        }

        const candidates = await extractBrandMentions(html, brand.website_url);
        console.log(`  Found ${candidates.length} potential brands`);
        totalCandidates += candidates.length;

        for (const candidate of candidates) {
            console.log(`  🔍 Validating: ${candidate.name} (${candidate.url})`);

            if (await validateCandidate(candidate)) {
                await addToDiscoveryQueue(candidate);
                validCandidates++;
            }

            // Rate limiting
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        // Delay between brands
        await new Promise(resolve => setTimeout(resolve, 3000));
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Competitor Mining Summary:');
    console.log(`   Brands mined: ${brands.length}`);
    console.log(`   Total mentions found: ${totalCandidates}`);
    console.log(`   Valid new brands: ${validCandidates}`);
    console.log('='.repeat(60));

    console.log('\n✅ Competitor mining complete!');
    process.exit(0);
}

// Run if executed directly
if (require.main === module) {
    mineCompetitors().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

export { mineCompetitors };
