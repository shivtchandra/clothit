'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { Send, X, RotateCcw, Sparkles, ExternalLink, ShoppingBag } from 'lucide-react';
import type { OutfitLook, OutfitProduct } from '@/app/api/chat/route';

// ─── Types ───────────────────────────────────────────────────────────────────

type ChatMessage = {
    role: 'user' | 'assistant';
    content: string;
    outfitLooks?: OutfitLook[];
    accessoryProducts?: OutfitProduct[];
};

// ─── Constants ───────────────────────────────────────────────────────────────

const STARTER_PROMPTS = [
    'I have a wedding to attend',
    'Job interview — need to look sharp',
    'Date night outfit help',
    'Festival / Diwali look',
    'Refresh my everyday wardrobe',
];

const QUICK_CHIPS: Record<string, string[]> = {
    budget: ['Under ₹2k', '₹2–5k', '₹5–10k', '₹10k+'],
    vibe: ['Classic', 'Trendy', 'Minimal', 'Bold', 'Soft & feminine'],
    timing: ['Daytime', 'Evening', 'Full day'],
    gender: ['Women', 'Men', 'Unisex'],
};

const WELCOME = "Hi! I'm your personal stylist 👋\n\nTell me the occasion — wedding, job interview, date night, festival — and I'll curate complete looks just for you.";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getSessionId(): string {
    if (typeof window === 'undefined') return '';
    let id = localStorage.getItem('eazze_stylist_session');
    if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('eazze_stylist_session', id);
    }
    return id;
}

function detectChipContext(messages: ChatMessage[]): keyof typeof QUICK_CHIPS | null {
    const last = messages.at(-1);
    if (!last || last.role !== 'assistant') return null;

    // Look at only the last 300 chars — what is actually being asked right now
    const full = last.content.toLowerCase();
    const tail = full.slice(-300);

    // Vibe check first — if the current question mentions vibe/style, show vibe chips
    if (tail.includes('vibe') || tail.includes('classic') || tail.includes('trendy') || tail.includes('minimal') || tail.includes('bold')) return 'vibe';
    // Budget — only if the question is actually asking about budget
    if (tail.includes('budget') && (tail.includes('under') || tail.includes('₹2k') || tail.includes('₹5k') || tail.includes('₹10k'))) return 'budget';
    // Timing
    if (tail.includes('time of day') || tail.includes('daytime') || tail.includes('evening') || tail.includes('morning')) return 'timing';
    // Gender
    if (tail.includes('shopping for') || (tail.includes('women') && tail.includes('men'))) return 'gender';

    // Fallback: scan full message but vibe takes priority over budget
    if (full.includes('vibe') || full.includes('style vibe')) return 'vibe';
    if (full.includes('budget') && !full.includes('with a budget')) return 'budget';
    return null;
}

/** Strip the "Look N – Name" blocks from the raw text so we don't duplicate them */
function stripLookBlocks(text: string): string {
    return text.replace(/\*\*Look \d+\s*[–-][^*]+\*\*[\s\S]*?(?=\*\*Look \d|$)/g, '').trim();
}

/** Strip accessory lines so they're not duplicated in text + cards */
function stripAccessoryLines(text: string): string {
    return text
        .split('\n')
        .filter(line => {
            // Strip any line that has a product URL (arrow or markdown format)
            const hasUrl = /→\s*https?:\/\//.test(line) || /\[.*?\]\(https?:\/\//.test(line) || /→\s*\[https?:/.test(line);
            const isProductLine = /[•·\-]\s*(Shoes|Bag|Jewellery|Accessories|Belt|Watch|Scarf|Top|Bottom|Dress|Skirt|Shirt|Pants):/i.test(line);
            return !(hasUrl || isProductLine);
        })
        .join('\n')
        .trim();
}

