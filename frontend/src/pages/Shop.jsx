/**
 * Shop page with filters and grid.
 */
import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [cats, setCats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const category = params.get("category") || "";
  const q = params.get("q") || "";
  const trending = params.get("trending") === "true";
  const sort = params.get("sort") || "newest";
  const min_price = params.get("min_price") || "";
  const max_price = params.get("max_price") || "";

  useEffect(() => {
    api.get("/categories").then(({ data }) => setCats(data));
  }, []);

  useEffect(() => {
    setLoading(true);
    const p = {};
    if (category) p.category = category;
    if (q) p.q = q;
    if (trending) p.trending = true;
    if (sort) p.sort = sort;
    if (min_price) p.min_price = min_price;
    if (max_price) p.max_price = max_price;
    p.limit = 48;
    api.get("/products", { params: p }).then(({ data }) => {
      setProducts(data.items); setTotal(data.total);
    }).finally(() => setLoading(false));
  }, [category, q, trending, sort, min_price, max_price]);

  const setP = (k, v) => {
    const next = new URLSearchParams(params);
    if (v === "" || v === null || v === undefined) next.delete(k); else next.set(k, v);
    setParams(next);
  };

  return (
    <main className="max-w-7xl mx-auto px-5 lg:px-8 py-10">
      <div className="mb-8">
        <div className="label-tiny mb-2">Outpost</div>
        <h1 className="font-display text-5xl sm:text-6xl">{q ? `Results for "${q}"` : category ? cats.find(c => c.slug === category)?.name : trending ? "Trending Now" : "All Gear"}</h1>
        <div className="text-sm text-muted-c mt-2">{total} item{total === 1 ? "" : "s"}</div>
      </div>

      <div className="flex gap-3 mb-6 flex-wrap items-center">
        <button data-testid="shop-filters-toggle" onClick={() => setFiltersOpen(v => !v)} className="btn btn-outline lg:hidden"><SlidersHorizontal size={14}/> Filters</button>
        <select data-testid="shop-sort" value={sort} onChange={(e) => setP("sort", e.target.value)} className="input !w-auto">
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="name">Name</option>
        </select>
        {(category || q || trending) && (
          <button data-testid="shop-clear-filters" onClick={() => setParams(new URLSearchParams())} className="btn btn-ghost text-sm">
            <X size={14}/> Clear all
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-[240px_1fr] gap-8">
        <aside className={`${filtersOpen ? "block" : "hidden"} lg:block`}>
          <div className="border border-line bg-bg-2 p-5 space-y-6">
            <div>
              <div className="label-tiny mb-3">Category</div>
              <ul className="space-y-2 text-sm">
                <li><button data-testid="filter-cat-all" onClick={() => setP("category", "")} className={`hover:text-primary-c ${!category ? "text-primary-c font-semibold" : ""}`}>All categories</button></li>
                {cats.map(c => (
                  <li key={c.slug}><button data-testid={`filter-cat-${c.slug}`} onClick={() => setP("category", c.slug)} className={`hover:text-primary-c ${category === c.slug ? "text-primary-c font-semibold" : ""}`}>{c.name}</button></li>
                ))}
              </ul>
            </div>
            <div className="border-t border-line pt-5">
              <div className="label-tiny mb-3">Price</div>
              <div className="flex gap-2">
                <input data-testid="filter-min-price" type="number" placeholder="Min" value={min_price} onChange={(e) => setP("min_price", e.target.value)} className="input"/>
                <input data-testid="filter-max-price" type="number" placeholder="Max" value={max_price} onChange={(e) => setP("max_price", e.target.value)} className="input"/>
              </div>
            </div>
          </div>
        </aside>

        <section>
          {loading ? (
            <div className="text-center py-20 text-muted-c">Loading gear…</div>
          ) : products.length === 0 ? (
            <div className="text-center py-20 border border-line">
              <p className="text-muted-c">No gear matched. Try clearing filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {products.map(p => <ProductCard key={p.id} p={p}/>)}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
