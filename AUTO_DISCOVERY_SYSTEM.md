# Part B: Complete Auto-Discovery System Design

## System Status

### ✅ Already Implemented
- [x] Basic discovery queue table
- [x] Brand scoring model (Meta Ads +3, Shopify +2, etc.)
- [x] Auto-approval for high-score brands (score >= 7)
- [x] Weekly discovery script structure
- [x] Deduplication via unique constraints

### ❌ Missing Components
- [ ] Meta Ad Library API integration
- [ ] Shopify detection automation
- [ ] Instagram → Website pivot
- [ ] Marketplace mining (Furrl, Shiprocket, LBB)
- [ ] Big-brand filtering
- [ ] Monthly re-validation
- [ ] Dead brand pruning

---

## Complete System Architecture

### 1. Meta Ad Library Discovery

**Implementation:**
```typescript
// Use Meta Ad Library API
async function discoverFromMetaAds() {
  const keywords = [
    'oversized t-shirt india',
    'streetwear india',
    'limited drop fashion',
    'office wear men india',
    'athleisure india',
    'ethnic fusion wear'
  ];
  
  for (const keyword of keywords) {
    // Search Meta Ad Library
    const ads = await searchMetaAds(keyword);
    
    for (const ad of ads) {
      // Extract brand info
      const brandName = extractBrandName(ad);
      const websiteUrl = extractWebsite(ad);
      const instagramHandle = extractInstagramHandle(ad);
      
      // Filter big brands
      if (isBigBrand(brandName)) continue;
      
      // Validate website exists
      if (!await validateWebsite(websiteUrl)) continue;
      
      // Check Shopify
      const isShopify = await detectShopify(websiteUrl);
      
      // Add to queue
      await addToDiscoveryQueue(brandName, websiteUrl, 'meta_ads', {
        meta_ads_active: true,
        shopify_backed: isShopify,
        instagram_native: true
      });
    }
  }
}
```

**Big-Brand Filtering:**
```typescript
const BIG_BRANDS = [
  'zara', 'h&m', 'nike', 'adidas', 'puma', 'reebok',
  'levis', 'tommy hilfiger', 'calvin klein', 'gap',
  'uniqlo', 'forever 21', 'mango', 'marks & spencer'
];

function isBigBrand(name: string): boolean {
  const normalized = name.toLowerCase();
  return BIG_BRANDS.some(big => normalized.includes(big));
}
```

---

### 2. Shopify Detection & Products.json

**Implementation:**
```typescript
async function detectShopify(websiteUrl: string): Promise<boolean> {
  try {
    // Method 1: Check /products.json
    const response = await fetch(`${websiteUrl}/products.json?limit=1`);
    if (response.ok) {
      const data = await response.json();
      return data.products && Array.isArray(data.products);
    }
    
    // Method 2: Check HTML for Shopify indicators
    const html = await fetch(websiteUrl).then(r => r.text());
    return html.includes('Shopify.theme') || 
           html.includes('cdn.shopify.com') ||
           html.includes('myshopify.com');
  } catch {
    return false;
  }
}

async function validateShopifyProducts(websiteUrl: string): Promise<number> {
  try {
    const response = await fetch(`${websiteUrl}/products.json?limit=250`);
    const data = await response.json();
    return data.products?.length || 0;
  } catch {
    return 0;
  }
}
```

---

### 3. Instagram → Website Pivot

**Implementation:**
```typescript
async function discoverFromInstagram() {
  const hashtags = [
    '#indianstreetwear',
    '#d2cindia',
    '#limiteddrop',
    '#oversizedfashion',
    '#indiebrands'
  ];
  
  for (const hashtag of hashtags) {
    // Get posts from hashtag (via Instagram Graph API)
    const posts = await getInstagramPosts(hashtag);
    
    for (const post of posts) {
      const handle = post.username;
      
      // Get profile info
      const profile = await getInstagramProfile(handle);
      
      // Extract website from bio
      const websiteUrl = extractWebsiteFromBio(profile.biography);
      if (!websiteUrl) continue;
      
      // Validate and add
      if (await validateWebsite(websiteUrl)) {
        const isShopify = await detectShopify(websiteUrl);
        
        await addToDiscoveryQueue(profile.name, websiteUrl, 'instagram', {
          instagram_native: true,
          shopify_backed: isShopify,
          no_offline_stores: true
        });
      }
    }
  }
}

function extractWebsiteFromBio(bio: string): string | null {
  // Extract URL from bio
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const match = bio.match(urlRegex);
  return match ? match[0] : null;
}
```

