/**
 * Home page: hero, categories, trending, tips, reviews, newsletter, gallery.
 */
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Shield, Truck, Sparkles, Mountain, Quote } from "lucide-react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";

const HERO_IMG = "/images/hero_camping.png";
const GALLERY = [
  "https://images.unsplash.com/photo-1455763916899-e8b50eca9967?w=600&q=80",
  "https://images.unsplash.com/photo-1496080174650-637e3f22fa03?w=600&q=80",
  "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600&q=80",
  "https://images.unsplash.com/photo-1517824806704-9040b037703b?w=600&q=80",
  "https://images.unsplash.com/photo-1528127269322-539801943592?w=600&q=80",
  "/images/from_the_wild.png",
];
const TIPS = [
  { t: "Layer Like a Pro", d: "Three rules for staying warm in shoulder season backcountry.", img: "https://images.pexels.com/photos/5064933/pexels-photo-5064933.jpeg?w=940" },
  { t: "Water Where You Need It", d: "Filtering, treating, and storing — without lugging gallons.", img: "https://images.unsplash.com/photo-1559825481-12a05cc00344?w=940&q=80" },
  { t: "Pack the 10 Essentials", d: "The non-negotiables every trail-ready pack should contain.", img: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=940&q=80" },
];
const TESTIMONIALS = [
  { name: "Avery R.", role: "Thru-hiker", text: "Their AI suggested the Summit Solo and it shaved 3kg off my PCT pack. Sleep matters." },
  { name: "Marco K.", role: "Weekend camper", text: "Found a Family Pavilion for our crew of 5. Setup was actually faster than the box claimed." },
  { name: "Lena T.", role: "Bikepacker", text: "Genuine outdoor people behind this. The Featherlite bag is the lightest 40°F I've ever used." },
];

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [trending, setTrending] = useState([]);

  useEffect(() => {
    api.get("/categories").then(({ data }) => setCategories(data));
    api.get("/products", { params: { trending: true, limit: 8 } }).then(({ data }) => setTrending(data.items));
  }, []);

  return (
    <main>
      {/* HERO */}
      <section className="relative h-[88vh] min-h-[600px] overflow-hidden">
        <img src={HERO_IMG} alt="Camp at night" className="absolute inset-0 w-full h-full object-cover"/>
        <div className="absolute inset-0 hero-overlay"/>
        <div className="relative h-full max-w-7xl mx-auto px-5 lg:px-8 flex flex-col justify-end pb-20 text-white">
          <div className="label-tiny !text-white/80 fade-up">Field tested · AI assisted</div>
          <h1 className="font-display text-6xl sm:text-7xl lg:text-8xl leading-[0.95] max-w-4xl mt-4 fade-up delay-1">Gear that earns its place in your pack.</h1>
          <p className="text-lg text-white/85 max-w-xl mt-6 leading-relaxed fade-up delay-2">From thru-hikes to family weekends, CampSmart pairs honest outdoor gear with an AI assistant that actually knows the trail.</p>
          <div className="mt-8 flex flex-wrap gap-3 fade-up delay-3">
            <Link to="/shop" data-testid="hero-shop-btn" className="btn btn-accent">Shop the trail <ArrowRight size={16}/></Link>
            <Link to="/shop?trending=true" data-testid="hero-trending-btn" className="btn btn-outline !border-white/40 !text-white hover:!bg-white/10">What's trending</Link>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="border-y border-line bg-bg-2">
        <div className="max-w-7xl mx-auto px-5 lg:px-8 grid grid-cols-2 md:grid-cols-4 divide-x divide-[var(--border)]">
          {[
            { i: <Truck size={20}/>, l: "Free shipping over ₹999" },
            { i: <Shield size={20}/>, l: "2-year gear warranty" },
            { i: <Compass size={20}/>, l: "Tested by real campers" },
            { i: <Sparkles size={20}/>, l: "AI assistant 24/7" },
          ].map((v, i) => (
            <div key={i} className="flex items-center gap-3 px-5 py-5 text-sm font-medium">
              <span className="text-primary-c">{v.i}</span> {v.l}
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="py-20 max-w-7xl mx-auto px-5 lg:px-8">
        <div className="flex items-end justify-between mb-10">
          <div>
            <div className="label-tiny mb-3">Explore by terrain</div>
            <h2 className="font-display text-4xl sm:text-5xl">Pick your category.</h2>
          </div>
          <Link to="/shop" className="hidden sm:inline-flex items-center gap-2 text-sm font-semibold text-primary-c hover:text-[#1E4320]">All gear <ArrowRight size={14}/></Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-4">
          {categories.slice(0, 6).map((c, idx) => (
            <Link key={c.slug} to={`/shop?category=${c.slug}`} data-testid={`category-card-${c.slug}`} className={`relative group overflow-hidden ${idx === 0 ? "md:col-span-2 md:row-span-2 aspect-[2/1.6]" : "aspect-[4/3]"}`}>
              <img src={c.image} alt={c.name} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"/>
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"/>
              <div className="absolute bottom-0 inset-x-0 p-5 text-white">
                <div className="font-display text-2xl sm:text-3xl">{c.name}</div>
                <div className="text-xs text-white/75 mt-1">{c.description}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Trending */}
      <section className="py-16 bg-bg-2 border-y border-line">
        <div className="max-w-7xl mx-auto px-5 lg:px-8">
          <div className="flex items-end justify-between mb-10">
            <div>
              <div className="label-tiny mb-3">In every pack right now</div>
              <h2 className="font-display text-4xl sm:text-5xl">Trending on the trail.</h2>
            </div>
            <Link to="/shop?trending=true" className="hidden sm:inline-flex items-center gap-2 text-sm font-semibold text-primary-c hover:text-[#1E4320]">See all <ArrowRight size={14}/></Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {trending.map((p) => <ProductCard key={p.id} p={p}/>)}
          </div>
        </div>
      </section>

      {/* AI banner */}
      <section className="py-20 max-w-7xl mx-auto px-5 lg:px-8">
        <div className="bg-primary text-white p-10 sm:p-14 grain relative overflow-hidden">
          <div className="relative z-10 max-w-2xl">
            <div className="label-tiny !text-white/70 mb-3">CampSmart AI</div>
            <h2 className="font-display text-4xl sm:text-5xl">An expert in your pocket, not your way.</h2>
            <p className="text-white/85 mt-5 leading-relaxed">Tell our AI where you're headed, who you're with, and what time of year. It'll suggest gear, weight-saving swaps, and pack lists tailored to your trip.</p>
            <button data-testid="home-ai-cta" onClick={() => document.querySelector("[data-testid='ai-chat-fab']")?.click()} className="btn btn-accent mt-6">
              Chat with CampSmart AI <Sparkles size={16}/>
            </button>
          </div>
          <Mountain size={300} className="absolute -right-10 -bottom-10 text-white/8" strokeWidth={0.8}/>
        </div>
      </section>

      {/* Tips */}
      <section className="py-16 max-w-7xl mx-auto px-5 lg:px-8">
        <div className="mb-10">
          <div className="label-tiny mb-3">Field notes</div>
          <h2 className="font-display text-4xl sm:text-5xl">Camping tips, from people who actually camp.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {TIPS.map((t, i) => (
            <article key={i} className="gear-card group">
              <div className="aspect-[5/3] overflow-hidden"><img src={t.img} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/></div>
              <div className="p-6">
                <div className="font-display text-2xl mb-2">{t.t}</div>
                <p className="text-sm text-muted-c">{t.d}</p>
                <Link to="/blog" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary-c hover:text-[#1E4320]">Read on the trail <ArrowRight size={14}/></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 bg-secondary text-white">
        <div className="max-w-7xl mx-auto px-5 lg:px-8">
          <div className="label-tiny !text-white/60 mb-3">Reviews from the field</div>
          <h2 className="font-display text-4xl sm:text-5xl mb-10">Trail-tested. Camper approved.</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, i) => (
              <div key={i} className="border border-white/15 p-7">
                <Quote size={28} className="text-accent-c mb-4"/>
                <p className="text-white/90 leading-relaxed">{t.text}</p>
                <div className="mt-5 pt-5 border-t border-white/15">
                  <div className="font-semibold">{t.name}</div>
                  <div className="text-xs text-white/60">{t.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery */}
      <section className="py-20 max-w-7xl mx-auto px-5 lg:px-8">
        <div className="flex items-end justify-between mb-10">
          <div>
            <div className="label-tiny mb-3">#CampSmartLife</div>
            <h2 className="font-display text-4xl sm:text-5xl">From the wild, with love.</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
          {GALLERY.map((src, i) => (
            <a key={i} href="#" className="relative group aspect-square overflow-hidden">
              <img src={src} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"/>
              <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/30 transition-colors"/>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