function renderText(text: string) {
    return text.split('\n').map((line, i) => {
        if (!line.trim()) return null;

        // Strip lines that are just product links (accessory/look lines) — they show as cards
        if (/→\s*https?:\/\//.test(line) || /\[.*?\]\(https?:\/\//.test(line)) return null;

        const boldParsed = line.split(/\*\*([^*]+)\*\*/g).map((part, j) =>
            j % 2 === 1 ? <strong key={j}>{part}</strong> : part
        );
        return <p key={i} className="mt-1 leading-relaxed">{boldParsed}</p>;
    });
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function TypingDots() {
    return (
        <div className="flex items-center gap-1 py-0.5">
            {[0, 150, 300].map(delay => (
                <span key={delay} className="w-2 h-2 bg-black/25 rounded-full animate-bounce"
                    style={{ animationDelay: `${delay}ms` }} />
            ))}
        </div>
    );
}

function ProductCard({ product }: { product: OutfitProduct }) {
    return (
        <a
            href={product.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group block border border-black/10 bg-white hover:border-black transition-colors overflow-hidden"
        >
            {/* Image */}
            <div className="relative aspect-[3/4] bg-[#F7F7F5] overflow-hidden">
                {product.imageUrl ? (
                    <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center">
                        <ShoppingBag className="h-8 w-8 text-black/20" />
                    </div>
                )}
                {/* Role badge */}
                {product.role && (
                    <span className="absolute top-2 left-2 bg-white border border-black/10 px-1.5 py-0.5 text-[9px] uppercase tracking-widest text-black/60">
                        {product.role}
                    </span>
                )}
                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors flex items-end justify-end p-2">
                    <ExternalLink className="h-3.5 w-3.5 text-black/0 group-hover:text-black/50 transition-colors" />
                </div>
            </div>
            {/* Info */}
            <div className="p-2.5">
                <p className="text-[10px] text-black/40 uppercase tracking-widest mb-0.5">{product.brand}</p>
                <p className="text-[12px] font-medium text-black leading-snug line-clamp-2">{product.name}</p>
                <p className="mt-1.5 text-[13px] font-bold text-black">
                    ₹{product.price.toLocaleString('en-IN')}
                </p>
            </div>
        </a>
    );
}

function LookCard({
    look,
    onSelectLook,
}: {
    look: OutfitLook;
    onSelectLook: (look: OutfitLook) => void;
}) {
    return (
        <div className="border border-black/12 bg-white overflow-hidden">
            {/* Look header */}
            <div className="px-4 py-3 border-b border-black/8 bg-[#FAFAF8]">
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-[10px] uppercase tracking-widest text-black/40 mr-2">Look {look.id}</span>
                        <span className="text-[13px] font-bold text-black">{look.name}</span>
                    </div>
                </div>
                {look.why && (
                    <p className="mt-1 text-[11px] text-black/50 italic leading-snug">{look.why}</p>
                )}
            </div>

            {/* Product grid */}
            {look.products.length > 0 && (
                <div className={`grid gap-px bg-black/8 ${look.products.length === 1 ? 'grid-cols-1' : look.products.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                    {look.products.map(p => (
                        <ProductCard key={p.id} product={p} />
                    ))}
                </div>
            )}

            {/* CTA */}
            <div className="px-4 py-3 border-t border-black/8">
                <button
                    onClick={() => onSelectLook(look)}
                    className="w-full border border-black bg-black text-white text-[11px] uppercase tracking-widest py-2.5 hover:bg-white hover:text-black transition-colors font-semibold"
                >
                    Get accessories for this look →
                </button>
            </div>
        </div>
    );
}

function AccessoryGrid({ products }: { products: OutfitProduct[] }) {
    return (
        <div className="border border-black/12 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-black/8 bg-[#FAFAF8]">
                <span className="text-[10px] uppercase tracking-widest text-black/40">Complete the look</span>
                <p className="mt-0.5 text-[13px] font-bold text-black">Accessories & Finishing Touches</p>
            </div>
            <div className={`grid gap-px bg-black/8 ${products.length <= 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {products.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
        </div>
    );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ChatWidget() {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([{ role: 'assistant', content: WELCOME }]);
    const [error, setError] = useState<string | null>(null);
    const [sessionLoaded, setSessionLoaded] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (!scrollRef.current) return;
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages, isLoading]);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            setTimeout(() => inputRef.current?.focus(), 120);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || sessionLoaded) return;
        setSessionLoaded(true);
        fetch(`/api/chat/session?sessionId=${getSessionId()}`)
            .then(r => r.json())
            .then(data => { if (data.messages?.length > 0) setMessages(data.messages); })
            .catch(() => { });
    }, [isOpen, sessionLoaded]);

    async function sendMessage(text: string) {
        const trimmed = text.trim();
        if (!trimmed || isLoading) return;

        const next: ChatMessage[] = [...messages, { role: 'user', content: trimmed }];
        setMessages(next);
        setInput('');
        setError(null);
        setIsLoading(true);

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: next.map(m => ({ role: m.role, content: m.content })), sessionId: getSessionId() }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Could not get a response.');
            setMessages([...next, {
                role: 'assistant',
                content: data.message || '',
                outfitLooks: data.outfitLooks || undefined,
                accessoryProducts: data.accessoryProducts || undefined,
            }]);
        } catch (err: any) {
            setError(err.message || 'Something went wrong.');
        } finally {
            setIsLoading(false);
        }
    }

    function handleSelectLook(look: OutfitLook) {
        sendMessage(`I love Look ${look.id} — ${look.name}. Can you suggest accessories for it?`);
    }

    function handleReset() {
        setMessages([{ role: 'assistant', content: WELCOME }]);
        setInput('');
        setError(null);
        localStorage.removeItem('eazze_stylist_session');
        setSessionLoaded(false);
    }

    const chipContext = detectChipContext(messages);
    const showStarters = messages.length === 1 && !isLoading;

    return (
        <>
            {/* ── Chat panel ── */}
            {isOpen && (
                <div
                    className="fixed bottom-0 right-0 z-[80] flex flex-col bg-white border-l border-t border-black/10 shadow-[-8px_0_48px_rgba(17,17,17,0.10)]"
                    style={{ width: 'min(440px, 100vw)', height: '100dvh' }}
                >
                    {/* Header */}
                    <div className="shrink-0 border-b border-black/10 bg-white px-5 py-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="h-8 w-8 border border-black/15 bg-[#FAFAF8] flex items-center justify-center">
                                <Sparkles className="h-3.5 w-3.5 text-black" />
                            </div>
                            <div>
                                <p className="text-[13px] font-bold tracking-tight text-black uppercase leading-none">Personal Stylist</p>
                                <p className="text-[10px] text-black/40 tracking-widest uppercase mt-0.5">AI · Fashion Discovery</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1">
                            <button onClick={handleReset} title="Start over"
                                className="p-2 text-black/35 hover:text-black transition-colors">
                                <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => setIsOpen(false)} aria-label="Close"
                                className="p-2 text-black/35 hover:text-black transition-colors">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    {/* Messages */}
                    <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-5 space-y-5 min-h-0 bg-[#FAFAF8]">
                        {messages.map((msg, idx) => (
                            <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                                {/* Bot avatar */}
                                {msg.role === 'assistant' && (
                                    <div className="shrink-0 mt-0.5 h-7 w-7 border border-black/15 bg-white flex items-center justify-center">
                                        <Sparkles className="h-3 w-3 text-black/50" />
                                    </div>
                                )}

                                <div className={`flex flex-col gap-3 ${msg.role === 'user' ? 'items-end max-w-[82%]' : 'items-start w-full min-w-0'}`}>
                                    {/* Text bubble */}
                                    {(() => {
                                        let displayText = msg.content;
                                        if (msg.outfitLooks) displayText = stripLookBlocks(displayText);
                                        if (msg.accessoryProducts) displayText = stripAccessoryLines(displayText);
                                        return displayText.trim() ? (
                                            <div className={`px-4 py-3 text-[13px] ${
                                                msg.role === 'user'
                                                    ? 'bg-black text-white'
                                                    : 'bg-white border border-black/10 text-black w-full'
                                            }`}>
                                                {renderText(displayText)}
                                            </div>
                                        ) : null;
                                    })()}

                                    {/* Outfit look cards */}
                                    {msg.outfitLooks && msg.outfitLooks.length > 0 && (
                                        <div className="w-full space-y-4">
                                            {msg.outfitLooks.map(look => (
                                                <LookCard
                                                    key={look.id}
                                                    look={look}
                                                    onSelectLook={handleSelectLook}
                                                />
                                            ))}
                                        </div>
                                    )}

                                    {/* Accessory grid */}
                                    {msg.accessoryProducts && msg.accessoryProducts.length > 0 && (
                                        <div className="w-full">
                                            <AccessoryGrid products={msg.accessoryProducts} />
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}

                        {/* Typing indicator */}
                        {isLoading && (
                            <div className="flex gap-3">
                                <div className="shrink-0 mt-0.5 h-7 w-7 border border-black/15 bg-white flex items-center justify-center">
                                    <Sparkles className="h-3 w-3 text-black/50" />
                                </div>
                                <div className="bg-white border border-black/10 px-4 py-3">
                                    <TypingDots />
                                </div>
                            </div>
                        )}

                        {/* Starter prompts */}
                        {showStarters && (
                            <div className="pl-10 flex flex-col gap-2">
                                {STARTER_PROMPTS.map(p => (
                                    <button key={p} onClick={() => sendMessage(p)}
                                        className="text-left border border-black/15 bg-white px-3 py-2.5 text-[12px] text-black/70 hover:border-black hover:text-black transition-colors">
                                        {p}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Quick-reply chips */}
                        {chipContext && !isLoading && (
                            <div className="pl-10 flex flex-wrap gap-2">
                                {QUICK_CHIPS[chipContext].map(chip => (
                                    <button key={chip} onClick={() => sendMessage(chip)}
                                        className="border border-black bg-black text-white px-3 py-1.5 text-[11px] uppercase tracking-wide hover:bg-white hover:text-black transition-colors">
                                        {chip}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="shrink-0 border-t border-black/10 bg-white px-4 py-2 text-[11px] text-red-600">
                            {error}
                        </div>
                    )}

                    {/* Input */}
                    <div className="shrink-0 border-t border-black/10 bg-white px-4 py-3">
                        <form onSubmit={e => { e.preventDefault(); sendMessage(input); }} className="flex items-end gap-2">
                            <textarea
                                ref={inputRef}
                                value={input}
                                onChange={e => {
                                    setInput(e.target.value);
                                    e.target.style.height = 'auto';
                                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                                }}
                                onKeyDown={e => {
                                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
                                }}
                                placeholder="Message your stylist…"
                                className="flex-1 resize-none border border-black/15 bg-[#FAFAF8] px-3 py-2.5 text-[13px] text-black placeholder:text-black/30 outline-none focus:border-black transition-colors"
                                style={{ minHeight: '44px', maxHeight: '120px' }}
                                rows={1}
                            />
                            <button
                                type="submit"
                                disabled={isLoading || !input.trim()}
                                className="shrink-0 h-11 w-11 flex items-center justify-center bg-black text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-black/80 transition-colors"
                                aria-label="Send"
                            >
                                <Send className="h-4 w-4" />
                            </button>
                        </form>
                        <p className="mt-2 text-center text-[10px] text-black/25 tracking-widest uppercase">
                            Shift + Enter for new line
                        </p>
                    </div>
                </div>
            )}

            {/* ── FAB trigger ── */}
            <button
                onClick={() => setIsOpen(o => !o)}
                className={`fixed bottom-6 right-6 z-[90] flex items-center gap-2.5 border border-black px-5 py-3 text-[11px] font-bold tracking-widest uppercase shadow-[0_8px_32px_rgba(17,17,17,0.14)] transition-all duration-200 ${
                    isOpen ? 'bg-black text-white' : 'bg-white text-black hover:bg-black hover:text-white'
                }`}
            >
                <Sparkles className="h-3.5 w-3.5" />
                {isOpen ? 'Close Stylist' : 'Personal Stylist'}
            </button>
        </>
    );
}
