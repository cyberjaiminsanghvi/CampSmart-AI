/**
 * Sticky glassmorphism navigation header with cart, wishlist, user menu.
 */
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ShoppingCart, Heart, User, Search, Menu, X, LogOut, Package, MessageCircle, Camera, Bell, ArrowLeft } from "lucide-react";
import { useStore } from "@/lib/store";
import api, { inr } from "@/lib/api";
import { timeAgo } from "@/lib/utils";

export default function Nav() {
  const { user, cartCount, setAuthOpen, setAuthMode, setCartOpen, logout, setChatOpen } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sug, setSug] = useState([]);
  const [userMenu, setUserMenu] = useState(false);
  
  // Notification States
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  
  const navigate = useNavigate();
  const location = useLocation();
  const userMenuRef = useRef(null);

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const { data } = await api.get("/notifications");
      setNotifications(data);
    } catch {}
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 10000);
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    if (!q) { setSug([]); return; }
    const t = setTimeout(async () => {
      try { const { data } = await api.get("/search/suggest", { params: { q } }); setSug(data); } catch {}
    }, 220);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const h = (e) => { 
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenu(false); 
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const markAsRead = async (notifId) => {
    try {
      await api.post(`/notifications/${notifId}/read`);
      setNotifications(prev => prev.map(n => n.id === notifId ? { ...n, read: true } : n));
    } catch {}
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const onSearch = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    navigate(`/shop?q=${encodeURIComponent(q)}`);
    setSearchOpen(false); setSug([]); setQ("");
  };

  return (
    <>
      <header className="glass-nav sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-5 lg:px-8 h-16 flex items-center gap-6">
          <Link to="/" data-testid="nav-logo" className="flex items-center gap-2 mr-2">
          <div className="w-8 h-8 bg-primary flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M3 21l9-18 9 18M3 21h18M8 21l4-8 4 8"/></svg>
          </div>
          <span className="font-display text-2xl text-main">CampSmart</span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          <Link to="/" data-testid="nav-home" className="text-main hover:text-primary-c transition-colors whitespace-nowrap">Home</Link>
          <Link to="/shop" data-testid="nav-shop" className="text-main hover:text-primary-c transition-colors whitespace-nowrap">Shop</Link>

          <Link to="/shop?trending=true" data-testid="nav-trending" className="text-main hover:text-primary-c transition-colors whitespace-nowrap">Trending</Link>
          <Link to="/blog" data-testid="nav-blog" className="text-main hover:text-primary-c transition-colors whitespace-nowrap">Field Notes</Link>
          <Link to="/about" data-testid="nav-about" className="text-main hover:text-primary-c transition-colors whitespace-nowrap">About</Link>
        </nav>

        <div className="flex-1" />

        <button data-testid="nav-search-btn" onClick={() => setSearchOpen(true)} className="btn-ghost btn !px-3 !py-2" aria-label="Search">
          <Search size={18} />
        </button>

        <button data-testid="nav-ai-chat-btn" onClick={() => setChatOpen(true)} className="hidden sm:inline-flex items-center gap-2 text-sm font-semibold text-primary-c hover:text-[#1E4320] whitespace-nowrap">
          <MessageCircle size={18} /> Ask AI
        </button>

        {/* Notifications Icon & Bell Dropdown */}
        {user && (
          <div className="relative" ref={notifRef}>
            <button
              data-testid="nav-notifications-btn"
              onClick={() => setNotifOpen(v => !v)}
              className="btn-ghost btn !px-3 !py-2 relative"
              aria-label="Notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-accent text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-bg-2 border border-line shadow-lg z-50 overflow-hidden font-sans">
                <div className="px-4 py-3 border-b border-line flex justify-between items-center">
                  <span className="font-bold text-xs uppercase tracking-wider text-muted-c">Notifications</span>
                  {unreadCount > 0 && <span className="text-[10px] bg-primary/10 text-primary-c px-2 py-0.5 rounded-full font-bold">{unreadCount} new</span>}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-line">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-c">No notifications yet.</div>
                  ) : (
                    notifications.map(n => (
                      <div
                        key={n.id}
                        onClick={() => !n.read && markAsRead(n.id)}
                        className={`p-4 transition-colors cursor-pointer text-xs ${!n.read ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-muted"}`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <span className={`font-bold ${!n.read ? "text-main" : "text-muted-c"}`}>{n.title}</span>
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0 mt-1"/>}
                        </div>
                        <p className="text-muted-c mt-1 leading-normal">{n.message}</p>
                        <span className="text-[9px] text-muted-c opacity-75 mt-1 block">{timeAgo(n.created_at)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <Link to="/wishlist" data-testid="nav-wishlist" className="btn-ghost btn !px-3 !py-2 relative" aria-label="Wishlist">
          <Heart size={18} />
        </Link>

        <button data-testid="nav-cart-btn" onClick={() => setCartOpen(true)} className="btn-ghost btn !px-3 !py-2 relative" aria-label="Cart">
          <ShoppingCart size={18} />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-accent text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">{cartCount}</span>
          )}
        </button>

        {user && user.id ? (
          <div className="relative" ref={userMenuRef}>
            <button data-testid="nav-user-btn" onClick={() => setUserMenu(v => !v)} className="btn-ghost btn !px-3 !py-2">
              <User size={18} />
            </button>
            {userMenu && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-bg-2 border border-line shadow-lg fade-up">
                <div className="px-4 py-3 border-b border-line">
                  <div className="text-xs text-muted-c">Signed in as</div>
                  <div className="font-semibold text-sm truncate">{user.email}</div>
                </div>
                <Link to="/account" data-testid="user-menu-account" onClick={() => setUserMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-muted"><User size={14}/> Account</Link>
                <Link to="/orders" data-testid="user-menu-orders" onClick={() => setUserMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-muted"><Package size={14}/> My Orders</Link>
                {user.role === "admin" && (
                  <Link to="/admin" data-testid="user-menu-admin" onClick={() => setUserMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-muted text-primary-c font-semibold">Admin Console</Link>
                )}
                <button data-testid="user-menu-logout" onClick={() => { setUserMenu(false); logout(); navigate("/"); }} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-muted text-left border-t border-line">
                  <LogOut size={14}/> Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <button data-testid="nav-signin-btn" onClick={() => { setAuthMode("login"); setAuthOpen(true); }} className="btn btn-primary">
            Sign in
          </button>
        )}

        <button data-testid="nav-mobile-toggle" onClick={() => setMenuOpen(v => !v)} className="md:hidden btn-ghost btn !px-3 !py-2">
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Search overlay */}
      {searchOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center p-6" onClick={() => setSearchOpen(false)}>
          <div className="w-full max-w-2xl mt-20" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={onSearch} className="bg-bg-2 border border-line p-4">
              <div className="flex items-center gap-3">
                <Search size={20} className="text-muted-c"/>
                <input data-testid="search-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tents, backpacks, lanterns..." className="input border-0 focus:!shadow-none text-lg"/>
                <button type="button" onClick={() => setSearchOpen(false)} className="btn-ghost btn !px-2 !py-2"><X size={18}/></button>
              </div>
              <Link
                to="/visual-search"
                onClick={() => setSearchOpen(false)}
                data-testid="search-visual-cta"
                className="mt-3 flex items-center gap-3 p-3 border border-dashed border-line hover:border-primary hover:bg-muted transition-colors group">
                <div className="w-9 h-9 bg-primary text-white flex items-center justify-center flex-shrink-0">
                  <Camera size={16}/>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">Search by image</div>
                  <div className="text-xs text-muted-c">Upload a photo — AI finds matching gear</div>
                </div>
                <span className="pill pill-accent">NEW</span>
              </Link>
              {sug.length > 0 && (
                <div className="mt-3 border-t border-line pt-3 space-y-1">
                  {sug.map((s) => (
                    <Link key={s.slug} to={`/product/${s.slug}`} onClick={() => setSearchOpen(false)} className="flex items-center gap-3 p-2 hover:bg-muted">
                      <img src={s.images?.[0]} alt="" className="w-10 h-10 object-cover" />
                      <div className="flex-1">
                        <div className="text-sm font-medium">{s.name}</div>
                        <div className="text-xs text-muted-c">{inr(s.price)}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {menuOpen && (
        <div className="md:hidden border-t border-line bg-bg-2">
          <div className="px-5 py-3 flex flex-col gap-3 text-sm font-medium">
            <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link>
            <Link to="/shop" onClick={() => setMenuOpen(false)}>Shop</Link>

            <Link to="/blog" onClick={() => setMenuOpen(false)}>Field Notes</Link>
            <Link to="/about" onClick={() => setMenuOpen(false)}>About</Link>
          </div>
        </div>
      )}
      </header>

      {location.pathname !== "/" && (
        <button 
          onClick={() => navigate(-1)} 
          className="fixed bottom-6 left-6 z-50 flex items-center gap-2 px-4 py-2.5 bg-bg-2 border border-line text-main shadow-lg hover:shadow-xl hover:border-primary rounded-full font-semibold transition-all duration-300 transform hover:-translate-y-0.5"
          title="Go Back"
        >
          <ArrowLeft size={16} className="text-primary-c" />
          <span>Back</span>
        </button>
      )}
    </>
  );
}
