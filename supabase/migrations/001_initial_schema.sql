-- Fashion Brand Discovery Platform - Initial Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Categories table
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Brands table
CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL UNIQUE,
  slug VARCHAR(255) NOT NULL UNIQUE,
  website_url TEXT NOT NULL,
  instagram_handle VARCHAR(255),
  shopify_store BOOLEAN DEFAULT false,
  
  -- Primary classification
  primary_category VARCHAR(50) NOT NULL,
  price_band VARCHAR(10) NOT NULL,
  
  -- Metadata
  description TEXT,
  logo_url TEXT,
  brand_color VARCHAR(7),
  
  -- Discovery metadata
  discovered_via VARCHAR(50),
  discovery_date TIMESTAMP DEFAULT NOW(),
  last_validated TIMESTAMP DEFAULT NOW(),
  is_active BOOLEAN DEFAULT true,
  
  -- Internal signals (for ranking)
  instagram_native BOOLEAN DEFAULT false,
  meta_ads_active BOOLEAN DEFAULT false,
  drop_scarcity_language BOOLEAN DEFAULT false,
  influencer_driven BOOLEAN DEFAULT false,
  founder_led_branding BOOLEAN DEFAULT false,
  
  -- Analytics
  total_clicks INTEGER DEFAULT 0,
  last_click_at TIMESTAMP,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Tags table
CREATE TABLE tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  applicable_to VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(slug, category)
);

-- Brand tags junction table
CREATE TABLE brand_tags (
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (brand_id, tag_id)
);

-- Redirects tracking table
CREATE TABLE redirects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  user_fingerprint VARCHAR(255),
  referrer TEXT,
  user_agent TEXT,
  clicked_at TIMESTAMP DEFAULT NOW(),
  
  -- UTM tracking
  utm_source VARCHAR(100),
  utm_medium VARCHAR(100),
  utm_campaign VARCHAR(100)
);

-- Discovery queue table
CREATE TABLE discovery_queue (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_name VARCHAR(255) NOT NULL,
  website_url TEXT,
  instagram_handle VARCHAR(255),
  discovered_via VARCHAR(100),
  
  -- Scoring
  score INTEGER DEFAULT 0,
  meta_ads_active BOOLEAN DEFAULT false,
  shopify_backed BOOLEAN DEFAULT false,
  limited_drop_language BOOLEAN DEFAULT false,
  instagram_native BOOLEAN DEFAULT false,
  no_offline_stores BOOLEAN DEFAULT false,
  
  -- Status
  status VARCHAR(50) DEFAULT 'pending',
  reviewed_at TIMESTAMP,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_brands_category ON brands(primary_category);
CREATE INDEX idx_brands_price_band ON brands(price_band);
CREATE INDEX idx_brands_slug ON brands(slug);
CREATE INDEX idx_brands_active ON brands(is_active);
CREATE INDEX idx_tags_category ON tags(category);
CREATE INDEX idx_tags_applicable ON tags(applicable_to);
CREATE INDEX idx_brand_tags_brand ON brand_tags(brand_id);
CREATE INDEX idx_brand_tags_tag ON brand_tags(tag_id);
CREATE INDEX idx_redirects_brand ON redirects(brand_id);
CREATE INDEX idx_redirects_clicked_at ON redirects(clicked_at);
CREATE INDEX idx_discovery_status ON discovery_queue(status);
CREATE INDEX idx_discovery_score ON discovery_queue(score DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE brand_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE discovery_queue ENABLE ROW LEVEL SECURITY;

-- Public read access policies
CREATE POLICY "Public read access for categories" ON categories FOR SELECT USING (true);
CREATE POLICY "Public read access for brands" ON brands FOR SELECT USING (is_active = true);
CREATE POLICY "Public read access for tags" ON tags FOR SELECT USING (true);
CREATE POLICY "Public read access for brand_tags" ON brand_tags FOR SELECT USING (true);

-- Public insert for redirects (tracking)
CREATE POLICY "Public insert access for redirects" ON redirects FOR INSERT WITH CHECK (true);

-- Discovery queue - admin only (you can add auth later)
CREATE POLICY "Public read access for discovery_queue" ON discovery_queue FOR SELECT USING (true);
