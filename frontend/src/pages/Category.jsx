import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";

export default function Category() {
  const { slug } = useParams();
  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    // Fetch categories and find the one that matches the slug
    api.get("/categories").then(({ data }) => {
      const cat = data.find(c => c.slug === slug);
      setCategory(cat);
      if (cat) {
        document.title = cat.meta_title || `${cat.name} | CampSmart`;
      }
    });

    api.get("/products", { params: { category: slug, limit: 100 } }).then(({ data }) => {
      setProducts(data.items);
    }).finally(() => {
      setLoading(false);
    });
  }, [slug]);

  if (loading) {
    return <div className="text-center py-20 text-muted-c">Loading category...</div>;
  }

  if (!category) {
    return (
      <div className="text-center py-20 max-w-2xl mx-auto">
        <h1 className="text-4xl font-display mb-4">Category Not Found</h1>
        <p className="text-muted-c mb-8">We couldn't find the category you're looking for.</p>
        <Link to="/shop" className="btn btn-primary">Go to Shop</Link>
      </div>
    );
  }

  return (
    <main>
      {/* Hero Section with Banner */}
      <section 
        className="relative h-[400px] flex items-center justify-center text-center overflow-hidden"
      >
        {category.banner_image ? (
          <img 
            src={category.banner_image} 
            alt={category.name}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-bg-2" />
        )}
        <div className="absolute inset-0 bg-black/40" />
        
        <div className="relative z-10 px-5 max-w-4xl mx-auto text-white">
          <h1 className="text-5xl md:text-6xl font-display mb-4 text-white">
            {category.name}
          </h1>
          {category.description && (
            <p className="text-lg md:text-xl text-white/90 max-w-2xl mx-auto">
              {category.description}
            </p>
          )}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 lg:px-8 py-12 md:py-20">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-display">
            Explore {category.name}
          </h2>
          <div className="text-sm text-muted-c">
            {products.length} item{products.length === 1 ? "" : "s"}
          </div>
        </div>

        {products.length === 0 ? (
          <div className="text-center py-20 border border-line">
            <p className="text-muted-c">No gear found in this category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
            {products.map(p => (
              <ProductCard key={p.id} product={p}/>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
