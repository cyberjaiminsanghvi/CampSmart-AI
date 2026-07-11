/**
 * Global app state: auth, cart count, wishlist set, addresses, ui (modals)
 */
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "@/lib/api";
import { toast } from "sonner";

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null); // null=unknown, false=guest, obj=user
  const [cartCount, setCartCount] = useState(0);
  const [wishlist, setWishlist] = useState(new Set());
  const [addresses, setAddresses] = useState([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [cartOpen, setCartOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  /* ── Cart ── */
  const refreshCart = useCallback(async () => {
    if (!user) { setCartCount(0); return; }
    try {
      const { data } = await api.get("/cart", { hideToast: true });
      setCartCount(data.reduce((s, i) => s + i.quantity, 0));
    } catch { setCartCount(0); }
  }, [user]);

  /* ── Wishlist ── */
  const refreshWishlist = useCallback(async () => {
    if (!user) { setWishlist(new Set()); return; }
    try {
      const { data } = await api.get("/wishlist", { hideToast: true });
      setWishlist(new Set(data.map((d) => d.product_id)));
    } catch { setWishlist(new Set()); }
  }, [user]);

  /* ── Addresses ── */
  const refreshAddresses = useCallback(async () => {
    if (!user) { setAddresses([]); return; }
    try {
      const { data } = await api.get("/profile/addresses", { hideToast: true });
      setAddresses(data || []);
    } catch { setAddresses([]); }
  }, [user]);

  const addAddress = async (addrData) => {
    const { data } = await api.post("/profile/address", addrData);
    await refreshAddresses();
    toast.success("Address added successfully!");
    return data;
  };

  const updateAddress = async (id, addrData) => {
    const { data } = await api.put(`/profile/address/${id}`, addrData);
    await refreshAddresses();
    toast.success("Address updated successfully!");
    return data;
  };

  const deleteAddress = async (id) => {
    await api.delete(`/profile/address/${id}`);
    await refreshAddresses();
    toast.success("Address deleted successfully!");
  };

  const setDefaultAddress = async (id) => {
    await api.patch(`/profile/address/${id}/default`);
    await refreshAddresses();
    toast.success("Default address updated!");
  };

  /* ── Auth init ── */
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/auth/me", { hideToast: true });
        setUser(data);
      } catch { setUser(false); }
    })();
  }, []);

  /* ── Refresh on user change ── */
  useEffect(() => {
    refreshCart();
    refreshWishlist();
    refreshAddresses();
  }, [user, refreshCart, refreshWishlist, refreshAddresses]);

  /* ── 401 handler ── */
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(false);
      setCartCount(0);
      setWishlist(new Set());
      setAddresses([]);
      setAuthMode("login");
      setAuthOpen(true);
    };
    window.addEventListener("auth_unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth_unauthorized", handleUnauthorized);
  }, []);

  /* ── Auth actions ── */
  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    if (data.token) localStorage.setItem("cs_token", data.token);
    setUser(data);
    // Smart welcome toast — first login vs returning user
    if (data.isFirstLogin) {
      toast.success(`🎉 Welcome to our store, ${data.name}! We're excited to have you here. Start exploring our amazing collection.`);
    } else {
      toast.success(`👋 Welcome back, ${data.name}! We're happy to see you again.`);
    }
    return data;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post("/auth/register", { name, email, password });
    if (data.token) localStorage.setItem("cs_token", data.token);
    setUser(data);
    return data;
  };

  const logout = async () => {
    try { await api.post("/auth/logout"); } catch {}
    localStorage.removeItem("cs_token");
    setUser(false);
    setCartCount(0);
    setWishlist(new Set());
    setAddresses([]);
  };

  const value = {
    user, setUser, login, register, logout,
    cartCount, refreshCart,
    wishlist, refreshWishlist,
    // Address management
    addresses, refreshAddresses,
    addAddress, updateAddress, deleteAddress, setDefaultAddress,
    // UI modals
    authOpen, setAuthOpen, authMode, setAuthMode,
    cartOpen, setCartOpen,
    chatOpen, setChatOpen,
    requireAuth: (cb) => {
      if (user && user.id) { cb && cb(); return true; }
      setAuthMode("login"); setAuthOpen(true); return false;
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
