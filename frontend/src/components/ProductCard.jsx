/**
 * Reusable product card.
 */
import React from "react";
import { Link } from "react-router-dom";
import { Heart, ShoppingCart, Star } from "lucide-react";
import api, { inr } from "@/lib/api";
import { useStore } from "@/lib/store";

export default function ProductCard({ p }) {
  const { wishlist, refreshWishlist, refreshCart, requireAuth, setCartOpen } = useStore();
  const inWish = wishlist.has(p.id);

  const toggleWish = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!requireAuth()) return;
    if (inWish) await api.delete(`/wishlist/${p.id}`); else await api.post(`/wishlist/${p.id}`);
    refreshWishlist();
  };

  const addToCart = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!requireAuth()) return;
    await api.post("/cart", { product_id: p.id, quantity: 1 });
    refreshCart();
    setCartOpen(true);
  };

  const discount = p.compare_at_price ? Math.round((1 - p.price / p.compare_at_price) * 100) : 0;

  return (
    <Link to={`/product/${p.slug}`} data-testid={`product-card-${p.slug}`} className="gear-card group block">
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <img src={p.images?.[0]} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/>
        {discount > 0 && <span className="absolute top-3 left-3 pill pill-accent">-{discount}%</span>}
        {p.trending && discount === 0 && <span className="absolute top-3 left-3 pill pill-primary">Trending</span>}
        <button data-testid={`wishlist-toggle-${p.slug}`} onClick={toggleWish} className={`absolute top-3 right-3 w-9 h-9 flex items-center justify-center border ${inWish ? "bg-accent text-white border-accent" : "bg-white/90 border-white text-secondary-c hover:text-accent-c"}`}>
          <Heart size={16} fill={inWish ? "currentColor" : "none"}/>
        </button>
        <button data-testid={`quick-add-${p.slug}`} onClick={addToCart} className="absolute bottom-0 inset-x-0 bg-primary text-white py-3 text-xs font-bold tracking-widest uppercase translate-y-full group-hover:translate-y-0 transition-transform">
          <ShoppingCart size={14} className="inline mr-2"/>Add to pack
        </button>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between text-xs text-muted-c mb-1">
          <span>{p.brand}</span>
          {p.avg_rating > 0 && <span className="flex items-center gap-1"><Star size={12} fill="#D97757" className="text-accent-c"/>{p.avg_rating}</span>}
        </div>
        <div className="font-semibold text-main leading-snug line-clamp-2 group-hover:text-primary-c">{p.name}</div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-bold">{inr(p.price)}</span>
          {p.compare_at_price && <span className="text-sm text-muted-c line-through">{inr(p.compare_at_price)}</span>}
        </div>
      </div>
    </Link>
  );
}
