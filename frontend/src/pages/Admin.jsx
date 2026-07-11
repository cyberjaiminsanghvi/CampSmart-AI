/**
 * Admin Console - dashboard, products, orders, users, coupons.
 */
import React, { useEffect, useState, useCallback } from "react";
import { Link, Routes, Route, useNavigate, NavLink } from "react-router-dom";
import { LayoutDashboard, Package, ShoppingBag, Users, Tag, Plus, Trash2, ArrowLeft, TrendingUp, IndianRupee, Boxes, X, Upload, Pencil, AlertTriangle, Check, Eye, Pause, Play, Clock, Lock, ShieldAlert } from "lucide-react";
import api, { inr } from "@/lib/api";
import { useStore } from "@/lib/store";
import PasswordInput from "@/components/ui/PasswordInput";

function Sidebar() {
  const link = ({ isActive }) => `flex items-center gap-3 px-4 py-2.5 text-sm font-medium ${isActive ? "bg-primary text-white" : "text-main hover:bg-muted"}`;
  return (
    <aside className="w-60 border-r border-line bg-bg-2 min-h-screen p-4 sticky top-0">
      <Link to="/" className="flex items-center gap-2 mb-6 px-4">
        <ArrowLeft size={14}/> <span className="font-display text-xl">CampSmart</span>
      </Link>
      <nav className="space-y-1">
        <NavLink end to="/admin" className={link} data-testid="admin-nav-dashboard"><LayoutDashboard size={16}/> Dashboard</NavLink>
        <NavLink to="/admin/products" className={link} data-testid="admin-nav-products"><Package size={16}/> Products</NavLink>
        <NavLink to="/admin/orders" className={link} data-testid="admin-nav-orders"><ShoppingBag size={16}/> Orders</NavLink>
        <NavLink to="/admin/users" className={link} data-testid="admin-nav-users"><Users size={16}/> Users</NavLink>
        <NavLink to="/admin/coupons" className={link} data-testid="admin-nav-coupons"><Tag size={16}/> Coupons</NavLink>
      </nav>
    </aside>
  );
}

function StatCard({ icon, label, value, hint }) {
  return (
    <div className="border border-line bg-bg-2 p-5">
      <div className="flex items-center justify-between">
        <span className="label-tiny">{label}</span>
        <span className="text-primary-c">{icon}</span>
      </div>
      <div className="font-display text-4xl mt-3">{value}</div>
      {hint && <div className="text-xs text-muted-c mt-1">{hint}</div>}
    </div>
  );
}

