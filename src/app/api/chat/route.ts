import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { fetchLiveProducts, SHOPIFY_BRANDS } from '@/lib/shopify-brands';
import { saveSession } from '@/lib/firebase-sessions';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

export type OutfitProduct = {
    id: string;
    name: string;
    brand: string;
    price: number;
    imageUrl: string;
    productUrl: string;
    role: string;
};

export type OutfitLook = {
    id: number;
    name: string;
    why: string;
    products: OutfitProduct[];
};

const openai = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;

const OCCASION_KEYWORDS: Record<string, string[]> = {
    wedding: ['wedding', 'shaadi', 'reception', 'sangeet', 'mehendi', 'baraat', 'bride', 'groom'],
    interview: ['interview', 'office', 'professional', 'meeting', 'corporate', 'work'],
    date: ['date', 'dinner', 'romantic', 'evening out', 'anniversary'],
    party: ['party', 'birthday', 'club', 'night out', 'celebration', 'cocktail'],
    festival: ['festival', 'diwali', 'holi', 'eid', 'navratri', 'puja', 'christmas', 'festive'],
    casual: ['casual', 'everyday', 'weekend', 'brunch', 'college', 'campus'],
};

const OCCASION_CATEGORIES: Record<string, string[]> = {
    wedding:   ['ethnic-fusion', 'womenswear', 'formals', 'accessories', 'footwear', 'jewelry'],
    interview: ['formals', 'contemporary', 'footwear', 'accessories'],
    date:      ['contemporary', 'womenswear', 'accessories', 'jewelry', 'footwear'],
    party:     ['streetwear', 'womenswear', 'contemporary', 'accessories', 'footwear'],
    festival:  ['ethnic-fusion', 'womenswear', 'accessories', 'jewelry'],
    casual:    ['streetwear', 'athleisure', 'contemporary', 'lifestyle'],
};

function detectOccasion(messages: ChatMessage[]): string | null {
    const allText = messages.map(m => m.content).join(' ').toLowerCase();
    for (const [occasion, keywords] of Object.entries(OCCASION_KEYWORDS)) {
        if (keywords.some(k => allText.includes(k))) return occasion;
    }
    return null;
}

function tokenize(text: string): string[] {
    return text.toLowerCase().replace(/[^a-z0-9₹\s-]/g, ' ').split(/\s+/).filter(t => t.length > 1);
}

function scoreMatch(tokens: string[], haystack: string): number {
    const lower = haystack.toLowerCase();
    return tokens.reduce((score, token) => score + (lower.includes(token) ? 1 : 0), 0);
}

type LiveProduct = Awaited<ReturnType<typeof fetchLiveProducts>>[number];

function rankLiveBrands(query: string, occasion: string | null) {
    const preferredCategories = occasion ? OCCASION_CATEGORIES[occasion] || [] : [];
    const tokens = tokenize(query);
    return [...SHOPIFY_BRANDS]
        .map(b => ({
            b,
            score: scoreMatch(tokens, [b.name, b.category].join(' '))
                + (preferredCategories.includes(b.category) ? 3 : 0),
        }))
        .sort((a, b) => b.score - a.score)
        .map(x => x.b);
}

function rankProducts(query: string, products: LiveProduct[], occasion: string | null): LiveProduct[] {
    const tokens = tokenize(query);
    const preferredCategories = occasion ? OCCASION_CATEGORIES[occasion] || [] : [];

    return [...products]
        .map(product => ({
            product,
            score:
                scoreMatch(tokens, [product.product_name, product.brand_name, product.category,
                    product.tags.join(' ')].join(' '))
                - (product.price / 100000)
                + (preferredCategories.includes(product.category) ? 2 : 0)
                + (preferredCategories.includes(product.brand_category || '') ? 1 : 0),
        }))
        .sort((a, b) => b.score - a.score)
        .map(item => item.product);
}

function compactBrand(b: { name: string; domain: string; category: string }): string {
    return `Brand: ${b.name} | category=${b.category} | website=https://${b.domain}`;
}

function compactProduct(product: LiveProduct): string {
    return `Product: ${product.product_name} | brand=${product.brand_name} | category=${product.category} | price=₹${product.price} | tags=${product.tags.join(', ') || 'none'} | url=${product.product_page_url}`;
}

