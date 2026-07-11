/**
 * Account, Wishlist, About, Blog, FAQ, Contact - lightweight pages
 */
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, MapPin, Phone, Tent, Mountain, ChevronDown, Plus } from "lucide-react";
import api from "@/lib/api";
import { useStore } from "@/lib/store";
import PasswordInput from '@/components/ui/PasswordInput';
import AddressForm from "@/components/AddressForm";
import AddressCard from "@/components/AddressCard";
import ProductCard from "@/components/ProductCard";
import { toast } from "sonner";

export function Account() {
  const { user, setUser, requireAuth, logout, addresses, addAddress, updateAddress, deleteAddress, setDefaultAddress } = useStore();
  const [activeTab, setActiveTab] = useState("profile"); // profile, security, addresses
  
  // Profile settings state
  const [name, setName] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);

  // Security (password) state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securityErr, setSecurityErr] = useState("");

  // Address state
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingAddr, setEditingAddr] = useState(null);
  const [addrBusy, setAddrBusy] = useState(false);

  useEffect(() => {
    if (user === false) {
      requireAuth();
    } else if (user) {
      setName(user.name || "");
    }
  }, [user, requireAuth]);

  if (!user) return null;

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name cannot be empty");
      return;
    }
    setProfileBusy(true);
    try {
      const { data } = await api.put("/users/profile", { name });
      setUser(data);
      toast.success("Profile name updated successfully!");
    } catch (err) {
      // The interceptor will toast automatically
    } finally {
      setProfileBusy(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setSecurityErr("");
    if (!currentPassword) {
      setSecurityErr("Please enter your current password");
      return;
    }
    if (newPassword.length < 6) {
      setSecurityErr("New password must be at least 6 characters long");
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityErr("New passwords do not match");
      return;
    }
    
    setSecurityBusy(true);
    try {
      await api.post("/users/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      }, { hideToast: true });
      toast.success("Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setSecurityErr(err.response?.data?.detail || err.response?.data?.message || err.message || "Failed to change password");
    } finally {
      setSecurityBusy(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-5 py-10">
      <div className="label-tiny mb-2">Profile</div>
      <h1 className="font-display text-5xl mb-8">{user.name}</h1>
      
      {/* Tab Navigation */}
      <div className="flex border-b border-line mb-8 gap-6">
        <button
          onClick={() => setActiveTab("profile")}
          className={`py-3 text-sm font-semibold relative ${activeTab === "profile" ? "text-primary-c font-bold" : "text-muted-c"}`}
        >
          Profile Details
          {activeTab === "profile" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
        </button>
        <button
          onClick={() => setActiveTab("security")}
          className={`py-3 text-sm font-semibold relative ${activeTab === "security" ? "text-primary-c font-bold" : "text-muted-c"}`}
        >
          Security
          {activeTab === "security" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
        </button>
        <button
          onClick={() => setActiveTab("addresses")}
          className={`py-3 text-sm font-semibold relative ${activeTab === "addresses" ? "text-primary-c font-bold" : "text-muted-c"}`}
        >
          My Addresses
          {activeTab === "addresses" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
        </button>
      </div>

      {/* Tab Contents */}
      <div className="grid md:grid-cols-[1fr_300px] gap-8">
        <div className="space-y-6">
          {activeTab === "profile" && (
            <form onSubmit={handleProfileSubmit} className="border border-line p-6 bg-bg-2 space-y-4">
              <h2 className="font-display text-2xl mb-4">Edit Profile</h2>
              <div>
                <label className="label-tiny block mb-2">Name</label>
                <input
                  data-testid="profile-name-input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input"
                  placeholder="Your Name"
                  disabled={profileBusy}
                />
              </div>
              <div>
                <label className="label-tiny block mb-2">Email Address (Read-only)</label>
                <input
                  value={user.email}
                  disabled
                  className="input bg-muted cursor-not-allowed opacity-70"
                />
              </div>
              <button
                data-testid="profile-save-btn"
                type="submit"
                disabled={profileBusy}
                className="btn btn-primary w-full flex items-center justify-center gap-2"
              >
                {profileBusy ? <span className="spinner" /> : "Save Changes"}
              </button>
            </form>
          )}

          {activeTab === "security" && (
            <form onSubmit={handlePasswordSubmit} className="border border-line p-6 bg-bg-2 space-y-4">
              <h2 className="font-display text-2xl mb-4">Change Password</h2>
              <div>
                <label className="label-tiny block mb-2">Current Password</label>
                <PasswordInput
                  data-testid="current-password-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  disabled={securityBusy}
                  className="input"
                  placeholder="••••••••"
                />
              </div>
              <div>
                <label className="label-tiny block mb-2">New Password</label>
                <PasswordInput
                  data-testid="new-password-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  disabled={securityBusy}
                  className="input"
                  placeholder="•••••••• (min 6 chars, both letters and numbers)"
                />
              </div>
              <div>
                <label className="label-tiny block mb-2">Confirm New Password</label>
                <PasswordInput
                  data-testid="confirm-password-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  disabled={securityBusy}
                  className="input"
                  placeholder="••••••••"
                />
              </div>
              {securityErr && <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">{securityErr}</div>}
              <button
                data-testid="password-save-btn"
                type="submit"
                disabled={securityBusy}
                className="btn btn-primary w-full flex items-center justify-center gap-2"
              >
                {securityBusy ? <span className="spinner" /> : "Change Password"}
              </button>
            </form>
          )}

          {activeTab === "addresses" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl">My Addresses</h2>
                <button
                  onClick={() => { setEditingAddr(null); setShowAddrForm(true); }}
                  className="btn btn-primary flex items-center gap-1.5 text-sm"
                >
                  <Plus size={16} /> Add Address
                </button>
              </div>

              {addresses.length === 0 ? (
                <div className="border border-line p-10 text-center bg-bg-2">
                  <MapPin className="mx-auto mb-3 text-muted-c" size={40} />
                  <p className="font-display text-xl mb-2">No addresses yet</p>
                  <p className="text-sm text-muted-c mb-4">Add your first address to make checkout faster.</p>
                  <button
                    onClick={() => { setEditingAddr(null); setShowAddrForm(true); }}
                    className="btn btn-primary"
                  >
                    Add Your First Address
                  </button>
                </div>
              ) : (
                <div className="grid sm:grid-cols-1 lg:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <AddressCard
                      key={addr.id}
                      address={addr}
                      isOnly={addresses.length === 1}
                      onEdit={(a) => { setEditingAddr(a); setShowAddrForm(true); }}
                      onDelete={async (id) => {
                        try { 
                          await deleteAddress(id); 
                        } catch (err) {
                          const msg = err.response?.data?.detail || err.response?.data?.message || "Failed to delete address";
                          toast.error(msg);
                        }
                      }}
                      onSetDefault={async (id) => {
                        try { await setDefaultAddress(id); } catch {}
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Address Form Modal */}
              {showAddrForm && (
                <AddressForm
                  address={editingAddr}
                  busy={addrBusy}
                  onClose={() => { setShowAddrForm(false); setEditingAddr(null); }}
                  onSave={async (formData) => {
                    setAddrBusy(true);
                    try {
                      if (editingAddr) {
                        await updateAddress(editingAddr.id, formData);
                      } else {
                        await addAddress(formData);
                      }
                      setShowAddrForm(false);
                      setEditingAddr(null);
                    } catch {}
                    finally { setAddrBusy(false); }
                  }}
                />
              )}
            </div>
          )}
        </div>

        <aside className="border border-line p-6 bg-bg-2 h-fit space-y-4 text-sm">
          <h3 className="font-display text-xl border-b border-line pb-2">Account Info</h3>
          <div className="flex justify-between">
            <span className="text-muted-c">Role</span>
            <span className="font-semibold capitalize pill pill-muted">{user.role}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-c">Member since</span>
            <span className="font-medium">{new Date(user.created_at).toLocaleDateString()}</span>
          </div>
          {/* Default address summary */}
          {(() => {
            const def = addresses.find((a) => a.isDefault);
            return def ? (
              <div className="pt-3 border-t border-line">
                <span className="text-muted-c text-xs uppercase tracking-wider font-semibold">Default Address</span>
                <p className="text-xs mt-1 leading-relaxed">
                  {def.fullName}<br />
                  {def.houseNo}, {def.street}<br />
                  {def.city}, {def.state} – {def.pincode}
                </p>
              </div>
            ) : null;
          })()}
          <div className="pt-4 border-t border-line space-y-2">
            <Link to="/orders" className="btn btn-outline w-full text-center">My Orders</Link>
            <Link to="/wishlist" className="btn btn-outline w-full text-center">Wishlist</Link>
            <button
              data-testid="account-logout"
              onClick={logout}
              className="btn btn-ghost w-full hover:bg-red-50 hover:text-accent-c transition-colors"
            >
              Log Out
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}

export function Wishlist() {
  const { user, requireAuth } = useStore();
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (user === false) { requireAuth(); return; }
    if (user) api.get("/wishlist").then(({ data }) => setItems(data)).catch(() => {});
  }, [user, requireAuth]);
  if (!user) return null;
  return (
    <main className="max-w-7xl mx-auto px-5 py-10">
      <div className="label-tiny mb-2">Saved</div>
      <h1 className="font-display text-5xl mb-8">Your wishlist</h1>
      {items.length === 0 ? (
        <div className="border border-line p-10 text-center text-muted-c">Nothing saved yet. <Link to="/shop" className="text-primary-c font-semibold">Find gear</Link>.</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {items.map(it => it.product && <ProductCard key={it.id} p={it.product}/>)}
        </div>
      )}
    </main>
  );
}

export function About() {
  return (
    <main>
      <div className="relative h-[50vh] overflow-hidden">
        <img src="https://images.unsplash.com/photo-1455496231601-e6195da1f841?w=2000&q=80" alt="" className="absolute inset-0 w-full h-full object-cover"/>
        <div className="absolute inset-0 hero-overlay"/>
        <div className="absolute inset-0 flex items-end max-w-7xl mx-auto px-5 lg:px-8 pb-12 text-white">
          <div>
            <div className="label-tiny !text-white/80">Our story</div>
            <h1 className="font-display text-6xl mt-3">Built around the campfire.</h1>
          </div>
        </div>
      </div>
      <section className="max-w-3xl mx-auto px-5 py-20 prose-lg">
        <p className="text-xl text-main leading-relaxed">CampSmart AI started where every good story does: late at night, after a 22-mile day, around a quietly humming Glowstone lantern. We'd just spent six hours debating which sleeping bag was worth its weight on the JMT.</p>
        <p className="text-main leading-relaxed mt-6">We didn't want another faceless gear store. We wanted a shop run by people who actually packed, hiked, and pitched — paired with an AI that could match recommendations to real trip parameters, not just popularity rankings.</p>
        <p className="text-main leading-relaxed mt-6">Every item we carry is field-tested. Every recommendation our AI makes is grounded in current weather, your trip type, and what's actually in stock. No hype. No paid placements. Just gear that earns its place in your pack.</p>
        <div className="grid sm:grid-cols-3 gap-4 mt-12">
          {[{i:<Tent/>, l:"800+ products"}, {i:<Mountain/>, l:"12,000+ trail miles tested"}, {i:<Mail/>, l:"24/7 AI support"}].map((v, i) => (
            <div key={i} className="border border-line p-6 text-center">
              <div className="text-primary-c mb-2 flex justify-center">{v.i}</div>
              <div className="font-semibold">{v.l}</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

const POSTS = [
  { t: "Backpacking the Sierra: An AI-built pack list", img: "https://images.unsplash.com/photo-1455763916899-e8b50eca9967?w=940&q=80", date: "Jan 2026", excerpt: "We let CampSmart AI plan a 4-day JMT section. Here's what it nailed, and what we adjusted." },
  { t: "Tent buying guide: 4-season vs. 3-season", img: "https://images.pexels.com/photos/7832246/pexels-photo-7832246.jpeg?w=940", date: "Dec 2025", excerpt: "When to actually invest in a 4-season shelter, and when 3-season is more than enough." },
  { t: "Cooking on the trail: stove vs. canister vs. wood", img: "/images/cooking_on_the_trail.png", date: "Nov 2025", excerpt: "The trade-offs between three popular trail-cooking systems, with real weights." },
];

export function Blog() {
  return (
    <main className="max-w-7xl mx-auto px-5 py-10">
      <div className="label-tiny mb-2">Field notes</div>
      <h1 className="font-display text-5xl mb-10">From the wilderness desk.</h1>
      <div className="grid md:grid-cols-3 gap-6">
        {POSTS.map((p, i) => (
          <article key={i} className="gear-card group">
            <div className="aspect-[5/3] overflow-hidden"><img src={p.img} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/></div>
            <div className="p-6">
              <div className="label-tiny mb-2">{p.date}</div>
              <div className="font-display text-2xl">{p.t}</div>
              <p className="text-sm text-muted-c mt-3">{p.excerpt}</p>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

const FAQS = [
  { q: "How fast does CampSmart ship?", a: "Most orders ship within 24 hours. Standard delivery is 3-5 business days. Free shipping on orders over ₹999." },
  { q: "What's your return policy?", a: "30-day no-questions returns on unused gear. We cover return shipping for defects, you cover it for personal changes." },
  { q: "How does the AI assistant work?", a: "Our AI is trained on real camping expertise. Tell it about your trip — destination, season, group size, fitness level — and it'll recommend gear that actually matches." },
  { q: "Do you ship internationally?", a: "Yes, we ship to 28 countries. Duties and taxes are calculated at checkout." },
  { q: "Are coupons stackable?", a: "Coupons can't be combined, but free shipping over ₹999 stacks with any discount code." },
];

export function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <main className="max-w-3xl mx-auto px-5 py-10">
      <div className="label-tiny mb-2">Questions</div>
      <h1 className="font-display text-5xl mb-10">Frequently asked.</h1>
      <div className="border border-line bg-bg-2">
        {FAQS.map((f, i) => (
          <div key={i} className="border-b border-line last:border-b-0">
            <button data-testid={`faq-${i}`} onClick={() => setOpen(open === i ? -1 : i)} className="w-full flex items-center justify-between text-left p-5 hover:bg-muted">
              <span className="font-semibold">{f.q}</span>
              <ChevronDown size={18} className={`transition-transform ${open === i ? "rotate-180" : ""}`}/>
            </button>
            {open === i && <div className="px-5 pb-5 text-sm text-muted-c">{f.a}</div>}
          </div>
        ))}
      </div>
    </main>
  );
}

export function Contact() {
  const [sent, setSent] = useState(false);
  return (
    <main className="max-w-5xl mx-auto px-5 py-10 grid md:grid-cols-2 gap-10">
      <div>
        <div className="label-tiny mb-2">Reach out</div>
        <h1 className="font-display text-5xl mb-6">Drop us a line.</h1>
        <p className="text-muted-c mb-8">We answer real questions from real campers within 24 hours.</p>
        <ul className="space-y-3 text-sm">
          <li className="flex items-center gap-3"><Mail size={16} className="text-primary-c"/> hello@campsmart.ai</li>
          <li className="flex items-center gap-3"><Phone size={16} className="text-primary-c"/> +1 (555) 012-CAMP</li>
          <li className="flex items-center gap-3"><MapPin size={16} className="text-primary-c"/> 1812 Pine Ridge Way, Boulder CO</li>
        </ul>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); setSent(true); }} className="border border-line p-6 bg-bg-2 space-y-4 h-fit">
        {sent ? (
          <div className="text-center py-8"><p className="font-display text-2xl">Got it.</p><p className="text-muted-c mt-2">We'll be in touch within a day.</p></div>
        ) : (<>
          <input data-testid="contact-name" required placeholder="Your name" className="input"/>
          <input data-testid="contact-email" type="email" required placeholder="Email" className="input"/>
          <textarea data-testid="contact-message" required rows={5} placeholder="How can we help?" className="input"/>
          <button data-testid="contact-submit" type="submit" className="btn btn-primary w-full">Send message</button>
        </>)}
      </form>
    </main>
  );
}
