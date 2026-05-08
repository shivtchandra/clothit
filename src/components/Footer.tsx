import Link from 'next/link';
import { Instagram, Twitter, Mail, Heart } from 'lucide-react';

export default function Footer() {
    return (
        <footer className="bg-gray-900 text-white">
            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-10 md:gap-8">
                    {/* Brand */}
                    <div className="md:col-span-2">
                        <Link href="/" className="inline-block mb-4">
                            <span className="text-2xl font-bold text-white">Fashion</span>
                            <span className="text-2xl text-gray-500 font-normal">Discovery</span>
                        </Link>
                        <p className="text-gray-400 max-w-sm mb-6 leading-relaxed">
                            Discover India's best D2C fashion brands. From streetwear to ethnic,
                            find your perfect style from 200+ curated brands.
                        </p>

                        {/* Social */}
                        <div className="flex gap-3">
                            <a href="#" className="p-2.5 rounded-full bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white transition-all">
                                <Instagram size={18} />
                            </a>
                            <a href="#" className="p-2.5 rounded-full bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white transition-all">
                                <Twitter size={18} />
                            </a>
                            <a href="#" className="p-2.5 rounded-full bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white transition-all">
                                <Mail size={18} />
                            </a>
                        </div>
                    </div>

                    {/* Links */}
                    <div>
                        <h4 className="font-semibold text-white mb-4">Explore</h4>
                        <ul className="space-y-3">
                            <li><Link href="/shop" className="text-gray-400 hover:text-white transition-colors">Shop Products</Link></li>
                            <li><Link href="/directory" className="text-gray-400 hover:text-white transition-colors">Brand Directory</Link></li>
                            <li><Link href="/directory?category=streetwear" className="text-gray-400 hover:text-white transition-colors">Streetwear</Link></li>
                            <li><Link href="/directory?category=ethnic-fusion" className="text-gray-400 hover:text-white transition-colors">Ethnic Fusion</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="font-semibold text-white mb-4">Company</h4>
                        <ul className="space-y-3">
                            <li><Link href="/about" className="text-gray-400 hover:text-white transition-colors">About Us</Link></li>
                            <li>
                                <a
                                    href="mailto:vetakaram9@gmail.com?subject=Submit%20New%20Brand&body=Hi%2C%0A%0AI%20would%20like%20to%20submit%20a%20new%20brand%20to%20your%20platform%3A%0A%0ABrand%20Name%3A%20%5BEnter%20brand%20name%20here%5D%0ABrand%20Website%20URL%3A%20%5BEnter%20website%20URL%20here%5D%0A%0AThank%20you!"
                                    className="text-gray-400 hover:text-white transition-colors"
                                >
                                    Submit Your Brand
                                </a>
                            </li>
                            <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Privacy Policy</a></li>
                            <li><a href="#" className="text-gray-400 hover:text-white transition-colors">Terms of Service</a></li>
                        </ul>
                    </div>
                </div>
            </div>

            {/* Bottom */}
            <div className="border-t border-gray-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                        <p className="text-sm text-gray-500">
                            © {new Date().getFullYear()} Fashion Discovery. All rights reserved.
                        </p>
                        <p className="text-sm text-gray-500 flex items-center gap-1.5">
                            Made with <Heart size={14} className="text-red-500 fill-red-500" /> in India
                        </p>
                    </div>
                </div>
            </div>
        </footer>
    );
}
