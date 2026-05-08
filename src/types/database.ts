export interface Brand {
  id: string;
  name: string;
  slug: string;
  website_url: string;
  instagram_handle?: string;
  shopify_store: boolean;
  
  primary_category: string;
  price_band: '₹' | '₹₹' | '₹₹₹' | '₹₹₹₹';
  
  description?: string;
  logo_url?: string;
  brand_color?: string;
  
  discovered_via?: string;
  discovery_date: string;
  last_validated: string;
  is_active: boolean;
  
  instagram_native: boolean;
  meta_ads_active: boolean;
  drop_scarcity_language: boolean;
  influencer_driven: boolean;
  founder_led_branding: boolean;
  
  total_clicks: number;
  last_click_at?: string;
  
  created_at: string;
  updated_at: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  category: string;
  applicable_to?: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  display_order: number;
  created_at: string;
}

export interface BrandTag {
  brand_id: string;
  tag_id: string;
  created_at: string;
}

export interface Redirect {
  id: string;
  brand_id: string;
  user_fingerprint?: string;
  referrer?: string;
  user_agent?: string;
  clicked_at: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

export interface DiscoveryQueueItem {
  id: string;
  brand_name: string;
  website_url?: string;
  instagram_handle?: string;
  discovered_via?: string;
  score: number;
  meta_ads_active: boolean;
  shopify_backed: boolean;
  limited_drop_language: boolean;
  instagram_native: boolean;
  no_offline_stores: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'duplicate';
  reviewed_at?: string;
  created_at: string;
}

export interface BrandWithTags extends Brand {
  tags: Tag[];
}

export interface FilterState {
  categories: string[];
  priceBands: string[];
  tags: string[];
  search: string;
  sortBy: 'relevance' | 'popular' | 'new';
}
