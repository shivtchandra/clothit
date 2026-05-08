export interface Product {
    id?: string;
    brand_id: string;
    product_id: string;
    product_name: string;
    slug: string;
    price: number;
    compare_at_price?: number | null;
    currency: string;
    description?: string;
    primary_image_url: string;
    product_page_url: string;
    in_stock: boolean;
    available_sizes?: string[];
    available_colors?: string[];
    category?: string;
    tags?: string[];
    source_type: 'shopify' | 'schema_org' | 'sitemap' | 'headless';
    last_fetched_at: Date;
    fetch_error?: string;
    is_stale: boolean;
    created_at?: Date;
    updated_at?: Date;
}

export interface ProductImage {
    id?: string;
    product_id: string;
    image_url: string;
    display_order: number;
    created_at?: Date;
}

export interface ProductVariant {
    id?: string;
    product_id: string;
    variant_id: string;
    variant_name?: string;
    size?: string;
    color?: string;
    price?: number;
    compare_at_price?: number | null;
    in_stock: boolean;
    inventory_quantity?: number;
    created_at?: Date;
    updated_at?: Date;
}

export interface ScrapingJob {
    id?: string;
    brand_id: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    job_type: 'full_refresh' | 'incremental' | 'discovery';
    products_found: number;
    products_updated: number;
    products_added: number;
    error_message?: string;
    started_at?: Date;
    completed_at?: Date;
    created_at?: Date;
}

// Shopify API types
export interface ShopifyProduct {
    id: number;
    title: string;
    handle: string;
    body_html: string;
    vendor: string;
    product_type: string;
    tags: string[];
    variants: ShopifyVariant[];
    images: ShopifyImage[];
}

export interface ShopifyVariant {
    id: number;
    title: string;
    price: string;
    compare_at_price: string | null;
    available: boolean;
    option1: string | null;
    option2: string | null;
    option3: string | null;
    inventory_quantity: number;
}

export interface ShopifyImage {
    id: number;
    src: string;
    position: number;
}

export interface ShopifyProductsResponse {
    products: ShopifyProduct[];
}
