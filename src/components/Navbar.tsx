'use client';

import Link from 'next/link';
import { Search, Menu, X, Heart, ShoppingBag } from 'lucide-react';
import { useState } from 'react';

export default function Navbar() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    return (
        <>
            <nav className="sticky top-0 z-50 bg-white border-b border-black/12">
                {/* Full-width container, minimal padding for hard left alignment */}
                <div className="px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-14">
                        {/* Logo - Hard left, typewriter style */}
                        <div className="flex-shrink-0">
                            <Link href="/" className="flex items-center">
                                <span className="text-sm font-semibold tracking-tight text-black">FASHION.DISCOVERY</span>
                            </Link>
                        </div>

                        {/* Desktop Navigation - Minimal spacing */}
                        <div className="hidden md:flex items-center space-x-6">
                            <Link
                                href="/shop"
                                className="text-xs font-medium text-black hover:text-black/60 transition-colors tracking-wide"
                            >
                                Shop
                            </Link>
                            <Link
                                href="/directory"
                                className="text-xs font-medium text-black hover:text-black/60 transition-colors tracking-wide"
                            >
                                Brands
                            </Link>
                            <Link
                                href="/about"
                                className="text-xs font-medium text-black hover:text-black/60 transition-colors tracking-wide"
                            >
                                About
                            </Link>
                        </div>

                        {/* Search & Actions - Minimal */}
                        <div className="flex items-center gap-4">
                            {/* Search Bar - Underline only */}
                            {/* <div className="relative hidden sm:block w-48">
                                <input
                                    type="text"
                                    placeholder="Search"
                                    className="w-full px-0 py-1 bg-transparent border-0 border-b border-black/20 text-xs focus:border-black focus:outline-none transition-all placeholder:text-black/40 tracking-wide"
                                />
                                <Search className="w-3 h-3 text-black/40 absolute right-0 top-1/2 -translate-y-1/2" />
                            </div> */}

                            {/* Action Icons - Minimal */}
                            {/* <button className="hidden sm:flex text-black hover:opacity-60 transition-opacity">
                                <Heart className="w-4 h-4" />
                            </button>
                            <button className="hidden sm:flex text-black hover:opacity-60 transition-opacity">
                                <ShoppingBag className="w-4 h-4" />
                            </button> */}

                            {/* Mobile Menu Button */}
                            {/* <button
                                onClick={() => setIsMenuOpen(!isMenuOpen)}
                                className="text-black md:hidden"
                            >
                                {isMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                            </button> */}
                        </div>
                    </div>
                </div>
            </nav>

            {/* Mobile Menu - Minimal, left-aligned */}
            {isMenuOpen && (
                <div className="fixed inset-0 z-40 md:hidden">
                    <div
                        className="absolute inset-0 bg-black/10"
                        onClick={() => setIsMenuOpen(false)}
                    />

                    <div className="absolute top-14 left-0 right-0 bg-white border-b border-black/12">
                        <div className="px-4 py-6 space-y-4">
                            <Link
                                href="/shop"
                                className="block text-lg font-medium text-black hover:opacity-60 transition-opacity tracking-wide"
                                onClick={() => setIsMenuOpen(false)}
                            >
                                Shop
                            </Link>
                            <Link
                                href="/directory"
                                className="block text-lg font-medium text-black hover:opacity-60 transition-opacity tracking-wide"
                                onClick={() => setIsMenuOpen(false)}
                            >
                                Brands
                            </Link>
                            <Link
                                href="/about"
                                className="block text-lg font-medium text-black hover:opacity-60 transition-opacity tracking-wide"
                                onClick={() => setIsMenuOpen(false)}
                            >
                                About
                            </Link>

                            <div className="pt-4 border-t border-black/10">
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Search"
                                        className="w-full px-0 py-2 bg-transparent border-0 border-b border-black/20 text-sm focus:border-black focus:outline-none transition-all placeholder:text-black/40 tracking-wide"
                                    />
                                    <Search className="w-4 h-4 text-black/40 absolute right-0 top-1/2 -translate-y-1/2" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
