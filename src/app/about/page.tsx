'use client';

export default function AboutPage() {
    return (
        <div className="min-h-screen py-16 px-4">
            <div className="max-w-4xl mx-auto">
                {/* Hero Section */}
                <div className="text-center mb-16">
                    <h1 className="text-hero mb-6">
                        Discover Fashion,<br />
                        <span className="text-accent-warm">Simplified</span>
                    </h1>
                    <p className="text-h3 text-text-muted max-w-2xl mx-auto">
                        Your gateway to India's most curated independent fashion brands
                    </p>
                </div>

                {/* Mission Section */}
                <div className="card-premium mb-12 p-8 md:p-12">
                    <h2 className="text-h2 mb-6">What We Do</h2>
                    <p className="text-body mb-4">
                        We aggregate products from <strong>183 independent Indian fashion brands</strong> into one seamless discovery platform. No more jumping between dozens of websites – find everything from streetwear to ethnic fusion in one place.
                    </p>
                    <p className="text-body">
                        Every product you see is <strong>live-fetched</strong> directly from brand stores, ensuring you always see the latest collections, accurate pricing, and real-time availability.
                    </p>
                </div>

                {/* Problem Section */}
                <div className="card-premium mb-12 p-8 md:p-12 bg-canvas-light">
                    <h2 className="text-h2 mb-6">The Problem We Solve</h2>
                    <div className="space-y-6">
                        <div>
                            <h3 className="text-h3 mb-2 text-accent-warm">Discovery Fatigue</h3>
                            <p className="text-body">
                                India's independent fashion scene is thriving, but fragmented. Finding the perfect piece means visiting countless websites, each with different interfaces, search systems, and checkout flows.
                            </p>
                        </div>
                        <div>
                            <h3 className="text-h3 mb-2 text-accent-warm">Hidden Gems</h3>
                            <p className="text-body">
                                Talented designers and emerging brands often go unnoticed because they lack the marketing budgets of big retailers. We give them equal visibility alongside established names.
                            </p>
                        </div>
                        <div>
                            <h3 className="text-h3 mb-2 text-accent-warm">Time Wasted</h3>
                            <p className="text-body">
                                Comparing prices, styles, and availability across multiple stores is exhausting. Our unified search and filtering saves you hours of browsing.
                            </p>
                        </div>
                    </div>
                </div>

                {/* How It Works */}
                <div className="card-premium mb-12 p-8 md:p-12">
                    <h2 className="text-h2 mb-6">How It Works</h2>
                    <div className="grid md:grid-cols-3 gap-8">
                        <div>
                            <div className="w-12 h-12 rounded-full bg-accent-warm/10 flex items-center justify-center mb-4">
                                <span className="text-h3 text-accent-warm">1</span>
                            </div>
                            <h3 className="text-h3 mb-2">Browse</h3>
                            <p className="text-body">
                                Explore products from 183 brands using our smart filters – by category, price, brand aesthetic, or subcategory.
                            </p>
                        </div>
                        <div>
                            <div className="w-12 h-12 rounded-full bg-accent-warm/10 flex items-center justify-center mb-4">
                                <span className="text-h3 text-accent-warm">2</span>
                            </div>
                            <h3 className="text-h3 mb-2">Discover</h3>
                            <p className="text-body">
                                Click any product to see live details, pricing, and availability fetched directly from the brand's store.
                            </p>
                        </div>
                        <div>
                            <div className="w-12 h-12 rounded-full bg-accent-warm/10 flex items-center justify-center mb-4">
                                <span className="text-h3 text-accent-warm">3</span>
                            </div>
                            <h3 className="text-h3 mb-2">Shop</h3>
                            <p className="text-body">
                                Purchase directly from the brand's website. We connect you, they handle the rest.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Stats Section */}
                <div className="grid md:grid-cols-3 gap-6 mb-12">
                    <div className="card-premium p-6 text-center">
                        <div className="text-display text-accent-warm mb-2">183</div>
                        <div className="text-small text-text-muted">Independent Brands</div>
                    </div>
                    <div className="card-premium p-6 text-center">
                        <div className="text-display text-accent-warm mb-2">10K+</div>
                        <div className="text-small text-text-muted">Products Catalogued</div>
                    </div>
                    <div className="card-premium p-6 text-center">
                        <div className="text-display text-accent-warm mb-2">27</div>
                        <div className="text-small text-text-muted">Subcategories</div>
                    </div>
                </div>

                {/* Vision Section */}
                <div className="card-premium p-8 md:p-12 bg-canvas-light">
                    <h2 className="text-h2 mb-6">Our Vision</h2>
                    <p className="text-body mb-4">
                        We believe independent fashion deserves a platform as sophisticated as the designs it showcases. By combining live data aggregation with thoughtful curation, we're building the definitive destination for discovering India's fashion future.
                    </p>
                    <p className="text-body">
                        This is just the beginning. We're constantly adding new brands, improving search, and building features that make fashion discovery delightful.
                    </p>
                </div>

                {/* CTA Section */}
                <div className="text-center mt-16">
                    <a
                        href="/shop"
                        className="btn-primary inline-block"
                    >
                        Start Exploring
                    </a>
                </div>
            </div>
        </div>
    );
}
