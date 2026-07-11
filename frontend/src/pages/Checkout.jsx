/**
 * Checkout page: saved address selector + manual entry + coupon + order summary + place order
 */
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, MapPin, Tag, CreditCard, Plus, Star } from "lucide-react";
import api, { fmtError, inr } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "sonner";
import AddressForm from "@/components/AddressForm";
if (typeof window !== "undefined") { window.toast = toast; }

export default function Checkout() {
  const { user, refreshCart, requireAuth, addresses, refreshAddresses, addAddress } = useStore();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [coupon, setCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [err, setErr] = useState("");
  const [placing, setPlacing] = useState(false);

  // Address mode: "saved" | "manual"
  const [addrMode, setAddrMode] = useState("saved");
  const [selectedAddrId, setSelectedAddrId] = useState(null);
  const [manualAddr, setManualAddr] = useState({ full_name: "", line1: "", city: "", state: "", zip: "", country: "India", phone: "" });
  const [saveManualAddr, setSaveManualAddr] = useState(false);
  const [showNewAddrForm, setShowNewAddrForm] = useState(false);
  const [addrFormBusy, setAddrFormBusy] = useState(false);

  // Payment States
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [showMockModal, setShowMockModal] = useState(false);
  const [mockMethod, setMockMethod] = useState("upi");
  const [mockOrderData, setMockOrderData] = useState(null);

  useEffect(() => {
    if (user === false) { requireAuth(); navigate("/"); return; }
    if (!user) return;
    api.get("/cart").then(({ data }) => setItems(data));
    refreshAddresses();
  }, [user, navigate, requireAuth, refreshAddresses]);

  // Auto-select default address
  useEffect(() => {
    if (addresses.length > 0 && !selectedAddrId) {
      const def = addresses.find((a) => a.isDefault);
      setSelectedAddrId(def ? def.id : addresses[0].id);
      setAddrMode("saved");
    } else if (addresses.length === 0) {
      setAddrMode("manual");
    }
  }, [addresses, selectedAddrId]);

  const subtotal = items.reduce((s, it) => s + (it.product?.price || 0) * it.quantity, 0);
  const shipping = subtotal > 999 ? 0 : 49;
  const total = Math.max(0, subtotal - discount + shipping);

  const applyCoupon = async () => {
    setErr("");
    if (!coupon) return;
    try {
      const { data } = await api.post("/coupons/validate", null, { params: { code: coupon } });
      setDiscount(+(subtotal * data.discount_percent / 100).toFixed(2));
    } catch (e) { setErr(fmtError(e.response?.data?.detail)); setDiscount(0); }
  };

  /**
   * Build the address object to send with the order.
   * If using a saved address, create a snapshot from the address data.
   * If using manual, use the flat fields.
   */
  const getOrderAddress = () => {
    if (addrMode === "saved") {
      const a = addresses.find((x) => x.id === selectedAddrId);
      if (!a) return null;
      return {
        full_name: a.fullName,
        phone: a.phone,
        line1: `${a.houseNo}, ${a.street}`,
        line2: a.landmark ? `Near ${a.landmark}` : "",
        area: a.area,
        city: a.city,
        state: a.state,
        zip: a.pincode,
        country: a.country,
        address_type: a.addressType,
        delivery_instructions: a.deliveryInstructions || "",
      };
    }
    return manualAddr;
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) { resolve(true); return; }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const place = async (e) => {
    e.preventDefault();
    const addr = getOrderAddress();
    if (!addr) {
      setErr("Please select or enter a delivery address.");
      return;
    }
    // Validate manual address
    if (addrMode === "manual") {
      if (!addr.full_name || !addr.line1 || !addr.city || !addr.state || !addr.zip || !addr.phone) {
        setErr("Please fill in all required address fields.");
        return;
      }
    }

    setPlacing(true); setErr("");

    // If manual + save checkbox, save to profile first
    if (addrMode === "manual" && saveManualAddr) {
      try {
        await addAddress({
          fullName: addr.full_name, phone: addr.phone,
          houseNo: addr.line1?.split(",")[0]?.trim() || addr.line1,
          street: addr.line1?.split(",").slice(1).join(",").trim() || "",
          area: addr.area || addr.city, city: addr.city,
          state: addr.state, country: addr.country || "India",
          pincode: addr.zip, addressType: "Home",
        });
      } catch {} // Non-blocking — toast shown by store
    }

    if (paymentMethod === "cod") {
      try {
        const { data } = await api.post("/checkout", { address: addr, coupon_code: coupon || null, payment_method: "cod" });
        refreshCart();
        navigate(`/orders/${data.id}?placed=1`);
      } catch (e) { setErr(fmtError(e.response?.data?.detail) || e.message); }
      finally { setPlacing(false); }
    } else {
      // Razorpay online checkout
      try {
        const { data } = await api.post("/payment/create-order", { coupon_code: coupon || null });
        if (data.key_id === "rzp_test_mock_123") {
          setMockOrderData({ ...data, _addr: addr });
          setShowMockModal(true);
          setPlacing(false);
        } else {
          const loaded = await loadRazorpayScript();
          if (!loaded) {
            setErr("Failed to load Razorpay Payment Gateway. Check internet connectivity.");
            setPlacing(false);
            return;
          }
          const options = {
            key: data.key_id,
            amount: data.amount * 100,
            currency: data.currency,
            name: "CampSmart AI",
            description: "Gear Purchase",
            order_id: data.razorpay_order_id,
            handler: async function (response) {
              try {
                const verifyRes = await api.post("/payment/verify", {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  address: addr,
                  coupon_code: coupon || null,
                });
                refreshCart();
                navigate(`/orders/${verifyRes.data.id}?placed=1`);
              } catch (e) {
                setErr("Payment verification failed: " + (e.response?.data?.message || "Invalid signature"));
              } finally { setPlacing(false); }
            },
            modal: {
              ondismiss: function () {
                setPlacing(false);
                window.toast?.error("Payment modal cancelled");
              }
            },
            prefill: { name: user.name, email: user.email },
            theme: { color: "#2C5F2D" },
          };
          const rzp = new window.Razorpay(options);
          rzp.open();
        }
      } catch (e) {
        setErr(fmtError(e.response?.data?.detail) || e.message);
        setPlacing(false);
      }
    }
  };

  const handleMockSuccess = async () => {
    setShowMockModal(false);
    setPlacing(true);
    const addr = mockOrderData?._addr || getOrderAddress();
    try {
      const mockPayId = "pay_mock_" + Math.random().toString(36).substring(2, 14);
      const mockSig = `mock_sig_${mockOrderData.razorpay_order_id}_${mockPayId}`;
      const { data } = await api.post("/payment/verify", {
        razorpay_order_id: mockOrderData.razorpay_order_id,
        razorpay_payment_id: mockPayId,
        razorpay_signature: mockSig,
        address: addr,
        coupon_code: coupon || null,
      });
      refreshCart();
      navigate(`/orders/${data.id}?placed=1`);
    } catch (e) {
      setErr(fmtError(e.response?.data?.message || e.response?.data?.detail) || "Signature verification failed.");
    } finally { setPlacing(false); }
  };

  const handleMockFailure = () => {
    setShowMockModal(false);
    setErr("Payment declined by user/issuer.");
  };

  if (!user) return null;

  return (
    <main className="max-w-7xl mx-auto px-5 lg:px-8 py-10">
      <div className="label-tiny mb-2">Final ascent</div>
      <h1 className="font-display text-5xl mb-8">Checkout</h1>
      {items.length === 0 ? (
        <div className="border border-line p-10 text-center text-muted-c">Your pack is empty. <a href="/shop" className="text-primary-c font-semibold">Browse gear</a>.</div>
      ) : (
        <form onSubmit={place} className="grid lg:grid-cols-[1fr_400px] gap-10">
          <div className="space-y-8">
            {/* ── Address Section ── */}
            <section>
              <div className="flex items-center gap-2 mb-4"><MapPin size={18} className="text-primary-c"/><h2 className="font-display text-2xl">Ship to</h2></div>

              {/* Saved addresses */}
              {addresses.length > 0 && (
                <div className="space-y-3 mb-4">
                  <div className="flex items-center gap-4 mb-2">
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input type="radio" name="addr_mode" value="saved" checked={addrMode === "saved"} onChange={() => setAddrMode("saved")} className="accent-primary" />
                      Use saved address
                    </label>
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input type="radio" name="addr_mode" value="manual" checked={addrMode === "manual"} onChange={() => setAddrMode("manual")} className="accent-primary" />
                      Enter address manually
                    </label>
                  </div>

                  {addrMode === "saved" && (
                    <div className="space-y-2">
                      {addresses.map((a) => (
                        <label
                          key={a.id}
                          className={`flex items-start gap-3 p-4 border cursor-pointer transition-all ${
                            selectedAddrId === a.id ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-line bg-bg-2 hover:border-primary/50"
                          }`}
                        >
                          <input
                            type="radio" name="saved_addr"
                            value={a.id}
                            checked={selectedAddrId === a.id}
                            onChange={() => setSelectedAddrId(a.id)}
                            className="mt-1 accent-primary"
                          />
                          <div className="flex-1 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{a.fullName}</span>
                              {a.isDefault && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase bg-primary text-white px-1.5 py-0.5">
                                  <Star size={8} fill="currentColor" /> Default
                                </span>
                              )}
                              <span className="pill pill-muted text-[10px]">{a.addressType}</span>
                            </div>
                            <p className="text-muted-c mt-1">
                              {a.houseNo}, {a.street}, {a.area}<br/>
                              {a.city}, {a.state} – {a.pincode}
                            </p>
                            <p className="text-muted-c text-xs mt-0.5">📞 {a.phone}</p>
                          </div>
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowNewAddrForm(true)}
                        className="btn btn-outline text-sm flex items-center gap-1.5 w-full justify-center"
                      >
                        <Plus size={14} /> Add a new address
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Manual address entry */}
              {addrMode === "manual" && (
                <div className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input data-testid="addr-name" required placeholder="Full name" value={manualAddr.full_name} onChange={(e) => setManualAddr({...manualAddr, full_name: e.target.value})} className="input sm:col-span-2"/>
                    <input data-testid="addr-line1" required placeholder="Street address" value={manualAddr.line1} onChange={(e) => setManualAddr({...manualAddr, line1: e.target.value})} className="input sm:col-span-2"/>
                    <input data-testid="addr-city" required placeholder="City" value={manualAddr.city} onChange={(e) => setManualAddr({...manualAddr, city: e.target.value})} className="input"/>
                    <input data-testid="addr-state" required placeholder="State" value={manualAddr.state} onChange={(e) => setManualAddr({...manualAddr, state: e.target.value})} className="input"/>
                    <input data-testid="addr-zip" required placeholder="PIN Code" value={manualAddr.zip} onChange={(e) => setManualAddr({...manualAddr, zip: e.target.value})} className="input"/>
                    <input data-testid="addr-phone" required placeholder="Phone" value={manualAddr.phone} onChange={(e) => setManualAddr({...manualAddr, phone: e.target.value})} className="input"/>
                  </div>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={saveManualAddr} onChange={(e) => setSaveManualAddr(e.target.checked)} className="accent-primary" />
                    Save this address to my account
                  </label>
                </div>
              )}
            </section>

            {/* ── Payment Method ── */}
            <section>
              <div className="flex items-center gap-2 mb-4"><CreditCard size={18} className="text-primary-c"/><h2 className="font-display text-2xl">Payment Method</h2></div>
              <div className="border border-line p-5 bg-bg-2 space-y-4">
                <label className="flex items-start gap-3 p-3 border border-line bg-bg-1/50 cursor-pointer hover:border-primary transition-all">
                  <input type="radio" name="payment_method" value="cod" checked={paymentMethod === "cod"} onChange={(e) => setPaymentMethod(e.target.value)} className="mt-1" />
                  <div>
                    <span className="font-bold text-sm">Cash on Delivery (COD)</span>
                    <p className="text-xs text-muted-c mt-0.5">Pay in cash upon delivery of your gear packages.</p>
                  </div>
                </label>
                <label className="flex items-start gap-3 p-3 border border-line bg-bg-1/50 cursor-pointer hover:border-primary transition-all">
                  <input type="radio" name="payment_method" value="razorpay" checked={paymentMethod === "razorpay"} onChange={(e) => setPaymentMethod(e.target.value)} className="mt-1" />
                  <div>
                    <span className="font-bold text-sm">Razorpay Online Payment</span>
                    <p className="text-xs text-muted-c mt-0.5">Secure payment via UPI, Credit/Debit Cards, Net Banking, and Wallets.</p>
                  </div>
                </label>
              </div>
            </section>
          </div>

          {/* ── Order Summary Sidebar ── */}
          <aside className="border border-line p-6 h-fit space-y-4 bg-bg-2">
            <h2 className="font-display text-2xl">Order summary</h2>
            <ul className="space-y-3 max-h-72 overflow-y-auto">
              {items.map(it => (
                <li key={it.id} className="flex gap-3 text-sm">
                  <img src={it.product?.images?.[0]} alt="" className="w-14 h-14 object-cover border border-line"/>
                  <div className="flex-1">
                    <div className="font-semibold leading-tight">{it.product?.name}</div>
                    <div className="text-xs text-muted-c">Qty {it.quantity}</div>
                  </div>
                  <div className="font-bold">{inr((it.product?.price || 0) * it.quantity)}</div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line pt-4">
              <div className="flex gap-2">
                <input data-testid="coupon-input" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Coupon (try CAMP10)" className="input"/>
                <button data-testid="coupon-apply" type="button" onClick={applyCoupon} className="btn btn-outline"><Tag size={14}/></button>
              </div>
              {discount > 0 && <div className="mt-2 text-sm text-primary-c">Coupon applied! –{inr(discount)}</div>}
            </div>
            <div className="border-t border-line pt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-c">Subtotal</span><span>{inr(subtotal)}</span></div>
              {discount > 0 && <div className="flex justify-between text-primary-c"><span>Discount</span><span>–{inr(discount)}</span></div>}
              <div className="flex justify-between"><span className="text-muted-c">Shipping</span><span>{shipping === 0 ? "Free" : inr(shipping)}</span></div>
              <div className="flex justify-between text-xl font-bold pt-2 border-t border-line"><span>Total</span><span>{inr(total)}</span></div>
            </div>
            {err && <div data-testid="checkout-error" className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">{err}</div>}
            <button data-testid="place-order-btn" type="submit" disabled={placing} className="btn btn-primary w-full">
              {placing ? <span className="spinner"/> : "Place order"}
            </button>
          </aside>
        </form>
      )}

      {/* Add New Address Form Modal (from checkout) */}
      {showNewAddrForm && (
        <AddressForm
          address={null}
          busy={addrFormBusy}
          onClose={() => setShowNewAddrForm(false)}
          onSave={async (formData) => {
            setAddrFormBusy(true);
            try {
              const newAddr = await addAddress(formData);
              setSelectedAddrId(newAddr.id);
              setAddrMode("saved");
              setShowNewAddrForm(false);
            } catch {}
            finally { setAddrFormBusy(false); }
          }}
        />
      )}

      {/* Mock Razorpay Payment Simulator Modal */}
      {showMockModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121620] text-white border border-[#2e3748] w-full max-w-md rounded-xl overflow-hidden shadow-2xl animate-fade-in font-sans">
            {/* Header */}
            <div className="bg-[#192030] px-6 py-4 flex items-center justify-between border-b border-[#2e3748]">
              <div className="flex items-center gap-2">
                <div className="bg-primary px-2.5 py-1 rounded text-white font-bold text-xs">CS</div>
                <div>
                  <h3 className="font-bold text-sm tracking-wide">CampSmart Checkout</h3>
                  <p className="text-[10px] text-[#2C5F2D] font-bold">Simulator Payment Gateway</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-muted-c">Amount</span>
                <p className="text-sm font-bold text-[#2C5F2D]">{inr(total)}</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="bg-[#1b2536] border border-[#2e3748] p-3 text-xs rounded text-primary-c flex items-start gap-2">
                <span className="bg-primary/20 text-[#2C5F2D] p-1 rounded font-bold text-[9px] uppercase">Simulation</span>
                <span>This page simulates the Razorpay Checkout modal. No actual transaction is processed.</span>
              </div>

              {/* Payment Methods */}
              <div className="space-y-3">
                <label className="text-[10px] uppercase font-bold text-muted-c tracking-wider block">Payment Options</label>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  {[
                    { id: "upi", label: "UPI (Paytm/GPay)", desc: "Simulate UPI direct pay" },
                    { id: "card", label: "Card (Visa/Mastercard)", desc: "Simulate Card billing" },
                    { id: "netbanking", label: "NetBanking", desc: "Simulate Bank transfer" },
                    { id: "wallet", label: "Wallets", desc: "Simulate Amazon/Paytm" },
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMockMethod(m.id)}
                      className={`p-3 border rounded-lg text-left transition-all ${mockMethod === m.id ? "border-primary bg-primary/10 text-white" : "border-[#2e3748] bg-[#1a2333] text-muted-c hover:border-[#42506b]"}`}
                    >
                      <p className="font-bold text-xs">{m.label}</p>
                      <p className="text-[9px] opacity-75 mt-0.5">{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="bg-[#192030] px-6 py-4 flex gap-3 border-t border-[#2e3748]">
              <button
                type="button"
                onClick={handleMockFailure}
                className="flex-1 py-2.5 rounded bg-red-600 hover:bg-red-700 transition-colors text-xs font-bold uppercase tracking-wider text-white"
              >
                Cancel / Fail
              </button>
              <button
                type="button"
                onClick={handleMockSuccess}
                className="flex-1 py-2.5 rounded bg-primary hover:bg-primary-dark transition-colors text-xs font-bold uppercase tracking-wider text-white"
              >
                Pay & Verify
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
