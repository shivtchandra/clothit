# Scheduled Brand Scraper

Automatically scrapes all brands and updates the database every 6 hours.

## Setup

### 1. Install Dependencies
Already installed (pg, https, fs are built-in Node modules)

### 2. Test the Scraper
```bash
node scripts/scheduled_scraper.js
```

This will:
- Scrape all 183 brands (182 Shopify + 1 Savana)
- Take ~6-7 minutes (2 second delay between brands)
- Update database with fresh products
- Log results to `logs/scraper.log`

### 3. Schedule with Cron

#### Option A: System Cron (Mac/Linux)
```bash
# Edit crontab
crontab -e

# Add this line (runs every 6 hours)
0 */6 * * * cd /Users/shivat/Downloads/Document/clothing && node scripts/scheduled_scraper.js >> logs/cron.log 2>&1
```

#### Option B: PM2 (Recommended for production)
```bash
# Install PM2
npm install -g pm2

# Start scraper with cron schedule
pm2 start scripts/scheduled_scraper.js --cron "0 */6 * * *" --name "brand-scraper"

# View logs
pm2 logs brand-scraper

# Stop
pm2 stop brand-scraper
```

#### Option C: Node-Cron (In-app scheduling)
Add to your Next.js app or create a separate service.

## Features

✅ **Rate Limiting**: 2-second delay between brands (respects Shopify limits)
✅ **Smart Updates**: Updates existing products, inserts new ones
✅ **Error Handling**: Continues on failures, logs errors
✅ **Progress Tracking**: Shows real-time progress
✅ **Logging**: Saves results to `logs/scraper.log`
✅ **Dual Support**: Handles both Shopify and Savana brands

## Expected Results

- **Duration**: ~6-7 minutes for all 183 brands
- **Success Rate**: 60-70% (due to rate limits on first run)
- **Products**: 5,000-10,000 products updated/inserted
- **Database**: All brands will have products after first run

## Monitoring

Check logs:
```bash
# View latest scraper run
tail -1 logs/scraper.log | jq

# View all runs today
grep $(date +%Y-%m-%d) logs/scraper.log | jq

# Count total runs
wc -l logs/scraper.log
```

## Troubleshooting

**Issue**: Too many rate limits (HTTP 429)
**Solution**: Increase `DELAY_BETWEEN_BRANDS` to 3000 or 5000

**Issue**: Database connection errors
**Solution**: Check PostgreSQL is running and credentials are correct

**Issue**: Scraper hangs
**Solution**: Reduce `PRODUCTS_PER_BRAND` from 50 to 25
