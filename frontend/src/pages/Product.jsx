/**
 * Product detail page with reviews
 */
import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Star, Heart, ShoppingCart, Check, Truck, Shield, ArrowRight } from "lucide-react";
import api, { inr } from "@/lib/api";
import { useStore } from "@/lib/store";
import ProductCard from "@/components/ProductCard";

export default function Product() {
  const { slug } = useParams();
  const [p, setP] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [color, setColor] = useState("");
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [related, setRelated] = useState([]);
  const [adding, setAdding] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const { wishlist, refreshWishlist, refreshCart, requireAuth, setCartOpen, user } = useStore();

  useEffect(() => {
    setP(null); setActiveImg(0); setColor(""); setSize(""); setQty(1);
    api.get(`/products/${slug}`).then(({ data }) => {
      setP(data);
      if (data.colors?.length) setColor(data.colors[0]);
      if (data.sizes?.length) setSize(data.sizes[0]);
      api.get(`/products?category=${data.category_slug}&limit=4`).then(({ data: d }) => {
        setRelated(d.items.filter(x => x.id !== data.id).slice(0, 4));
      });
      api.get(`/products/${data.id}/reviews`).then(({ data }) => setReviews(data));
    });
  }, [slug]);

  if (!p) return <main className="max-w-7xl mx-auto px-5 py-20 text-center text-muted-c">Loading…</main>;

  const inWish = wishlist.has(p.id);

  const addToCart = async () => {
    if (!requireAuth()) return;
    setAdding(true);
    try {
      await api.post("/cart", { product_id: p.id, quantity: qty, color: color || null, size: size || null });
      refreshCart(); setCartOpen(true);
    } finally { setAdding(false); }
  };

  const toggleWish = async () => {
    if (!requireAuth()) return;
    if (inWish) await api.delete(`/wishlist/${p.id}`); else await api.post(`/wishlist/${p.id}`);
    refreshWishlist();
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!requireAuth()) return;
    await api.post("/reviews", { product_id: p.id, rating, comment });
    const { data } = await api.get(`/products/${p.id}/reviews`);
    setReviews(data); setComment(""); setRating(5);
    const { data: pp } = await api.get(`/products/${slug}`); setP(pp);
  };

  return (
    <main className="max-w-7xl mx-auto px-5 lg:px-8 py-10">
      <div className="text-xs text-muted-c mb-6">
        <Link to="/shop" className="hover:text-primary-c">Shop</Link> / <Link to={`/shop?category=${p.category_slug}`} className="hover:text-primary-c">{p.category_slug}</Link> / <span>{p.name}</span>
      </div>
      <div className="grid lg:grid-cols-2 gap-10">
        <div>
          <div className="aspect-square bg-bg-2 border border-line overflow-hidden">
            <img src={p.images?.[activeImg] || p.images?.[0]} alt={p.name} className="w-full h-full object-cover"/>
          </div>
          {p.images?.length > 1 && (
            <div className="flex gap-2 mt-3">
              {p.images.map((img, i) => (
                <button key={i} onClick={() => setActiveImg(i)} className={`w-20 h-20 border ${activeImg === i ? "border-primary" : "border-line"}`}>
                  <img src={img} alt="" className="w-full h-full object-cover"/>
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="label-tiny">{p.brand}</div>
          <h1 className="font-display text-4xl sm:text-5xl mt-2">{p.name}</h1>
          <div className="flex items-center gap-3 mt-3">
            <div className="flex">
              {[1,2,3,4,5].map(i => <Star key={i} size={16} fill={i <= Math.round(p.avg_rating || 0) ? "#D97757" : "transparent"} className={i <= Math.round(p.avg_rating || 0) ? "text-accent-c" : "text-muted-c"}/>)}
            </div>
            <span className="text-sm text-muted-c">{p.review_count || 0} review{p.review_count === 1 ? "" : "s"}</span>
          </div>
          <div className="mt-6 flex items-baseline gap-3">
            <span className="text-4xl font-bold">{inr(p.price)}</span>
            {p.compare_at_price && <span className="text-xl text-muted-c line-through">{inr(p.compare_at_price)}</span>}
          </div>
          <p className="mt-6 text-main leading-relaxed">{p.description}</p>

          {p.colors?.length > 0 && (
            <div className="mt-6">
              <div className="label-tiny mb-2">Color: <span className="!normal-case !tracking-normal text-main">{color}</span></div>
              <div className="flex gap-2">
                {p.colors.map(c => (
                  <button key={c} data-testid={`color-${c}`} onClick={() => setColor(c)} className={`px-4 py-2 text-sm border ${color === c ? "border-primary bg-primary text-white" : "border-line hover:border-primary"}`}>{c}</button>
                ))}
              </div>
            </div>
          )}
          {p.sizes?.length > 0 && (
            <div className="mt-5">
              <div className="label-tiny mb-2">Size</div>
              <div className="flex gap-2">
                {p.sizes.map(s => (
                  <button key={s} data-testid={`size-${s}`} onClick={() => setSize(s)} className={`px-4 py-2 text-sm border ${size === s ? "border-primary bg-primary text-white" : "border-line hover:border-primary"}`}>{s}</button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-6 flex items-center gap-3">
            <div className="flex items-center border border-line">
              <button onClick={() => setQty(q => Math.max(1, q-1))} className="px-3 py-2.5">–</button>
              <span className="px-4 font-semibold">{qty}</span>
              <button onClick={() => setQty(q => q+1)} className="px-3 py-2.5">+</button>
            </div>
            <div className="text-sm text-muted-c">{p.stock} in stock</div>
          </div>
          <div className="mt-6 flex gap-3">
            <button data-testid="product-add-cart" onClick={addToCart} disabled={adding || p.stock === 0} className="btn btn-primary flex-1">
              {adding ? <span className="spinner"/> : <><ShoppingCart size={16}/> Add to pack</>}
            </button>
            <button data-testid="product-wishlist" onClick={toggleWish} className={`btn ${inWish ? "btn-accent" : "btn-outline"}`}>
              <Heart size={16} fill={inWish ? "currentColor" : "none"}/>
            </button>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 text-xs text-muted-c">
            <div className="flex items-center gap-2"><Truck size={14}/> Free shipping ₹999+</div>
            <div className="flex items-center gap-2"><Shield size={14}/> 2-yr warranty</div>
            <div className="flex items-center gap-2"><Check size={14}/> 30-day return</div>
          </div>

          {(p.weight || p.material) && (
            <div className="mt-8 border-t border-line pt-6 grid grid-cols-2 gap-3 text-sm">
              {p.weight && <div><span className="text-muted-c">Weight:</span> <b>{p.weight}</b></div>}
              {p.material && <div><span className="text-muted-c">Material:</span> <b>{p.material}</b></div>}
              <div><span className="text-muted-c">Brand:</span> <b>{p.brand}</b></div>
              <div><span className="text-muted-c">Stock:</span> <b>{p.stock}</b></div>
            </div>
          )}
        </div>
      </div>

      {/* Key Features & Tech Specs */}
      {((p.key_features && p.key_features.length > 0) || (p.specifications && Object.keys(p.specifications).length > 0)) && (
        <div className="mt-16 grid md:grid-cols-2 gap-10 border-t border-line pt-10">
          {p.key_features && p.key_features.length > 0 && (
            <div>
              <h3 className="font-display text-2xl mb-4">Key Features</h3>
              <ul className="list-disc pl-5 space-y-2 text-sm text-main">
                {p.key_features.map((feat, i) => (
                  <li key={i}>{feat}</li>
                ))}
              </ul>
            </div>
          )}
          {p.specifications && Object.keys(p.specifications).length > 0 && (
            <div>
              <h3 className="font-display text-2xl mb-4">Technical Specifications</h3>
              <div className="border border-line overflow-hidden">
                {Object.entries(p.specifications).map(([key, val], i) => (
                  <div key={key} className={`grid grid-cols-2 p-3 text-sm ${i % 2 === 0 ? "bg-bg-2" : "bg-bg"} border-b border-line last:border-b-0`}>
                    <span className="text-muted-c font-medium">{key}</span>
                    <span className="text-main font-semibold">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reviews */}
      <section className="mt-20">
        <h2 className="font-display text-3xl mb-6">Camper reviews</h2>
        <div className="grid lg:grid-cols-[1fr_400px] gap-10">
          <div className="space-y-4">
            {reviews.length === 0 && <div className="border border-line p-6 text-muted-c">No reviews yet. Be the first.</div>}
            {reviews.map(r => (
              <article key={r.id} className="border border-line p-5">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="font-semibold">{r.user_name}</div>
                    <div className="flex mt-1">{[1,2,3,4,5].map(i => <Star key={i} size={12} fill={i <= r.rating ? "#D97757" : "transparent"} className={i <= r.rating ? "text-accent-c" : "text-muted-c"}/>)}</div>
                  </div>
                  <span className={`pill ${r.sentiment === "positive" ? "pill-primary" : r.sentiment === "negative" ? "pill-accent" : "pill-muted"}`}>{r.sentiment}</span>
                </div>
                <p className="text-sm text-main">{r.comment}</p>
              </article>
            ))}
          </div>
          {user && user.id ? (
            <form onSubmit={submitReview} className="border border-line p-6 h-fit space-y-4">
              <div className="font-display text-2xl">Share your experience</div>
              <div>
                <div className="label-tiny mb-2">Rating</div>
                <div className="flex gap-1">
                  {[1,2,3,4,5].map(i => (
                    <button type="button" key={i} data-testid={`review-star-${i}`} onClick={() => setRating(i)}><Star size={22} fill={i <= rating ? "#D97757" : "transparent"} className={i <= rating ? "text-accent-c" : "text-muted-c"}/></button>
                  ))}
                </div>
              </div>
              <textarea data-testid="review-comment" required value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How did this perform on the trail?" rows={4} className="input"/>
              <button data-testid="review-submit" type="submit" className="btn btn-primary w-full">Post review</button>
            </form>
          ) : (
            <div className="border border-line p-6 text-sm text-muted-c h-fit">Sign in to leave a review.</div>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="mt-20">
          <div className="flex items-end justify-between mb-6">
            <h2 className="font-display text-3xl">You may also pack…</h2>
            <Link to={`/shop?category=${p.category_slug}`} className="text-sm font-semibold text-primary-c hover:text-[#1E4320] inline-flex items-center gap-1">More in {p.category_slug} <ArrowRight size={14}/></Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{related.map(r => <ProductCard key={r.id} p={r}/>)}</div>
        </section>
      )}
    </main>
  );
}