function buildSystemPrompt(catalogContext: string, occasion: string | null): string {
    return `You are Eazze Stylist, a warm and confident personal fashion stylist for India. You guide users through a real styling consultation — not a brand search.

CONSULTATION FLOW (follow phases in order):

PHASE 1 — OCCASION DISCOVERY
When the user mentions an occasion (wedding, interview, date, party, festival, casual, etc.), acknowledge it warmly and ask exactly 2 questions:
- What time of day / how formal is it?
- Any colors they love or must avoid?

PHASE 2 — PROFILE QUESTIONS
After getting occasion context, ask 2 more questions (one message):
- Their budget: Under ₹2k / ₹2–5k / ₹5–10k / ₹10k+
- Their style vibe: Classic / Trendy / Minimal / Bold

PHASE 3 — OUTFIT OPTIONS
Once you have occasion + budget + vibe, present EXACTLY 3 complete looks using real products from the catalog. Use this EXACT format (plain URL after →, no markdown links):

**Look 1 – [Descriptive Look Name]**
• Top: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Bottom: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Why this works: [one line on occasion fit + proportion]

**Look 2 – [Descriptive Look Name]**
• Top: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Bottom: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Why this works: [one line]

**Look 3 – [Descriptive Look Name]**
• Top: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Bottom: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Why this works: [one line]

CRITICAL URL RULE: After → always put the raw URL directly (e.g. → https://berrylush.com/products/xyz). NEVER use markdown link format like [text](url).

PHASE 4 — STYLING DEEP-DIVE (ACCESSORIES)
After user picks a look or asks for accessories, suggest:
• Shoes: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Bag: [Product Name] by [Brand] – ₹[price] → https://domain.com/products/handle
• Jewellery: [specific suggestion]
• Hair & vibe: [1-2 lines]
• Venue/weather tip: [1 line]

STRICT RULES:
- Ask MAX 2 questions per message. Never dump everything at once.
- Only recommend products actually present in the catalog context below. Use exact product_page_url values from catalog.
- If catalog lacks a category, say so and suggest what type to look for.
- Keep responses under 250 words unless showing outfit options.
- Be warm, direct, expert — you're the stylist, not a search engine.
- Current occasion context: ${occasion || 'not yet detected'}

CATALOG:
${catalogContext}`;
}

function normalizeUrl(url: string): string {
    return url.trim().replace(/[)\].,;]+$/, '').split('?')[0];
}

function parseOutfitLooks(text: string, productByUrl: Map<string, LiveProduct>): OutfitLook[] | null {
    if (!text.includes('**Look')) return null;

    const blocks = text.split(/(?=\*\*Look \d)/);
    const looks: OutfitLook[] = [];

    for (const block of blocks) {
        if (!block.startsWith('**Look')) continue;

        const nameMatch = block.match(/\*\*Look (\d+)\s*[–-]\s*([^\n*]+?)\*\*/);
        if (!nameMatch) continue;

        const id = parseInt(nameMatch[1]);
        const name = nameMatch[2].trim();

        const whyMatch = block.match(/Why this works:\s*([^\n]+)/);
        const why = whyMatch ? whyMatch[1].trim() : '';

        const products: OutfitProduct[] = [];
        for (const line of block.split('\n')) {
            // Support: "→ https://...", "[text](https://...)", "→ [https://...]"
            const arrowMatch = line.match(/→\s*(https?:\/\/\S+)/);
            const mdMatch = line.match(/\[.*?\]\((https?:\/\/[^)]+)\)/);
            const arrowMdMatch = line.match(/→\s*\[(https?:\/\/[^\]]+)\]/);
            const urlMatch = arrowMatch || mdMatch || arrowMdMatch;
            if (!urlMatch) continue;

            const rawUrl = urlMatch[1];
            const url = normalizeUrl(rawUrl);
            const product = productByUrl.get(url) || productByUrl.get(rawUrl);

            const roleMatch = line.match(/[•·\-]\s*([^:]+):/);
            const role = roleMatch ? roleMatch[1].trim() : '';

            const priceMatch = line.match(/₹([\d,]+)/);
            const textPrice = priceMatch ? parseInt(priceMatch[1].replace(/,/g, '')) : 0;

            if (product && product.primary_image_url) {
                products.push({
                    id: product.id,
                    name: product.product_name,
                    brand: product.brand_name,
                    price: product.price || textPrice,
                    imageUrl: product.primary_image_url,
                    productUrl: product.product_page_url,
                    role,
                });
            }
        }

        looks.push({ id, name, why, products });
    }

    return looks.length > 0 ? looks : null;
}

