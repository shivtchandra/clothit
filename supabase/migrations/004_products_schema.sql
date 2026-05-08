-- Add product tables

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  
  -- Product identifiers
  product_id VARCHAR(255) NOT NULL,
  product_name VARCHAR(500) NOT NULL,
  slug VARCHAR(500) NOT NULL,
  
  -- Pricing
  price DECIMAL(10, 2) NOT NULL,
  compare_at_price DECIMAL(10, 2),
  currency VARCHAR(3) DEFAULT 'INR',
  
  -- Content
  description TEXT,
  primary_image_url TEXT NOT NULL,
  product_page_url TEXT NOT NULL,
  
  -- Availability
  in_stock BOOLEAN DEFAULT true,
  available_sizes TEXT[],
  available_colors TEXT[],
  
  -- Metadata
  category VARCHAR(100),
  tags TEXT[],
  
  -- Scraping metadata
  source_type VARCHAR(50),
  last_fetched_at TIMESTAMP DEFAULT NOW(),
  fetch_error TEXT,
  is_stale BOOLEAN DEFAULT false,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(brand_id, product_id)
);

CREATE TABLE product_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE product_variants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  
  variant_id VARCHAR(255) NOT NULL,
  variant_name VARCHAR(255),
  
  size VARCHAR(50),
  color VARCHAR(50),
  
  price DECIMAL(10, 2),
  compare_at_price DECIMAL(10, 2),
  
  in_stock BOOLEAN DEFAULT true,
  inventory_quantity INTEGER,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(product_id, variant_id)
);

CREATE TABLE scraping_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID REFERENCES brands(id) ON DELETE CASCADE,
  
  status VARCHAR(50) DEFAULT 'pending',
  job_type VARCHAR(50),
  
  products_found INTEGER DEFAULT 0,
  products_updated INTEGER DEFAULT 0,
  products_added INTEGER DEFAULT 0,
  
  error_message TEXT,
  
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_products_brand ON products(brand_id);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_price ON products(price);
CREATE INDEX idx_products_in_stock ON products(in_stock);
CREATE INDEX idx_products_last_fetched ON products(last_fetched_at);
CREATE INDEX idx_products_stale ON products(is_stale);

CREATE INDEX idx_product_images_product ON product_images(product_id);

CREATE INDEX idx_variants_product ON product_variants(product_id);
CREATE INDEX idx_variants_in_stock ON product_variants(in_stock);

CREATE INDEX idx_scraping_jobs_brand ON scraping_jobs(brand_id);
CREATE INDEX idx_scraping_jobs_status ON scraping_jobs(status);
CREATE INDEX idx_scraping_jobs_created ON scraping_jobs(created_at DESC);

-- RLS Policies
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE scraping_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access for products" ON products FOR SELECT USING (in_stock = true AND is_stale = false);
CREATE POLICY "Public read access for product_images" ON product_images FOR SELECT USING (true);
CREATE POLICY "Public read access for product_variants" ON product_variants FOR SELECT USING (true);
CREATE POLICY "Public read access for scraping_jobs" ON scraping_jobs FOR SELECT USING (true);
