/**
 * Visual / Image Search page — upload a photo, AI identifies the gear,
 * returns matching products from the catalog.
 */
import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { Camera, Upload, Sparkles, X, RotateCcw, Tag } from "lucide-react";
import api from "@/lib/api";
import ProductCard from "@/components/ProductCard";

export default function ImageSearch() {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null); // { identified, matches, match_count }
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const runSearch = async (file) => {
    setErr(""); setResult(null); setBusy(true);
    setPreview(URL.createObjectURL(file));
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/ai/image-search", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      });
      setResult(data);
    } catch (e) {
      const raw = e.response?.data?.detail || e.message || "";
      if (/budget/i.test(raw)) {
        setErr("Your AI usage budget has been exceeded. Open Profile → Universal Key → Add Balance to top up, then try again.");
      } else {
        setErr(raw || "Could not analyze that image. Try a clearer shot of the gear.");
      }
    } finally { setBusy(false); }
  };

  const onPick = (e) => { const f = e.target.files?.[0]; if (f) runSearch(f); };

  const onDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) runSearch(f);
  };

  const reset = () => {
    setPreview(null); setResult(null); setErr("");
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <main className="max-w-6xl mx-auto px-5 lg:px-8 py-10">
      <div className="label-tiny mb-2 flex items-center gap-2"><Sparkles size={12} className="text-accent-c"/> Visual search</div>
      <h1 className="font-display text-5xl sm:text-6xl">See it. Snap it. Find it.</h1>
      <p className="text-muted-c mt-4 max-w-2xl">
        Drop a photo of any camping gear — from a friend&apos;s tent on Instagram to a brand you spotted on the trail —
        and CampSmart AI will identify it and find similar items in our store.
      </p>

      {!preview && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
          data-testid="image-search-dropzone"
          className={`mt-10 border-2 border-dashed ${dragOver ? "border-primary bg-muted" : "border-line bg-bg-2"} hover:border-primary p-12 sm:p-20 text-center cursor-pointer transition-colors`}>
          <div className="w-16 h-16 rounded-full bg-primary text-white mx-auto flex items-center justify-center mb-5">
            <Camera size={28}/>
          </div>
          <div className="font-display text-3xl">Drop an image here</div>
          <div className="text-sm text-muted-c mt-2">or click to browse · PNG / JPG / WEBP up to 5MB</div>
          <div className="mt-6 inline-flex items-center gap-2 text-xs label-tiny">
            <Sparkles size={12}/> Powered by CampSmart AI vision
          </div>
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/*" onChange={onPick} className="hidden" data-testid="image-search-input"/>

      {preview && (
        <div className="mt-10 grid lg:grid-cols-[400px_1fr] gap-8">
          {/* Left: preview + reset */}
          <aside className="space-y-4">
            <div className="aspect-square border border-line bg-bg-2 overflow-hidden">
              <img src={preview} alt="Search input" className="w-full h-full object-cover"/>
            </div>
            <button data-testid="image-search-reset" onClick={reset} className="btn btn-outline w-full">
              <RotateCcw size={14}/> Try another image
            </button>
            {result?.identified && (
              <div className="border border-line bg-bg-2 p-5 space-y-3">
                <div className="label-tiny">AI Identified</div>
                <p className="text-sm leading-relaxed">{result.identified.description}</p>
                {result.identified.category && result.identified.category !== "unknown" && (
                  <div className="pt-3 border-t border-line">
                    <div className="label-tiny mb-2">Category</div>
                    <Link to={`/shop?category=${result.identified.category}`} className="pill pill-primary capitalize">
                      <Tag size={10}/> {result.identified.category.replace("-", " ")}
                    </Link>
                  </div>
                )}
                {result.identified.keywords?.length > 0 && (
                  <div className="pt-3 border-t border-line">
                    <div className="label-tiny mb-2">Keywords</div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.identified.keywords.map((k, i) => (
                        <span key={i} className="pill pill-muted !lowercase">{k}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>

          {/* Right: results */}
          <section>
            {busy && (
              <div className="border border-line bg-bg-2 p-16 text-center">
                <Sparkles size={32} className="mx-auto text-accent-c animate-pulse mb-4"/>
                <div className="font-display text-2xl">Analyzing your image…</div>
                <p className="text-sm text-muted-c mt-2">Identifying gear and searching the catalog.</p>
              </div>
            )}
            {err && <div data-testid="image-search-error" className="border border-red-200 bg-red-50 text-red-700 p-4">{err}</div>}
            {!busy && result && result.matches?.length > 0 && (
              <>
                <div className="flex items-end justify-between mb-5">
                  <div>
                    <div className="label-tiny mb-1">Catalog matches</div>
                    <h2 className="font-display text-3xl">{result.match_count} item{result.match_count===1?"":"s"} from our store</h2>
                  </div>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                  {result.matches.map(p => <ProductCard key={p.id} p={p}/>)}
                </div>
              </>
            )}
            {!busy && result && result.matches?.length === 0 && (
              <div className="border border-line bg-bg-2 p-10 text-center">
                <div className="font-display text-2xl">{result.identified.is_camping_gear ? "No close match found" : "That doesn't look like camping gear"}</div>
                <p className="text-sm text-muted-c mt-3">
                  {result.identified.is_camping_gear
                    ? "We couldn't find a close match in our catalog. Try Browse our shop for the full collection."
                    : "Try a photo of a tent, backpack, lantern, or any camping item — anything trail-worthy."}
                </p>
                <Link to="/shop" className="btn btn-primary mt-5">Browse all gear</Link>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tips */}
      {!preview && (
        <div className="mt-12 grid sm:grid-cols-3 gap-4">
          {[
            { t: "Use clear, well-lit photos", d: "The product should be the main subject." },
            { t: "One item at a time", d: "Group shots can confuse the AI." },
            { t: "Any angle works", d: "Front, side, packed — our AI handles all of it." },
          ].map((t, i) => (
            <div key={i} className="border border-line bg-bg-2 p-5">
              <div className="font-semibold text-sm">{t.t}</div>
              <p className="text-xs text-muted-c mt-1">{t.d}</p>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