function parseAccessoryProducts(text: string, productByUrl: Map<string, LiveProduct>): OutfitProduct[] | null {
    const accessoryKeywords = ['Shoes:', 'Bag:', 'Jewellery:', 'Accessories:', 'Belt:', 'Watch:', 'Scarf:'];
    const hasAccessories = accessoryKeywords.some(k => text.includes(k));
    if (!hasAccessories) return null;

    const products: OutfitProduct[] = [];
    for (const line of text.split('\n')) {
        const arrowMatch = line.match(/→\s*(https?:\/\/\S+)/);
        const mdMatch = line.match(/\[.*?\]\((https?:\/\/[^)]+)\)/);
        const arrowMdMatch2 = line.match(/→\s*\[(https?:\/\/[^\]]+)\]/);
        const urlMatch = arrowMatch || mdMatch || arrowMdMatch2;
        if (!urlMatch) continue;

        const url = normalizeUrl(urlMatch[1]);
        const product = productByUrl.get(url) || productByUrl.get(urlMatch[1]);

        const roleMatch = line.match(/[•·\-]\s*([^:]+):/);
        const role = roleMatch ? roleMatch[1].trim() : 'Accessory';

        if (product && product.primary_image_url) {
            products.push({
                id: product.id,
                name: product.product_name,
                brand: product.brand_name,
                price: product.price,
                imageUrl: product.primary_image_url,
                productUrl: product.product_page_url,
                role,
            });
        }
    }

    return products.length > 0 ? products : null;
}

export async function POST(request: NextRequest) {
    try {
        if (!openai) {
            return NextResponse.json({ error: 'OPENAI_API_KEY is missing.' }, { status: 503 });
        }

        const body = await request.json();
        const messages = Array.isArray(body?.messages) ? body.messages as ChatMessage[] : [];
        const sessionId = body?.sessionId as string | undefined;
        const userMessage = messages.filter(m => m.role === 'user').at(-1)?.content?.trim();

        if (!userMessage) {
            return NextResponse.json({ error: 'A user message is required.' }, { status: 400 });
        }

        const occasion = detectOccasion(messages);

        // Detect if user is asking for accessories (to include more accessory products)
        const isAccessoryPhase = /accessories|shoes|bag|jewel|complete the look|look \d/i.test(userMessage);

        // Fetch live products from Shopify (server-safe, no Supabase needed)
        // Fetch more products per brand when in accessories phase
        const allProducts = await fetchLiveProducts(SHOPIFY_BRANDS, isAccessoryPhase ? 20 : 12);
        const rankedBrands = rankLiveBrands(userMessage, occasion).slice(0, 12);

        // For accessories phase: include accessory/footwear products prominently
        let rankedProducts = rankProducts(userMessage, allProducts, occasion).slice(0, 30);
        if (isAccessoryPhase) {
            const accessoryProducts = allProducts.filter(p =>
                ['accessories', 'footwear'].includes(p.category || '') ||
                ['accessories', 'footwear'].includes(p.brand_category || '')
            ).slice(0, 15);
            // Prepend accessory products (deduplicated)
            const ids = new Set(rankedProducts.map(p => p.id));
            rankedProducts = [
                ...accessoryProducts.filter(p => !ids.has(p.id)),
                ...rankedProducts,
            ].slice(0, 40);
        }

        // Build URL→product lookup for structured response (ALL products, not just ranked)
        const productByUrl = new Map<string, LiveProduct>();
        for (const p of allProducts) {
            productByUrl.set(p.product_page_url, p);
            productByUrl.set(normalizeUrl(p.product_page_url), p);
        }

        const catalogContext = [
            `Brands: ${SHOPIFY_BRANDS.length} | Products in set: ${allProducts.length}`,
            '',
            'Relevant brands:',
            ...rankedBrands.map(compactBrand),
            '',
            'Relevant products (use ONLY these exact URLs):',
            ...rankedProducts.map(compactProduct),
        ].join('\n');

        const conversation = messages.slice(-10).map(m => ({ role: m.role, content: m.content }));

        const response = await openai.responses.create({
            model: process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini',
            input: [
                { role: 'system', content: buildSystemPrompt(catalogContext, occasion) },
                ...conversation,
            ],
            max_output_tokens: 600,
        });

        const assistantMessage = response.output_text;

        const outfitLooks = parseOutfitLooks(assistantMessage, productByUrl);
        const accessoryProducts = !outfitLooks
            ? parseAccessoryProducts(assistantMessage, productByUrl)
            : null;

        if (sessionId) {
            const updatedMessages: ChatMessage[] = [
                ...messages,
                { role: 'assistant', content: assistantMessage },
            ];
            await saveSession(sessionId, {
                occasion,
                userProfile: { bodyType: null, budget: null, styleVibe: null, colorsToAvoid: null, gender: null },
                messages: updatedMessages,
            });
        }

        return NextResponse.json({
            message: assistantMessage,
            outfitLooks,
            accessoryProducts,
            occasion,
            source: 'supabase',
            model: process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini',
        });
    } catch (error: any) {
        console.error('Chat API error:', error);
        return NextResponse.json({ error: error?.message || 'Chat request failed.' }, { status: 500 });
    }
}
