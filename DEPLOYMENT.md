# Production Deployment Guide

## 1. Database Setup (Neon - Recommended)

### Why Neon?
- ✅ Serverless PostgreSQL (auto-scales)
- ✅ Free tier: 0.5 GB storage
- ✅ Built for Vercel
- ✅ Instant setup

### Setup Steps

1. **Create Neon Account**
   - Go to [neon.tech](https://neon.tech)
   - Sign up with GitHub
   - Create new project: "fashion-discovery"

2. **Get Connection String**
   ```
   postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/fashion_discovery?sslmode=require
   ```

3. **Run Migrations**
   ```bash
   # Install psql client
   brew install postgresql
   
   # Run migrations on Neon
   psql "postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/fashion_discovery?sslmode=require" \
     -f supabase/migrations/001_initial_schema.sql
   
   psql "postgresql://..." -f supabase/migrations/002_seed_data.sql
   psql "postgresql://..." -f supabase/migrations/003_increment_function.sql
   psql "postgresql://..." -f supabase/migrations/004_products_schema.sql
   ```

4. **Seed Brands**
   ```bash
   # Set environment variables
   export DB_HOST=ep-xxx.us-east-2.aws.neon.tech
   export DB_PORT=5432
   export DB_NAME=fashion_discovery
   export DB_USER=your_user
   export DB_PASSWORD=your_password
   
   # Run seeding
   npm run db:seed
   npm run scrape:products
   ```

---

## 2. Vercel Deployment

### Prerequisites
- GitHub repository
- Vercel account
- Neon database ready

### Deployment Steps

1. **Push to GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/yourusername/fashion-discovery.git
   git push -u origin main
   ```

2. **Connect to Vercel**
   - Go to [vercel.com](https://vercel.com)
   - Click "Import Project"
   - Select your GitHub repo
   - Click "Import"

3. **Configure Environment Variables**
   
   In Vercel dashboard → Settings → Environment Variables:
   
   ```
   DB_HOST=ep-xxx.us-east-2.aws.neon.tech
   DB_PORT=5432
   DB_NAME=fashion_discovery
   DB_USER=your_neon_user
   DB_PASSWORD=your_neon_password
   ```

4. **Deploy**
   - Click "Deploy"
   - Wait 2-3 minutes
   - Your app is live! 🎉

---

## 3. Automated Refresh Setup

### Option A: Vercel Cron (Recommended)

Already configured in `vercel.json`:
```json
{
  "crons": [
    {
      "path": "/api/cron/refresh-high",
      "schedule": "0 */12 * * *"
    }
  ]
}
```

**Create cron endpoints:**

`src/app/api/cron/refresh-high/route.ts`:
```typescript
import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export async function GET(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  try {
    // Run refresh script
    const { stdout } = await execAsync('npm run refresh:high');
    return NextResponse.json({ success: true, output: stdout });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
```

### Option B: GitHub Actions

Already configured in `.github/workflows/refresh-products.yml`

**Setup:**
1. Go to GitHub repo → Settings → Secrets
2. Add secrets:
   - `DB_HOST`
   - `DB_PORT`
   - `DB_NAME`
   - `DB_USER`
   - `DB_PASSWORD`
3. Workflows will run automatically

---

## 4. Alternative Databases

### Supabase (If you prefer)

**Pros:**
- Built-in auth
- Real-time subscriptions
- Free tier: 500 MB

**Setup:**
1. Create project at [supabase.com](https://supabase.com)
2. Get connection string
3. Run migrations via SQL editor
4. Update env vars

**Connection:**
```typescript
// Use Supabase client instead of pg
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);
```

### Railway

**Pros:**
- Simple setup
- $5/month
- Good for startups

**Setup:**
1. Go to [railway.app](https://railway.app)
2. Create PostgreSQL database
3. Get connection string
4. Deploy Next.js app

---

## 5. Migration Checklist

- [ ] Create Neon/Supabase account
- [ ] Get database connection string
- [ ] Run all 4 migrations
- [ ] Seed brands (`npm run db:seed`)
- [ ] Scrape initial products (`npm run scrape:products`)
- [ ] Push code to GitHub
- [ ] Deploy to Vercel
- [ ] Add environment variables in Vercel
- [ ] Test production deployment
- [ ] Set up cron jobs (Vercel or GitHub Actions)
- [ ] Monitor first refresh cycle

---

## 6. Cost Estimates

### Free Tier (Good for MVP)
- **Neon:** Free (0.5 GB)
- **Vercel:** Free (Hobby plan)
- **Total:** $0/month

### Paid Tier (For scale)
- **Neon Pro:** $19/month (3 GB storage)
- **Vercel Pro:** $20/month (better limits)
- **Total:** $39/month

### At 2,500 brands
- **Neon Scale:** $69/month (10 GB storage)
- **Vercel Pro:** $20/month
- **Total:** $89/month

---

## 7. Performance Optimization

### For Production:

1. **Add Redis Caching** (optional)
   - Use Upstash (free tier)
   - Cache product lists for 6 hours
   - Reduces DB queries by 80%

2. **Enable Connection Pooling**
   ```typescript
   const pool = new Pool({
     connectionString: process.env.DATABASE_URL,
     max: 20, // Max connections
     ssl: { rejectUnauthorized: false }
   });
   ```

3. **Add CDN for Images**
   - Use Vercel Image Optimization
   - Or Cloudinary (free tier)

---

## 8. Monitoring

### Vercel Analytics
- Free tier: 100k requests/month
- Track page views, API calls

### Database Monitoring
- Neon dashboard: Query performance
- Set up alerts for slow queries

### Error Tracking
- Use Sentry (free tier)
- Track scraping failures

---

## Quick Deploy Commands

```bash
# 1. Setup Neon database
# (Do this via web UI)

# 2. Run migrations
psql $DATABASE_URL -f supabase/migrations/001_initial_schema.sql
psql $DATABASE_URL -f supabase/migrations/002_seed_data.sql
psql $DATABASE_URL -f supabase/migrations/003_increment_function.sql
psql $DATABASE_URL -f supabase/migrations/004_products_schema.sql

# 3. Seed data
export DATABASE_URL="postgresql://..."
npm run db:seed
npm run scrape:products

# 4. Deploy to Vercel
vercel --prod

# 5. Set environment variables
vercel env add DB_HOST
vercel env add DB_PORT
vercel env add DB_NAME
vercel env add DB_USER
vercel env add DB_PASSWORD

# 6. Redeploy
vercel --prod
```

---

## Summary

✅ **Database:** Neon (free tier, serverless)  
✅ **Hosting:** Vercel (free tier)  
✅ **Cron Jobs:** Vercel Cron or GitHub Actions  
✅ **Total Cost:** $0 for MVP, $39-89/month at scale  
✅ **Setup Time:** ~30 minutes

**Next Step:** Create Neon account and get connection string!
