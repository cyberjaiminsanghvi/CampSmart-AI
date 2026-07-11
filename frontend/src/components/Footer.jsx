/**
 * Site footer
 */
import React from "react";
import { Link } from "react-router-dom";
import { Instagram, Twitter, Youtube, Mountain } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-secondary text-white mt-24">
      <div className="max-w-7xl mx-auto px-5 lg:px-8 py-16 grid md:grid-cols-4 gap-10">
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Mountain size={22} />
            <span className="font-display text-2xl">CampSmart</span>
          </div>
          <p className="text-sm text-white/70 leading-relaxed">Gear that respects the wild. Built for trails, tested by campers, recommended by AI.</p>
          <div className="flex gap-3 mt-5">
            <a href="#" data-testid="footer-instagram" className="w-9 h-9 border border-white/20 hover:border-white flex items-center justify-center transition-colors"><Instagram size={16}/></a>
            <a href="#" data-testid="footer-twitter" className="w-9 h-9 border border-white/20 hover:border-white flex items-center justify-center transition-colors"><Twitter size={16}/></a>
            <a href="#" data-testid="footer-youtube" className="w-9 h-9 border border-white/20 hover:border-white flex items-center justify-center transition-colors"><Youtube size={16}/></a>
          </div>
        </div>
        <div>
          <div className="label-tiny !text-white/60 mb-4">Shop</div>
          <ul className="space-y-2 text-sm">
            <li><Link to="/shop?category=tents" className="hover:text-accent-c">Tents</Link></li>
            <li><Link to="/shop?category=backpacks" className="hover:text-accent-c">Backpacks</Link></li>
            <li><Link to="/shop?category=sleeping-bags" className="hover:text-accent-c">Sleeping Bags</Link></li>
            <li><Link to="/shop?category=cooking" className="hover:text-accent-c">Cooking Kits</Link></li>
            <li><Link to="/shop?category=lanterns" className="hover:text-accent-c">Lanterns</Link></li>
          </ul>
        </div>
        <div>
          <div className="label-tiny !text-white/60 mb-4">Camp HQ</div>
          <ul className="space-y-2 text-sm">
            <li><Link to="/about" className="hover:text-accent-c">Our Story</Link></li>
            <li><Link to="/blog" className="hover:text-accent-c">Field Notes</Link></li>
            <li><Link to="/faq" className="hover:text-accent-c">FAQ</Link></li>
            <li><Link to="/contact" className="hover:text-accent-c">Contact</Link></li>
          </ul>
        </div>
        <div>
          <div className="label-tiny !text-white/60 mb-4">Newsletter</div>
          <p className="text-sm text-white/70 mb-3">Trail tips & first dibs on new gear.</p>
          <form data-testid="newsletter-form" onSubmit={(e) => { e.preventDefault(); e.target.querySelector("input").value=""; alert("You're in! Check your inbox."); }} className="flex">
            <input data-testid="newsletter-input" type="email" required placeholder="your@email.com" className="input !bg-white/10 !border-white/30 !text-white placeholder-white/50 rounded-none"/>
            <button data-testid="newsletter-submit" type="submit" className="btn btn-accent !rounded-none">Join</button>
          </form>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="max-w-7xl mx-auto px-5 lg:px-8 py-5 text-xs text-white/55 flex justify-between flex-wrap gap-2">
          <span>© {new Date().getFullYear()} CampSmart AI. Pitch tents, leave traces only in photos.</span>
          <span>Crafted with grit & code.</span>
        </div>
      </div>
    </footer>
  );
}