---

### 4. Marketplace Mining

**Implementation:**
```typescript
async function discoverFromMarketplaces() {
  // Furrl Discovery
  await discoverFromFurrl();
  
  // Shiprocket Discover
  await discoverFromShiprocket();
  
  // LBB (Little Black Book)
  await discoverFromLBB();
}

async function discoverFromFurrl() {
  // Scrape Furrl's brand directory
  const brands = await scrapeFurrlBrands();
  
  for (const brand of brands) {
    // Filter for online-only
    if (brand.hasOfflineStores) continue;
    
    // Validate website
    if (!await validateWebsite(brand.website)) continue;
    
    const isShopify = await detectShopify(brand.website);
    
    await addToDiscoveryQueue(brand.name, brand.website, 'marketplace_furrl', {
      instagram_native: brand.hasInstagram,
      shopify_backed: isShopify,
      no_offline_stores: true
    });
  }
}

async function discoverFromShiprocket() {
  // Similar to Furrl
  // Focus on D2C brands using Shiprocket
}

async function discoverFromLBB() {
  // Scrape LBB's fashion category
  // Filter for online-only brands
}
```

---

### 5. Validation Rules

**Website Validation:**
```typescript
async function validateWebsite(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { 
      method: 'HEAD',
      timeout: 5000 
    });
    
    // Must be accessible
    if (!response.ok) return false;
    
    // Must not be marketplace
    const marketplaces = ['myntra.com', 'ajio.com', 'amazon.in', 'flipkart.com'];
    if (marketplaces.some(m => url.includes(m))) return false;
    
    // Must have products
    const html = await fetch(url).then(r => r.text());
    const hasProducts = html.includes('product') || 
                       html.includes('shop') || 
                       html.includes('collection');
    
    return hasProducts;
  } catch {
    return false;
  }
}
```

**Deduplication:**
```typescript
async function deduplicateBrand(name: string, url: string): Promise<boolean> {
  // Check if already exists in brands table
  const existing = await queryOne(
    'SELECT id FROM brands WHERE name ILIKE $1 OR website_url = $2',
    [name, url]
  );
  
  if (existing) return false;
  
  // Check if in discovery queue
  const queued = await queryOne(
    'SELECT id FROM discovery_queue WHERE brand_name ILIKE $1 OR website_url = $2',
    [name, url]
  );
  
  return !queued;
}
```

---

### 6. Brand Scoring Model

**Current Implementation:**
```typescript
function calculateDiscoveryScore(signals: DiscoverySignals): number {
  let score = 0;
  
  if (signals.meta_ads_active) score += 3;      // Active Meta Ads
  if (signals.shopify_backed) score += 2;       // Shopify store
  if (signals.limited_drop_language) score += 2; // Limited drops
  if (signals.instagram_native) score += 2;     // Instagram-first
  if (signals.no_offline_stores) score += 1;    // Digital-only
  
  return score;
}

// Auto-approve threshold: score >= 7
// Example: Meta Ads (3) + Shopify (2) + Instagram (2) = 7 ✅
```

---

### 7. Weekly Refresh Workflow