function AdminPage({ loading, error, onRetry, children }) {
  if (error) {
    const isForbidden = error.response?.status === 403;
    const isUnauthorized = error.response?.status === 401;

    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center animate-fade-in">
        <div className="w-16 h-16 bg-red-50 border border-red-200 rounded-full flex items-center justify-center mb-4 text-red-600">
          {isForbidden ? <ShieldAlert size={32} /> : isUnauthorized ? <Lock size={32} /> : <AlertTriangle size={32} />}
        </div>
        <h2 className="font-display text-2xl font-bold mb-2">
          {isForbidden ? "Access Denied" : isUnauthorized ? "Session Expired" : "An Error Occurred"}
        </h2>
        <p className="text-muted-c max-w-md mb-6 text-sm">
          {isForbidden 
            ? "You do not have permission to view this section of the Admin Console. Please verify your admin credentials."
            : isUnauthorized 
              ? "Your session has expired or is invalid. Please log in again to restore access."
              : error.message || "Failed to load data from the server."}
        </p>
        <div className="flex gap-4">
          <Link to="/" className="btn btn-secondary">Go to Home</Link>
          {onRetry && (
            <button onClick={onRetry} className="btn btn-primary">Try Again</button>
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <span className="spinner w-8 h-8 text-primary" />
        <p className="text-sm text-muted-c mt-4">Loading console data...</p>
      </div>
    );
  }

  return children;
}

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStats = useCallback(() => {
    setLoading(true);
    setError(null);
    let active = true;
    api.get("/admin/stats")
      .then(({ data }) => {
        if (active) {
          setStats(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err);
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const cancel = loadStats();
    return cancel;
  }, [loadStats]);

  const statusMeta = {
    confirmed:  { color: "#2C5F2D", label: "Confirmed",  hint: "Just placed" },
    processing: { color: "#D97757", label: "Processing", hint: "Being packed" },
    shipped:    { color: "#4A3B32", label: "Shipped",    hint: "On the way" },
    delivered:  { color: "#5C5046", label: "Delivered",  hint: "Reached camper" },
    cancelled:  { color: "#E53E3E", label: "Cancelled",  hint: "Cancelled order" },
  };

  return (
    <AdminPage loading={loading} error={error} onRetry={loadStats}>
      {stats && (
        <div className="p-8 space-y-8 animate-fade-in">
          <div>
            <div className="label-tiny mb-2">Overview</div>
            <h1 className="font-display text-4xl mb-6">Dashboard</h1>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={<IndianRupee size={18}/>} label="Revenue" value={inr(stats.revenue)}/>
              <StatCard icon={<ShoppingBag size={18}/>} label="Orders" value={stats.total_orders}/>
              <StatCard icon={<Boxes size={18}/>} label="Products" value={stats.total_products}/>
              <StatCard icon={<Users size={18}/>} label="Customers" value={stats.total_users}/>
            </div>
          </div>
          
          <div>
            <h2 className="font-display text-xl mb-4">Payment & Order Operations</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={<Check size={18} className="text-primary-c"/>} label="Successful Payments" value={stats.successful_payments || 0}/>
              <StatCard icon={<Clock size={18} className="text-amber-500"/>} label="Pending Payments" value={stats.pending_payments || 0}/>
              <StatCard icon={<AlertTriangle size={18} className="text-red-500"/>} label="Failed Payments" value={stats.failed_payments || 0}/>
              <StatCard icon={<Trash2 size={18} className="text-red-500"/>} label="Cancelled Orders" value={stats.cancelled_orders || 0}/>
              <StatCard icon={<Eye size={18} className="text-orange-500"/>} label="Refund Requests" value={stats.refund_requests || 0} hint="Pending action"/>
              <StatCard icon={<Package size={18} className="text-blue-500"/>} label="Return Requests" value={stats.return_requests || 0} hint="Pending review"/>
              <StatCard icon={<Boxes size={18}/>} label="COD Orders" value={stats.cod_orders || 0}/>
              <StatCard icon={<ShoppingBag size={18}/>} label="Online Payments" value={stats.online_payments || 0}/>
            </div>
          </div>

          <div className="border border-line bg-bg-2 p-6">
            <div className="flex items-baseline justify-between mb-5">
              <div className="label-tiny">Orders by status</div>
              <div className="text-xs text-muted-c">Total: <b className="text-main">{stats.total_orders}</b></div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {Object.entries(statusMeta).map(([key, meta]) => {
                const count = stats.orders_by_status[key] || 0;
                const pct = stats.total_orders > 0 ? Math.round((count / stats.total_orders) * 100) : 0;
                return (
                  <div key={key} className="border border-line p-4 bg-bg overflow-hidden" style={{ borderTop: `3px solid ${meta.color}` }}>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: meta.color }}/>
                      <span className="text-[10px] font-bold tracking-[0.14em] uppercase truncate" style={{ color: meta.color }}>{meta.label}</span>
                    </div>
                    <div className="font-display text-4xl leading-none mt-3">{count}</div>
                    <div className="text-[11px] text-muted-c mt-2 leading-tight truncate">
                      {meta.hint} <span className="text-main font-semibold">· {pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </AdminPage>
  );
}

function ImageUploader({ images, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = React.useRef(null);

  const upload = async (files) => {
    setErr(""); setBusy(true);
    try {
      const next = [...images];
      for (const f of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", f);
        const { data } = await api.post("/admin/upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
        const backendBase = (process.env.REACT_APP_BACKEND_URL || "http://localhost:8000").replace(/\/api$/, "");
        const absolute = data.url.startsWith("http") ? data.url : `${backendBase}${data.url}`;
        next.push(absolute);
      }
      onChange(next);
    } catch (e) {
      setErr(e.response?.data?.detail || "Upload failed");
    } finally { setBusy(false); }
  };

  const removeAt = (i) => onChange(images.filter((_, idx) => idx !== i));

  return (
    <div>
      <div className="label-tiny block mb-2">Images</div>
      <div className="grid grid-cols-4 gap-2">
        {images.map((src, i) => (
          <div key={i} className="relative aspect-square border border-line group">
            <img src={src} alt="" className="w-full h-full object-cover"/>
            <button type="button" data-testid={`prod-img-remove-${i}`} onClick={() => removeAt(i)} className="absolute top-1 right-1 w-6 h-6 bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><X size={12}/></button>
            {i === 0 && <span className="absolute bottom-1 left-1 pill pill-primary !text-[9px] !py-0.5 !px-1.5">Cover</span>}
          </div>
        ))}
        <button
          type="button"
          data-testid="prod-img-upload-btn"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="aspect-square border-2 border-dashed border-line hover:border-primary text-muted-c hover:text-primary-c flex flex-col items-center justify-center gap-1 text-xs">
          {busy ? <span className="spinner !border-secondary"/> : <><Upload size={20}/>Upload</>}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple onChange={(e) => e.target.files && upload(e.target.files)} className="hidden" data-testid="prod-img-file-input"/>
      <p className="text-xs text-muted-c mt-2">PNG / JPG / WEBP up to 5MB. First image is the cover.</p>
      {err && <p className="text-xs text-red-700 mt-1">{err}</p>}
    </div>
  );
}

const EMPTY_PROD = { name: "", slug: "", description: "", price: 0, category_slug: "tents", brand: "CampSmart", images: [], stock: 10, featured: false, trending: false, compare_at_price: "", weight: "", material: "" };

function ProductsAdmin() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);    // create modal
  const [editing, setEditing] = useState(null); // product being edited
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState(EMPTY_PROD);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [confirmDel, setConfirmDel] = useState(null);
  const [delBusy, setDelBusy] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    let active = true;
    Promise.all([
      api.get("/products?limit=200"),
      api.get("/categories")
    ])
    .then(([{ data: prodData }, { data: catData }]) => {
      if (active) {
        setItems(prodData.items || []);
        setCats(catData || []);
        setLoading(false);
      }
    })
    .catch((err) => {
      if (active) {
        setError(err);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const loadOnlyProducts = useCallback(() => {
    let active = true;
    api.get("/products?limit=200")
      .then(({ data }) => {
        if (active) setItems(data.items || []);
      })
      .catch((err) => {
        console.error("Failed to load products:", err);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const cancel = loadData();
    return cancel;
  }, [loadData]);

  const startCreate = () => { setForm({ ...EMPTY_PROD, category_slug: cats[0]?.slug || "tents" }); setEditing(null); setOpen(true); };
  const startEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || "", slug: p.slug || "", description: p.description || "",
      price: p.price ?? 0, compare_at_price: p.compare_at_price ?? "",
      category_slug: p.category_slug || "tents", brand: p.brand || "",
      images: p.images || [], stock: p.stock ?? 0,
      featured: !!p.featured, trending: !!p.trending,
      weight: p.weight || "", material: p.material || "",
    });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const body = {
        ...form,
        price: +form.price,
        stock: +form.stock,
        compare_at_price: form.compare_at_price === "" || form.compare_at_price === null ? null : +form.compare_at_price,
        colors: [], sizes: [],
      };
      if (editing) {
        await api.put(`/admin/products/${editing.id}`, body);
      } else {
        await api.post("/admin/products", body);
      }
      setOpen(false); setEditing(null); setForm(EMPTY_PROD);
      loadOnlyProducts();
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        alert(detail.map(d => `${d.loc ? d.loc.join('.') : 'field'}: ${d.msg}`).join('\n'));
      } else {
        alert(detail || "Save failed");
      }
    } finally { setSaving(false); }
  };

  const del = (p) => setConfirmDel(p);
  const doDelete = async () => {
    if (!confirmDel) return;
    setDelBusy(true);
    try {
      await api.delete(`/admin/products/${confirmDel.id}`);
      setConfirmDel(null);
      loadOnlyProducts();
    } catch (err) {
      alert(err.response?.data?.detail || "Delete failed");
    } finally { setDelBusy(false); }
  };

  return (
    <AdminPage loading={loading} error={error} onRetry={loadData}>
      <div className="p-8 animate-fade-in">
        <div className="flex items-center justify-between mb-6">
          <div><div className="label-tiny mb-1">Inventory</div><h1 className="font-display text-4xl">Products</h1></div>
          <button data-testid="admin-new-product" onClick={startCreate} className="btn btn-primary"><Plus size={14}/> New product</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Image</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Flags</th><th></th></tr></thead>
            <tbody>
              {items.map(p => (
                <tr key={p.id} data-testid={`admin-product-row-${p.slug}`}>
                  <td><img src={p.images?.[0]} alt="" className="w-12 h-12 object-cover border border-line"/></td>
                  <td className="font-medium">{p.name}</td>
                  <td className="text-muted-c">{p.category_slug}</td>
                  <td>{inr(p.price)}</td>
                  <td>{p.stock}</td>
                  <td className="space-x-1">
                    {p.featured && <span className="pill pill-primary">featured</span>}
                    {p.trending && <span className="pill pill-accent">trending</span>}
                  </td>
                  <td>
                    <div className="flex items-center gap-3">
                      <button data-testid={`admin-edit-product-${p.slug}`} onClick={() => startEdit(p)} className="inline-flex items-center gap-1 px-3 py-1.5 border border-line text-xs font-semibold hover:border-primary hover:text-primary-c"><Pencil size={12}/> Edit</button>
                      <button data-testid={`admin-delete-product-${p.slug}`} onClick={() => del(p)} className="inline-flex items-center gap-1 px-3 py-1.5 border border-line text-xs font-semibold text-accent-c hover:bg-accent hover:text-white hover:border-accent"><Trash2 size={12}/> Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {open && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setOpen(false)}>
            <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="bg-bg-2 border border-line w-full max-w-2xl p-6 space-y-3 my-8">
              <div className="flex justify-between items-center mb-2">
                <h2 className="font-display text-2xl">{editing ? `Edit · ${editing.name}` : "New product"}</h2>
                <button type="button" onClick={() => setOpen(false)}><X size={18}/></button>
              </div>
              <ImageUploader images={form.images} onChange={(imgs) => setForm({...form, images: imgs})}/>
              <input data-testid="prod-name-input" required placeholder="Name" value={form.name}
                onChange={(e) => setForm({...form, name: e.target.value, slug: editing ? form.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g,"-")})} className="input"/>
              <input required placeholder="Slug" value={form.slug} onChange={(e) => setForm({...form, slug: e.target.value})} className="input"/>
              <textarea required placeholder="Description" rows={3} value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} className="input"/>
              <div className="grid grid-cols-3 gap-3">
                <input data-testid="prod-price-input" required type="number" step="0.01" placeholder="Price" value={form.price} onChange={(e) => setForm({...form, price: e.target.value})} className="input"/>
                <input type="number" step="0.01" placeholder="Compare-at price" value={form.compare_at_price ?? ""} onChange={(e) => setForm({...form, compare_at_price: e.target.value})} className="input"/>
                <input required type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm({...form, stock: e.target.value})} className="input"/>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={form.category_slug} onChange={(e) => setForm({...form, category_slug: e.target.value})} className="input">
                  {cats.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
                <input placeholder="Brand" value={form.brand} onChange={(e) => setForm({...form, brand: e.target.value})} className="input"/>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Weight (e.g. 1.2 kg)" value={form.weight} onChange={(e) => setForm({...form, weight: e.target.value})} className="input"/>
                <input placeholder="Material" value={form.material} onChange={(e) => setForm({...form, material: e.target.value})} className="input"/>
              </div>
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({...form, featured: e.target.checked})}/> Featured</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.trending} onChange={(e) => setForm({...form, trending: e.target.checked})}/> Trending</label>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost flex-1">Cancel</button>
                <button data-testid="prod-save-btn" type="submit" disabled={saving} className="btn btn-primary flex-1">
                  {saving ? <span className="spinner"/> : editing ? "Save changes" : "Create product"}
                </button>
              </div>
            </form>
          </div>
        )}

        {confirmDel && (
          <div data-testid="confirm-delete-product-modal" className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4" onClick={() => !delBusy && setConfirmDel(null)}>
            <div onClick={(e) => e.stopPropagation()} className="bg-bg-2 border border-line w-full max-w-md p-6 fade-up">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-accent/15 text-accent-c flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={24}/>
                </div>
                <div>
                  <h2 className="font-display text-2xl">Delete product?</h2>
                  <p className="text-sm text-muted-c mt-1">
                    <b className="text-main">{confirmDel.name}</b> will be removed from the catalog. This can't be undone.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button data-testid="confirm-delete-product-cancel" onClick={() => setConfirmDel(null)} disabled={delBusy} className="btn btn-ghost flex-1">Cancel</button>
                <button data-testid="confirm-delete-product-confirm" onClick={doDelete} disabled={delBusy} className="btn btn-accent flex-1">
                  {delBusy ? <span className="spinner"/> : <><Trash2 size={14}/> Delete product</>}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminPage>
  );
}

function OrdersAdmin() {
  const [orders, setOrders] = useState([]);
  const [confirmDel, setConfirmDel] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState("");
  const [viewing, setViewing] = useState(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Custom States
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [refundBusy, setRefundBusy] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    let active = true;
    api.get("/admin/orders")
      .then(({ data }) => {
        if (active) {
          setOrders(data || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err);
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  const loadOnlyOrders = useCallback(() => {
    let active = true;
    api.get("/admin/orders")
      .then(({ data }) => {
        if (active) setOrders(data || []);
      })
      .catch((err) => {
        console.error("Failed to load orders:", err);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const cancel = loadData();
    return cancel;
  }, [loadData]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 3500); };
  
  const setStatus = async (id, status) => { 
    try {
      await api.put(`/admin/orders/${id}/status`, null, { params: { status } }); 
      loadOnlyOrders(); 
      if (viewing && viewing.id === id) {
        const updated = await api.get(`/orders/${id}`);
        setViewing(updated.data);
      }
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to update status");
    }
  };

  const handleAdminCancel = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post(`/admin/orders/${viewing.id}/cancel`, { reason: cancelReason });
      setViewing(data);
      setShowCancelDialog(false);
      setCancelReason("");
      loadOnlyOrders();
      showToast("Order cancelled by administrator");
    } catch (err) {
      alert(err.response?.data?.message || err.response?.data?.detail || "Failed to cancel order");
    }
  };

  const handleProcessRefund = async () => {
    setRefundBusy(true);
    try {
      const { data } = await api.post(`/admin/orders/${viewing.id}/refund`, { amount: viewing.total });
      setViewing(data);
      loadOnlyOrders();
      showToast("Refund processed successfully!");
    } catch (err) {
      alert(err.response?.data?.message || err.response?.data?.detail || "Failed to process refund");
    } finally {
      setRefundBusy(false);
    }
  };

  const handleUpdateReturnStatus = async (orderId, status) => {
    try {
      const { data } = await api.put(`/admin/orders/${orderId}/return-status?status=${status}`);
      if (viewing && viewing.id === orderId) {
        setViewing(data);
      }
      loadOnlyOrders();
      showToast(`Return request ${status}`);
    } catch (err) {
      alert(err.response?.data?.detail || err.response?.data?.message || "Failed to update return status");
    }
  };

  const doDelete = async () => {
    if (!confirmDel) return;
    setDelBusy(true); setDelErr("");
    try {
      await api.delete(`/admin/orders/${confirmDel.id}`);
      const num = confirmDel.order_number;
      setConfirmDel(null);
      loadOnlyOrders();
      showToast(`Order #${num} deleted`);
    } catch (e) {
      setDelErr(e.response?.data?.detail || "Failed to delete order");
    } finally { setDelBusy(false); }
  };

  const filteredOrders = orders.filter(o => {
    const hasReturn = o.return_status && o.return_status !== "none";
    if (statusFilter === "returns") return hasReturn;
    if (statusFilter === "all") return !hasReturn;
    return o.status === statusFilter && !hasReturn;
  });

  return (
    <AdminPage loading={loading} error={error} onRetry={loadData}>
      <div className="p-8 animate-fade-in">
        <div className="label-tiny mb-1">Logistics</div>
        <h1 className="font-display text-4xl mb-6">Orders</h1>

        {toast && (
          <div data-testid="admin-orders-toast" className="fixed top-20 right-6 z-50 bg-primary text-white px-5 py-3 shadow-lg fade-up flex items-center gap-2">
            <Check size={16}/> {toast}
          </div>
        )}

        {/* Status Filters */}
        <div className="flex flex-wrap gap-2 mb-6">
          {["all", "returns", "confirmed", "processing", "shipped", "delivered", "cancelled"].map(status => (
            <button
              key={status}
              data-testid={`filter-${status}`}
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-1.5 border text-xs font-semibold uppercase tracking-wider transition-all ${statusFilter === status ? "bg-primary border-primary text-white" : "border-line bg-bg-2 text-muted-c hover:border-primary"}`}
            >
              {status}
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="border border-line bg-bg-2 p-12 text-center text-muted-c">No orders in this status category.</div>
        ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Date</th><th className="!text-right">Actions</th></tr></thead>
            <tbody>
              {filteredOrders.map(o => (
                <tr key={o.id} data-testid={`admin-order-row-${o.order_number}`}>
                  <td className="font-mono text-xs">
                    #{o.order_number}
                    {o.return_status === "requested" && (
                      <span className="ml-2 inline-block px-1.5 py-0.5 bg-orange-100 text-orange-800 text-[10px] font-bold uppercase rounded">Return Req</span>
                    )}
                  </td>
                  <td>{o.user_email}</td>
                  <td>{o.items.length}</td>
                  <td className="font-semibold">{inr(o.total)}</td>
                  <td>
                    <select 
                      data-testid={`admin-order-status-${o.order_number}`} 
                      value={o.status} 
                      onChange={(e) => setStatus(o.id, e.target.value)} 
                      disabled={o.status === "cancelled"}
                      className="input !py-1 !text-xs !w-auto disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {["pending","confirmed","processing","shipped","delivered","cancelled"].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="text-xs text-muted-c">{new Date(o.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="flex items-center justify-end gap-2">
                      {o.return_status === "requested" && (
                        <>
                          <button onClick={() => handleUpdateReturnStatus(o.id, "approved")} title="Approve Return" className="px-2 py-1.5 border border-green-500 text-green-600 hover:bg-green-50 rounded text-[10px] font-bold uppercase tracking-wide">Approve</button>
                          <button onClick={() => handleUpdateReturnStatus(o.id, "rejected")} title="Reject Return" className="px-2 py-1.5 border border-red-400 text-red-500 hover:bg-red-50 rounded text-[10px] font-bold uppercase tracking-wide">Reject</button>
                        </>
                      )}
                      <button
                        data-testid={`admin-view-order-${o.order_number}`}
                        onClick={() => setViewing(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 border border-line text-xs font-semibold hover:border-primary hover:text-primary-c">
                        <Eye size={12}/> View
                      </button>
                      <button
                        data-testid={`admin-delete-order-${o.order_number}`}
                        onClick={() => setConfirmDel(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 border border-line text-xs font-semibold text-accent-c hover:bg-accent hover:text-white hover:border-accent">
                        <Trash2 size={12}/> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}

        {/* Order detail modal */}
        {viewing && (
          <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setViewing(null)}>
            <div onClick={(e) => e.stopPropagation()} className="bg-bg-2 border border-line w-full max-w-2xl p-6 my-8 space-y-4 shadow-xl">
              <div className="flex items-start justify-between">
                <div>
                  <div className="label-tiny">Order</div>
                  <h2 className="font-display text-3xl">#{viewing.order_number}</h2>
                  <div className="text-xs text-muted-c mt-1">{new Date(viewing.created_at).toLocaleString()} · {viewing.user_email}</div>
                </div>
                <button onClick={() => setViewing(null)}><X size={20}/></button>
              </div>
              
              <div className="border-t border-line pt-4">
                <div className="label-tiny mb-3">Items</div>
                <ul className="space-y-2">
                  {viewing.items.map((i, idx) => (
                    <li key={idx} className="flex items-center gap-3 text-sm">
                      {i.image && <img src={i.image} alt="" className="w-12 h-12 object-cover border border-line"/>}
                      <div className="flex-1">
                        <div className="font-semibold">{i.name}</div>
                        <div className="text-xs text-muted-c">Qty {i.quantity} · {inr(i.price)}</div>
                      </div>
                      <div className="font-bold">{inr(i.price * i.quantity)}</div>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div className="border-t border-line pt-4 space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-c">Subtotal</span><span>{inr(viewing.subtotal)}</span></div>
                {viewing.discount > 0 && <div className="flex justify-between text-primary-c"><span>Discount</span><span>–{inr(viewing.discount)}</span></div>}
                <div className="flex justify-between"><span className="text-muted-c">Shipping</span><span>{inr(viewing.shipping)}</span></div>
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-line"><span>Total</span><span>{inr(viewing.total)}</span></div>
              </div>

              {/* Payment & Refund Info */}
              <div className="border-t border-line pt-4 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="label-tiny mb-1.5">Payment details</div>
                  <div><b>Method:</b> <span className="uppercase">{viewing.payment_method || "cod"}</span></div>
                  <div><b>Status:</b> <span className="capitalize">{viewing.payment_status || "pending"}</span></div>
                  {viewing.payment_date && <div><b>Paid At:</b> {new Date(viewing.payment_date).toLocaleString()}</div>}
                </div>
                <div>
                  <div className="label-tiny mb-1.5">Refund status</div>
                  <div><b>Status:</b> <span className="capitalize">{viewing.refund_status || "none"}</span></div>
                  {viewing.refund_amount > 0 && <div><b>Amount:</b> {inr(viewing.refund_amount)}</div>}
                </div>
              </div>

              {/* Cancellation details */}
              {viewing.status === "cancelled" && (
                <div className="border border-red-200 bg-red-50/50 p-4 text-xs text-red-850 rounded">
                  <span className="font-bold text-red-700 block mb-1">Cancellation Log</span>
                  <div><b>Cancelled By:</b> <span className="capitalize">{viewing.cancelled_by || "unknown"}</span></div>
                  {viewing.cancelled_at && <div><b>Cancelled At:</b> {new Date(viewing.cancelled_at).toLocaleString()}</div>}
                  {viewing.cancellation_reason && <div><b>Reason:</b> {viewing.cancellation_reason}</div>}
                </div>
              )}

              {/* Return details */}
              {viewing.return_status && viewing.return_status !== "none" && (
                <div className={`border p-4 text-sm rounded ${viewing.return_status === "requested" ? "border-orange-200 bg-orange-50/50" : viewing.return_status === "rejected" ? "border-red-200 bg-red-50/50" : "border-green-200 bg-green-50/50"}`}>
                  <span className="font-bold block mb-1">Return Request</span>
                  <div><b>Status:</b> <span className="capitalize font-semibold">{viewing.return_status}</span></div>
                  {viewing.return_reason && <div><b>Reason:</b> {viewing.return_reason}</div>}
                  {viewing.return_status === "requested" && (
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => handleUpdateReturnStatus(viewing.id, "approved")} className="btn btn-outline border-green-600 text-green-700 hover:bg-green-50 text-xs px-3 py-1">Approve Return</button>
                      <button onClick={() => handleUpdateReturnStatus(viewing.id, "rejected")} className="btn btn-outline border-red-500 text-red-600 hover:bg-red-50 text-xs px-3 py-1">Reject Return</button>
                    </div>
                  )}
                  {viewing.return_status === "approved" && (
                    <div className="mt-3">
                      <button onClick={() => handleUpdateReturnStatus(viewing.id, "completed")} className="btn btn-primary text-xs px-3 py-1">Mark Return Completed</button>
                    </div>
                  )}
                </div>
              )}

              <div className="border-t border-line pt-4">
                <div className="label-tiny mb-2">Ship to</div>
                <div className="text-sm">{viewing.address.full_name}<br/>{viewing.address.line1}<br/>{viewing.address.city}, {viewing.address.state} {viewing.address.zip}<br/>{viewing.address.phone}</div>
              </div>

              {/* Admin cancellation dialog form */}
              {showCancelDialog && (
                <div className="border border-line p-4 bg-bg space-y-3">
                  <h3 className="font-bold text-sm">Reason for Administrator Cancellation</h3>
                  <textarea
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="E.g., Out of stock, customer requested..."
                    className="input h-16 py-1.5 text-xs"
                  />
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setShowCancelDialog(false)} className="btn btn-ghost !py-1 !px-3 text-xs">Keep Order</button>
                    <button type="button" onClick={handleAdminCancel} className="btn btn-primary bg-red-650 text-white !py-1 !px-3 text-xs">Confirm Cancel</button>
                  </div>
                </div>
              )}

              {/* Admin actions inside modal */}
              <div className="border-t border-line pt-4 flex gap-3">
                {viewing.status !== "cancelled" && !["shipped", "delivered"].includes(viewing.status) && !showCancelDialog && (
                  <button
                    onClick={() => setShowCancelDialog(true)}
                    className="btn btn-outline border-red-500 text-red-500 hover:bg-red-50 flex-1"
                  >
                    Cancel Order
                  </button>
                )}
                {viewing.status === "cancelled" && viewing.payment_status === "paid" && viewing.refund_status === "pending" && (
                  <button
                    onClick={handleProcessRefund}
                    disabled={refundBusy}
                    className="btn btn-primary bg-orange-600 hover:bg-orange-700 text-white flex-1"
                  >
                    {refundBusy ? <span className="spinner"/> : "Process Refund"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Delete confirmation */}
        {confirmDel && (
          <div data-testid="confirm-delete-order-modal" className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4" onClick={() => !delBusy && setConfirmDel(null)}>
            <div onClick={(e) => e.stopPropagation()} className="bg-bg-2 border border-line w-full max-w-md p-6 fade-up">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-accent/15 text-accent-c flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={24}/>
                </div>
                <div>
                  <h2 className="font-display text-2xl">Delete order?</h2>
                  <p className="text-sm text-muted-c mt-1">
                    Order <b className="text-main font-mono">#{confirmDel.order_number}</b> ({inr(confirmDel.total)}) will be permanently removed from the system. This will not refund the customer — handle that separately. This can't be undone.
                  </p>
                </div>
              </div>
              {delErr && <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 mb-3">{delErr}</div>}
              <div className="flex gap-3">
                <button data-testid="confirm-delete-order-cancel" onClick={() => setConfirmDel(null)} disabled={delBusy} className="btn btn-ghost flex-1">Cancel</button>
                <button data-testid="confirm-delete-order-confirm" onClick={doDelete} disabled={delBusy} className="btn btn-accent flex-1">
                  {delBusy ? <span className="spinner"/> : <><Trash2 size={14}/> Delete order</>}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminPage>
  );
}

function UsersAdmin() {
  const { user: currentUser } = useStore();
  const [users, setUsers] = useState([]);
  const [editing, setEditing] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null); // user object to delete
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [toast, setToast] = useState("");
  const [form, setForm] = useState({ name: "", role: "customer", password: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    let active = true;
    api.get("/admin/users")
      .then(({ data }) => {
        if (active) {
          setUsers(data || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err);
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  const loadOnlyUsers = useCallback(() => {
    let active = true;
    api.get("/admin/users")
      .then(({ data }) => {
        if (active) setUsers(data || []);
      })
      .catch((err) => {
        console.error("Failed to load users:", err);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const cancel = loadData();
    return cancel;
  }, [loadData]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const openEdit = (u) => {
    setEditing(u);
    setSaveErr("");
    setForm({ name: u.name, role: u.role, password: "" });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaveBusy(true);
    setSaveErr("");
    try {
      const body = { name: form.name, role: form.role };
      if (form.password) body.password = form.password;
      await api.put(`/admin/users/${editing.id}`, body);
      setEditing(null);
      loadOnlyUsers();
      showToast(`User updated: ${form.name}`);
    } catch (err) {
      setSaveErr(err.response?.data?.message || err.response?.data?.detail || err.message || "Failed to update user details");
    } finally {
      setSaveBusy(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDel) return;
    setDelBusy(true); setDelErr("");
    try {
      await api.delete(`/admin/users/${confirmDel.id}`);
      const email = confirmDel.email;
      setConfirmDel(null);
      loadOnlyUsers();
      showToast(`Deleted ${email}`);
    } catch (e) {
      setDelErr(e.response?.data?.detail || "Failed to delete user");
    } finally { setDelBusy(false); }
  };

  return (
    <AdminPage loading={loading} error={error} onRetry={loadData}>
      <div className="p-8 animate-fade-in">
        <div className="label-tiny mb-1">Community</div>
        <h1 className="font-display text-4xl mb-6">Users</h1>

        {toast && (
          <div data-testid="admin-toast" className="fixed top-20 right-6 z-50 bg-primary text-white px-5 py-3 shadow-lg fade-up flex items-center gap-2">
            <Check size={16}/> {toast}
          </div>
        )}

        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th className="!text-right">Actions</th></tr></thead>
            <tbody>{users.map(u => {
              const isPrimaryAdmin = u.email === "admin@campsmart.ai";
              const isSelf = u.id === currentUser?.id;
              const canDelete = !isPrimaryAdmin && !isSelf;
              return (
              <tr key={u.id} data-testid={`admin-user-row-${u.email}`}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td><span className={`pill ${u.role === "admin" ? "pill-primary" : "pill-muted"}`}>{u.role}</span></td>
                <td className="text-xs text-muted-c">{new Date(u.created_at).toLocaleDateString()}</td>
                <td>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      data-testid={`admin-edit-user-${u.email}`}
                      onClick={() => openEdit(u)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-line text-xs font-semibold hover:border-primary hover:text-primary-c">
                      <Pencil size={12}/> Edit
                    </button>
                    <button
                      data-testid={`admin-delete-user-${u.email}`}
                      onClick={() => canDelete && setConfirmDel(u)}
                      disabled={!canDelete}
                      title={isPrimaryAdmin ? "Primary admin cannot be deleted" : isSelf ? "You cannot delete your own account" : "Delete user"}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-line text-xs font-semibold text-accent-c hover:bg-accent hover:text-white hover:border-accent disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-accent-c disabled:hover:border-line">
                      <Trash2 size={12}/> Delete
                    </button>
                  </div>
                </td>
              </tr>);
            })}</tbody>
          </table>
        </div>

        {editing && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => !saveBusy && setEditing(null)}>
            <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="bg-bg-2 border border-line w-full max-w-md p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-display text-2xl">Edit user</h2>
                <button type="button" disabled={saveBusy} onClick={() => !saveBusy && setEditing(null)}><X size={18}/></button>
              </div>
              <div className="text-xs text-muted-c">{editing.email}</div>
              
              {saveErr && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">
                  {saveErr}
                </div>
              )}
              
              <div>
                <label className="label-tiny block mb-2">Name</label>
                <input data-testid="edit-user-name" required disabled={saveBusy} value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} className="input"/>
              </div>
              <div>
                <label className="label-tiny block mb-2">Role</label>
                <select data-testid="edit-user-role" disabled={saveBusy || editing.email === "admin@campsmart.ai"} value={form.role} onChange={(e) => setForm({...form, role: e.target.value})} className="input">
                  <option value="customer">Customer</option>
                  <option value="admin">Admin</option>
                </select>
                {editing.email === "admin@campsmart.ai" && <div className="text-xs text-muted-c mt-1">Primary admin role is locked.</div>}
              </div>
              <div>
                <label className="label-tiny block mb-2">New password (optional)</label>
                <PasswordInput data-testid="edit-user-password" placeholder="Leave blank to keep current" disabled={saveBusy} minLength={6} value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} className="input"/>
              </div>
              <div className="flex gap-3">
                <button type="button" disabled={saveBusy} onClick={() => setEditing(null)} className="btn btn-ghost flex-1">Cancel</button>
                <button data-testid="edit-user-save" disabled={saveBusy} type="submit" className="btn btn-primary flex-1">
                  {saveBusy ? <span className="spinner"/> : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        )}

        {confirmDel && (
          <div data-testid="confirm-delete-modal" className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4" onClick={() => !delBusy && setConfirmDel(null)}>
            <div onClick={(e) => e.stopPropagation()} className="bg-bg-2 border border-line w-full max-w-md p-6 fade-up">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-accent/15 text-accent-c flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={24}/>
                </div>
                <div>
                  <h2 className="font-display text-2xl">Delete user?</h2>
                  <p className="text-sm text-muted-c mt-1">
                    You're about to permanently delete <b className="text-main">{confirmDel.email}</b>. Their cart and wishlist will also be removed. This cannot be undone.
                  </p>
                </div>
              </div>
              {delErr && <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 mb-3">{delErr}</div>}
              <div className="flex gap-3">
                <button data-testid="confirm-delete-cancel" type="button" onClick={() => setConfirmDel(null)} disabled={delBusy} className="btn btn-ghost flex-1">Cancel</button>
                <button data-testid="confirm-delete-confirm" type="button" onClick={doDelete} disabled={delBusy} className="btn btn-accent flex-1">
                  {delBusy ? <span className="spinner"/> : <><Trash2 size={14}/> Delete user</>}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminPage>
  );
}

function CouponsAdmin() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ code: "", discount_percent: 10, description: "", active: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    let active = true;
    api.get("/admin/coupons")
      .then(({ data }) => {
        if (active) {
          setItems(data || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err);
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  const loadOnlyCoupons = useCallback(() => {
    let active = true;
    api.get("/admin/coupons")
      .then(({ data }) => {
        if (active) setItems(data || []);
      })
      .catch((err) => {
        console.error("Failed to load coupons:", err);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const cancel = loadData();
    return cancel;
  }, [loadData]);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/coupons", { ...form, discount_percent: +form.discount_percent });
      setForm({ code: "", discount_percent: 10, description: "", active: true });
      loadOnlyCoupons();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to add coupon");
    }
  };

  const toggle = async (code) => {
    try {
      await api.put(`/admin/coupons/${code}/toggle`);
      loadOnlyCoupons();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to toggle coupon");
    }
  };

  const remove = async (code) => {
    if (!window.confirm("Delete coupon?")) return;
    try {
      await api.delete(`/admin/coupons/${code}`);
      loadOnlyCoupons();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to delete coupon");
    }
  };

  return (
    <AdminPage loading={loading} error={error} onRetry={loadData}>
      <div className="p-8 animate-fade-in">
        <div className="label-tiny mb-1">Promotions</div>
        <h1 className="font-display text-4xl mb-6">Coupons</h1>
        <form onSubmit={save} className="border border-line p-5 bg-bg-2 grid sm:grid-cols-4 gap-3 mb-6">
          <input data-testid="coupon-code-input" required placeholder="CODE" value={form.code} onChange={(e) => setForm({...form, code: e.target.value.toUpperCase()})} className="input"/>
          <input required type="number" placeholder="% off" value={form.discount_percent} onChange={(e) => setForm({...form, discount_percent: e.target.value})} className="input"/>
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} className="input"/>
          <button data-testid="coupon-save" type="submit" className="btn btn-primary">Add coupon</button>
        </form>
        <div className="table-wrap">
          <table><thead><tr><th>Code</th><th>Discount</th><th>Description</th><th>Status</th><th className="!text-right">Actions</th></tr></thead>
          <tbody>{items.map(c => (
            <tr key={c.id}>
              <td className="font-mono font-bold">{c.code}</td>
              <td>{c.discount_percent}%</td>
              <td>{c.description}</td>
              <td><span className={`pill ${c.active ? "pill-primary" : "pill-muted"}`}>{c.active ? "active" : "inactive"}</span></td>
              <td>
                <div className="flex items-center justify-end gap-2">
                  <button onClick={() => toggle(c.code)} className="btn-ghost btn !px-2 !py-1 text-xs" title={c.active ? "Pause" : "Play"}>
                    {c.active ? <Pause size={14}/> : <Play size={14}/>}
                  </button>
                  <button onClick={() => remove(c.code)} className="btn-ghost btn !px-2 !py-1 text-xs text-red-600 hover:text-red-700" title="Delete">
                    <Trash2 size={14}/>
                  </button>
                </div>
              </td>
            </tr>
          ))}</tbody></table>
        </div>
      </div>
    </AdminPage>
  );
}

export default function Admin() {
  const { user } = useStore();
  const navigate = useNavigate();
  useEffect(() => {
    if (user === false || (user && user.role !== "admin")) navigate("/");
  }, [user, navigate]);
  if (!user || user.role !== "admin") return null;
  return (
    <div className="flex bg-bg">
      <Sidebar/>
      <div className="flex-1">
        <Routes>
          <Route index element={<Dashboard/>}/>
          <Route path="products" element={<ProductsAdmin/>}/>
          <Route path="orders" element={<OrdersAdmin/>}/>
          <Route path="users" element={<UsersAdmin/>}/>
          <Route path="coupons" element={<CouponsAdmin/>}/>
        </Routes>
      </div>
    </div>
  );
}
