# Storage-Optimized Architecture

## Problem
Storing ALL products from 250+ brands = **25+ GB** database storage = **expensive**

## Solution: Hybrid Storage Strategy

### 📦 What We Store (Minimal)
- **Top 12 products per brand** (for preview cards)
- **Brand metadata** (name, category, tags, etc.)
- **Scraping jobs** (tracking)

**Total Storage:**
- 250 brands × 12 products = 3,000 products
- 3,000 products × 2 KB = **6 MB**
- With indexes: **~500 MB total**

### 🔄 What We Fetch Real-Time
- **Full product catalog** when user visits brand page
- **Cached for 6 hours** (in-memory or Redis)
- **Fallback to stored products** if fetch fails

---

## Architecture Flow

### 1. Homepage (Multi-Brand View)
```
User visits homepage
    ↓
Show top 12 products per brand (from DB)
    ↓
Fast load (~50ms)
```

**Storage:** 3,000 products (6 MB)

### 2. Brand Detail Page (Single Brand)
```
User clicks brand
    ↓
Check cache (6-hour TTL)
    ↓
If cached: Return instantly
    ↓
If not cached: Fetch from brand website (5-10s)
    ↓
Cache result + show to user
    ↓
Fallback to stored top 12 if fetch fails
```

**Storage:** 0 MB (real-time)  
**Cache:** In-memory (Vercel) or Redis (production)

---

## Storage Comparison

### Old Approach (Store Everything)
| Brands | Products | Storage | Cost/Month |
|--------|----------|---------|------------|
| 250 | 250,000 | 500 MB | $19 (Neon) |
| 2,500 | 2,500,000 | 5 GB | $69 (Neon) |

### New Approach (Store Top 12)
| Brands | Stored | Storage | Cost/Month |
|--------|--------|---------|------------|
| 250 | 3,000 | 6 MB | **$0 (Free tier)** |
| 2,500 | 30,000 | 60 MB | **$0 (Free tier)** |

**Savings: $19-69/month → $0**

---

## Performance

### Homepage
- **Load time:** 50ms (from DB)
- **Products shown:** 12 per brand
- **User experience:** Instant

### Brand Page (First Visit)
- **Load time:** 5-10 seconds (real-time fetch)
- **Products shown:** Full catalog (500-2,500)
- **User experience:** Loading indicator

### Brand Page (Cached)
- **Load time:** 50ms (from cache)
- **Products shown:** Full catalog
- **User experience:** Instant

---

## Caching Strategy

### Development (In-Memory)
```typescript
const cache = new Map<string, { data: any; expires: number }>();
```
- Simple, no setup
- Resets on server restart
- Good for testing

### Production (Redis - Recommended)
```typescript
import Redis from 'ioredis';
const redis = new Redis(process.env.REDIS_URL);

// Cache for 6 hours
await redis.setex(`brand_${brandId}`, 6 * 60 * 60, JSON.stringify(products));
```

**Use Upstash Redis:**
- Free tier: 10,000 commands/day
- Serverless (pay per use)
- Built for Vercel

---

## Database Schema (Optimized)

### What We Store

```sql
-- Brands table (250 brands × 1 KB = 250 KB)
CREATE TABLE brands (
  id UUID PRIMARY KEY,
  name VARCHAR(255),
  website_url TEXT,
  -- ... metadata
);

-- Top products only (3,000 products × 2 KB = 6 MB)
CREATE TABLE products (
  id UUID PRIMARY KEY,
  brand_id UUID REFERENCES brands(id),
  product_name VARCHAR(500),
  price DECIMAL(10, 2),
  primary_image_url TEXT,
  -- ... limited fields
);

-- Scraping jobs (tracking only)
CREATE TABLE scraping_jobs (
  id UUID PRIMARY KEY,
  brand_id UUID,
  status VARCHAR(50),
  products_found INTEGER,
  -- ... metadata
);
```

**Total: ~500 MB with indexes**

---

## Refresh Strategy

### Daily Refresh (Top Products Only)
```bash
npm run scrape:products
```

**What it does:**
1. Fetch full catalog from each brand
2. Sort by price (descending)
3. Store only top 12 products
4. Delete old products
5. Update last_fetched_at

**Time:** ~2 minutes for 250 brands  
**Storage:** Stays at 6 MB

### Real-Time Fetch (On-Demand)
```bash
GET /api/products?brand_id=xxx
```

**What it does:**
1. Check cache (6-hour TTL)
2. If not cached: Fetch from brand website
3. Cache result
4. Return to user

**Time:** 5-10 seconds first visit, instant after

---

## Cost Breakdown

### Free Tier (0-250 brands)
- **Database:** Neon Free (0.5 GB) = $0
- **Hosting:** Vercel Hobby = $0
- **Cache:** In-memory = $0
- **Total:** **$0/month**

### Paid Tier (250-2,500 brands)
- **Database:** Neon Free (60 MB) = $0
- **Hosting:** Vercel Pro = $20
- **Cache:** Upstash Free = $0
- **Total:** **$20/month**

### Scale Tier (2,500+ brands)
- **Database:** Neon Pro (1 GB) = $19
- **Hosting:** Vercel Pro = $20
- **Cache:** Upstash Pro = $10
- **Total:** **$49/month**

---

## Implementation

### 1. Scrape Top Products
```bash
npm run scrape:products
```

Stores top 12 products per brand (~6 MB total)

### 2. Real-Time API
```typescript
// Fetches full catalog on-demand
GET /api/products?brand_id=xxx
```

Returns 500-2,500 products (cached for 6 hours)

### 3. Homepage
```typescript
// Shows top 12 products per brand
GET /api/products
```

Returns from database (instant)

---

## Advantages

✅ **Minimal storage** (6 MB vs 5 GB)  
✅ **Free tier** ($0 vs $69/month)  
✅ **Always fresh** (real-time fetch)  
✅ **Fast homepage** (instant load)  
✅ **Scalable** (works for 10,000+ brands)  
✅ **Resilient** (fallback to cached)

---

## Trade-offs

⚠️ **First visit slower** (5-10s for brand page)  
✅ **Mitigated by:** Cache + loading indicator

⚠️ **Cache invalidation** (6-hour delay)  
✅ **Mitigated by:** Manual refresh button

⚠️ **Scraping load** (on-demand fetching)  
✅ **Mitigated by:** Rate limiting + caching

---

## Summary

**Old:** Store everything = 25 GB = $69/month  
**New:** Store top 12 + fetch on-demand = 6 MB = $0/month

**Result:** 99.9% storage reduction, $69/month savings, better UX
