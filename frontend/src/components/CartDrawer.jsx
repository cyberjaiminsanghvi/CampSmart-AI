/**
 * Cart side drawer
 */
import React, { useEffect, useState } from "react";
import { X, Minus, Plus, Trash2, ArrowRight, ShoppingBag } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "@/lib/store";
import api, { inr } from "@/lib/api";

export default function CartDrawer() {
  const { cartOpen, setCartOpen, user, refreshCart, requireAuth } = useStore();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!cartOpen) return;
    if (!user || !user.id) { setItems([]); return; }
    setLoading(true);
    api.get("/cart").then(({ data }) => setItems(data)).catch(() => {}).finally(() => setLoading(false));
  }, [cartOpen, user]);

  const updateQty = async (id, qty) => {
    try {
      await api.put(`/cart/${id}`, null, { params: { quantity: qty } });
      const { data } = await api.get("/cart");
      setItems(data); refreshCart();
    } catch {}
  };
  const remove = async (id) => {
    try {
      await api.delete(`/cart/${id}`);
      const { data } = await api.get("/cart");
      setItems(data); refreshCart();
    } catch {}
  };

  const subtotal = items.reduce((s, it) => s + (it.product?.price || 0) * it.quantity, 0);

  return (
    <>
      {cartOpen && <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setCartOpen(false)}/>}
      <aside data-testid="cart-drawer" className={`fixed top-0 right-0 h-full w-full sm:w-[420px] bg-bg-2 z-50 border-l border-line transform transition-transform duration-300 ${cartOpen ? "translate-x-0" : "translate-x-full"} flex flex-col`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div className="font-display text-2xl flex items-center gap-2"><ShoppingBag size={20}/> Your Pack</div>
          <button data-testid="cart-close-btn" onClick={() => setCartOpen(false)} className="btn-ghost btn !px-2 !py-2"><X size={18}/></button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {(!user || !user.id) ? (
            <div className="p-8 text-center">
              <p className="text-muted-c mb-4">Sign in to access your pack.</p>
              <button data-testid="cart-signin-prompt" className="btn btn-primary" onClick={() => { setCartOpen(false); requireAuth(); }}>Sign in</button>
            </div>
          ) : loading ? (
            <div className="p-8 text-center text-muted-c">Loading…</div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-muted-c mb-4">Your pack is empty. Time to gear up.</p>
              <Link to="/shop" onClick={() => setCartOpen(false)} className="btn btn-primary">Browse gear</Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {items.map((it) => (
                <li key={it.id} data-testid={`cart-item-${it.id}`} className="p-4 flex gap-3">
                  <img src={it.product?.images?.[0]} alt="" className="w-20 h-20 object-cover border border-line"/>
                  <div className="flex-1 min-w-0">
                    <Link to={`/product/${it.product?.slug}`} onClick={() => setCartOpen(false)} className="font-semibold text-sm leading-snug hover:text-primary-c line-clamp-2">{it.product?.name}</Link>
                    <div className="text-xs text-muted-c mt-0.5">{it.color || ""} {it.size ? `• ${it.size}` : ""}</div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center border border-line">
                        <button data-testid={`cart-dec-${it.id}`} onClick={() => updateQty(it.id, it.quantity - 1)} className="p-1.5 hover:bg-muted"><Minus size={12}/></button>
                        <span className="px-3 text-sm">{it.quantity}</span>
                        <button data-testid={`cart-inc-${it.id}`} onClick={() => updateQty(it.id, it.quantity + 1)} className="p-1.5 hover:bg-muted"><Plus size={12}/></button>
                      </div>
                      <div className="text-sm font-bold">{inr((it.product?.price || 0) * it.quantity)}</div>
                    </div>
                  </div>
                  <button data-testid={`cart-remove-${it.id}`} onClick={() => remove(it.id)} className="text-muted-c hover:text-accent-c"><Trash2 size={16}/></button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {items.length > 0 && (
          <div className="border-t border-line p-5 space-y-3">
            <div className="flex justify-between text-sm"><span className="text-muted-c">Subtotal</span><span className="font-bold text-lg">{inr(subtotal)}</span></div>
            <button data-testid="cart-checkout-btn" onClick={() => { setCartOpen(false); navigate("/checkout"); }} className="btn btn-primary w-full">
              Checkout <ArrowRight size={16}/>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