**Implementation:**
```typescript
// Run every Sunday at 00:00
async function weeklyRefreshWorkflow() {
  console.log('🔄 Starting weekly refresh...\n');
  
  // 1. Discover new brands
  await discoverNewBrands();
  
  // 2. Validate existing brands
  await validateExistingBrands();
  
  // 3. Prune dead brands
  await pruneDeadBrands();
  
  // 4. Update product counts
  await updateProductCounts();
  
  // 5. Generate report
  await generateWeeklyReport();
}

async function discoverNewBrands() {
  await Promise.all([
    discoverFromMetaAds(),
    discoverFromInstagram(),
    discoverFromMarketplaces(),
    discoverFromShopify()
  ]);
  
  await autoApproveHighScoreBrands();
}

async function validateExistingBrands() {
  const brands = await queryMany(
    'SELECT * FROM brands WHERE is_active = true'
  );
  
  for (const brand of brands) {
    const isAlive = await validateWebsite(brand.website_url);
    
    if (!isAlive) {
      await query(
        'UPDATE brands SET is_active = false, deactivated_at = NOW() WHERE id = $1',
        [brand.id]
      );
      console.log(`❌ Deactivated: ${brand.name}`);
    }
  }
}

async function pruneDeadBrands() {
  // Remove brands inactive for 30+ days
  const result = await query(`
    DELETE FROM brands 
    WHERE is_active = false 
    AND deactivated_at < NOW() - INTERVAL '30 days'
    RETURNING name
  `);
  
  console.log(`🗑️  Pruned ${result.rowCount} dead brands`);
}
```

---

### 8. Monthly Re-validation

**Implementation:**
```typescript
// Run on 1st of every month
async function monthlyRevalidation() {
  console.log('🔍 Starting monthly re-validation...\n');
  
  const brands = await queryMany(
    'SELECT * FROM brands WHERE is_active = true'
  );
  
  for (const brand of brands) {
    // Re-check Shopify status
    const isShopify = await detectShopify(brand.website_url);
    if (isShopify !== brand.shopify_store) {
      await query(
        'UPDATE brands SET shopify_store = $1 WHERE id = $2',
        [isShopify, brand.id]
      );
      console.log(`Updated ${brand.name}: Shopify = ${isShopify}`);
    }
    
    // Re-check Meta Ads (via Meta Ad Library API)
    const hasMetaAds = await checkMetaAds(brand.name);
    if (hasMetaAds !== brand.meta_ads_active) {
      await query(
        'UPDATE brands SET meta_ads_active = $1 WHERE id = $2',
        [hasMetaAds, brand.id]
      );
      console.log(`Updated ${brand.name}: Meta Ads = ${hasMetaAds}`);
    }
    
    // Update last_validated
    await query(
      'UPDATE brands SET last_validated = NOW() WHERE id = $1',
      [brand.id]
    );
  }
  
  console.log('✅ Monthly re-validation complete!');
}
```

---

## Automation Schedule

### GitHub Actions / Vercel Cron

**`.github/workflows/brand-discovery.yml`:**
```yaml
name: Brand Discovery

on:
  schedule:
    # Weekly discovery: Every Sunday at 00:00 UTC
    - cron: '0 0 * * 0'
    
    # Monthly revalidation: 1st of month at 00:00 UTC
    - cron: '0 0 1 * *'
  
  workflow_dispatch:

jobs:
  weekly-discovery:
    if: github.event.schedule == '0 0 * * 0'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run discovery:weekly
        env:
          DB_HOST: ${{ secrets.DB_HOST }}
          DB_PASSWORD: ${{ secrets.DB_PASSWORD }}
  
  monthly-revalidation:
    if: github.event.schedule == '0 0 1 * *'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run discovery:revalidate
        env:
          DB_HOST: ${{ secrets.DB_HOST }}
          DB_PASSWORD: ${{ secrets.DB_PASSWORD }}
```

---

## Summary

### ✅ Implemented
- Brand scoring model
- Auto-approval system
- Basic discovery structure
- Deduplication logic

### 🔄 Needs Implementation
- Meta Ad Library API integration
- Instagram Graph API integration
- Marketplace scraping (Furrl, Shiprocket, LBB)
- Monthly re-validation
- Dead brand pruning
- Automated workflows

### 📊 Expected Results
- **Weekly:** 10-20 new brands discovered
- **Monthly:** 100% brand validation
- **Quarterly:** 50-100 new brands added
- **Auto-approval rate:** 60-70% (score >= 7)

### 🚀 Next Steps
1. Set up Meta Ad Library API access
2. Set up Instagram Graph API access
3. Implement marketplace scrapers
4. Deploy GitHub Actions workflows
5. Monitor discovery queue weekly
