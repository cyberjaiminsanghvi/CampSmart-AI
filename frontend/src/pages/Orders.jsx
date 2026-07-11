/**
 * Orders list + Order detail (tracking + invoice download)
 */
import React, { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Package, Check, Truck, Clock, Download, ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import api, { inr } from "@/lib/api";
import { useStore } from "@/lib/store";

import { toast } from "sonner";
if (typeof window !== "undefined") { window.toast = toast; }

const STATUSES = ["confirmed", "processing", "shipped", "delivered"];

export function buildTimelineStages(o) {
  const stages = [{ key: "placed", label: "Order Placed", done: true }];
  
  if (o.payment_method === "razorpay") {
    stages.push({
      key: "paid",
      label: o.payment_status === "paid" ? "Payment Completed" : "Payment Pending",
      done: o.payment_status === "paid"
    });
  }
  
  if (o.status === "cancelled") {
    stages.push({ key: "cancelled", label: "Cancelled", done: true });
    if (o.refund_status && o.refund_status !== "none") {
      stages.push({
        key: "refund",
        label: o.refund_status === "refunded" ? "Refunded" : `Refund: ${o.refund_status}`,
        done: o.refund_status === "refunded"
      });
    }
  } else {
    const statuses = ["confirmed", "processing", "shipped", "delivered"];
    const currentIdx = ["returned", "replaced"].includes(o.status) 
        ? statuses.length - 1 
        : statuses.indexOf(o.status);
    statuses.forEach((s, idx) => {
      stages.push({
        key: s,
        label: s === "confirmed" ? "Confirmed" : s === "processing" ? "Processing" : s === "shipped" ? "Shipped" : "Delivered",
        done: idx <= currentIdx
      });
    });
    if (o.return_status && o.return_status !== "none") {
      stages.push({
        key: "return",
        label: o.return_status === "requested" ? "Return Requested" : o.return_status === "approved" ? "Return Approved" : o.return_status === "rejected" ? "Return Rejected" : "Return Completed",
        done: o.return_status !== "requested"
      });
    }
  }
  return stages;
}

export function OrdersList() {
  const { user, requireAuth } = useStore();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedOrderId, setExpandedOrderId] = useState(null);

  const fetchOrders = () => {
    setLoading(true);
    setError(null);
    api.get("/orders")
      .then(({ data }) => {
        setOrders(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setError("Failed to fetch your orders. Please try again.");
        setLoading(false);
      });
  };

  useEffect(() => {
    if (user === false) { requireAuth(); return; }
    if (user) {
      fetchOrders();
    }
  }, [user, requireAuth]);

  if (!user) return null;

  if (loading) {
    return (
      <main className="max-w-5xl mx-auto px-5 lg:px-8 py-10 flex flex-col items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="text-muted-c text-sm">Loading your orders...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="max-w-5xl mx-auto px-5 lg:px-8 py-10 flex flex-col items-center justify-center min-h-[400px]">
        <div className="border border-line bg-bg-2 p-6 text-center rounded max-w-md w-full">
          <p className="text-accent-c font-semibold mb-2">An error occurred</p>
          <p className="text-muted-c text-sm mb-4">{error}</p>
          <button onClick={fetchOrders} className="btn btn-primary">Try Again</button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-5 lg:px-8 py-10">
      <div className="label-tiny mb-2">Trail log</div>
      <h1 className="font-display text-5xl mb-8">Your orders</h1>
      {orders.length === 0 ? (
        <div className="border border-line p-12 text-center bg-bg-2 flex flex-col items-center justify-center max-w-xl mx-auto rounded-lg">
          <Package className="w-16 h-16 text-muted-c mb-4" />
          <h3 className="font-display text-2xl mb-2">No Orders Found</h3>
          <p className="text-muted-c text-sm mb-6 max-w-sm">You haven't placed any orders yet. Explore our gear and start your next camping adventure today!</p>
          <Link to="/shop" className="btn btn-primary px-8">Start shopping</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map(o => (
            <div key={o.id} data-testid={`order-row-${o.order_number}`} className="border border-line p-6 bg-bg-2">
              <div className="flex items-start justify-between flex-wrap gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-xs text-muted-c">#{o.order_number}</div>
                  <div className="font-semibold text-lg">{o.items.length} item{o.items.length===1?"":"s"} · {inr(o.total)}</div>
                  <div className="text-xs text-muted-c">Placed {new Date(o.created_at).toLocaleString()}</div>
                </div>
                
                <span className={`pill ${
                  o.return_status === "requested" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                  o.return_status === "approved" ? (o.status === "replaced" ? "bg-blue-50 text-blue-700 border border-blue-200" : "bg-orange-50 text-orange-700 border border-orange-200") :
                  o.return_status === "rejected" ? "bg-red-50 text-red-700 border border-red-200" :
                  o.return_status === "completed" ? "bg-green-50 text-green-700 border border-green-200" :
                  o.status === "returned" ? "bg-orange-50 text-orange-700 border border-orange-200" :
                  o.status === "replaced" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                  o.status === "delivered" ? "pill-primary" : 
                  o.status === "cancelled" ? "bg-red-50 text-red-700 border border-red-200" : 
                  "pill-accent"
                }`}>
                  {o.return_status === "requested" ? "Return Requested" :
                   o.return_status === "approved" ? (o.status === "replaced" ? "Replacement Approved" : "Return Approved") :
                   o.return_status === "rejected" ? "Return Rejected" :
                   o.return_status === "completed" ? "Return Completed" :
                   o.status}
                </span>
              </div>

              {/* Product items rendering with names */}
              <div className="space-y-2 mt-4">
                {o.items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 text-sm border-b border-line/40 pb-2 last:border-0 last:pb-0">
                    <img src={item.image} alt={item.name} className="w-12 h-12 object-cover border border-line rounded" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate text-main">{item.name}</div>
                      <div className="text-xs text-muted-c">Qty {item.quantity} · {inr(item.price)}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-4 mt-5 pt-4 border-t border-line">
                <Link to={`/orders/${o.id}`} className="btn btn-outline text-xs py-2 px-4 flex items-center gap-1.5 font-semibold">
                  View details <ArrowRight size={12}/>
                </Link>
                
                <button 
                  onClick={() => setExpandedOrderId(expandedOrderId === o.id ? null : o.id)}
                  className="btn btn-ghost text-xs py-2 px-4 flex items-center gap-1.5 text-muted-c hover:text-main"
                >
                  {expandedOrderId === o.id ? (
                    <>Hide timeline <ChevronUp size={14}/></>
                  ) : (
                    <>Track order <ChevronDown size={14}/></>
                  )}
                </button>
              </div>

              {/* Expandable Proper Timeline */}
              {expandedOrderId === o.id && (
                <div className="mt-6 border-t border-line pt-6 animate-fade-in bg-bg/30 p-4 rounded border">
                  <div className="flex items-center justify-between flex-wrap md:flex-nowrap gap-4 md:gap-0">
                    {buildTimelineStages(o).map((stage, i, arr) => (
                      <div key={stage.key} className="flex-1 flex items-center min-w-[120px] md:min-w-0">
                        <div className="flex flex-col items-center flex-1 relative">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${stage.done ? (stage.key === "cancelled" ? "bg-red-600 border-red-600 text-white" : stage.key === "refund" ? "bg-orange-500 border-orange-500 text-white" : "bg-primary border-primary text-white") : "border-line text-muted-c bg-bg-2"}`}>
                            {stage.key === "cancelled" ? <span className="text-[10px] font-bold">X</span> : stage.key === "refund" ? <span className="text-[10px] font-bold">₹</span> : stage.done ? <Check size={14}/> : <Clock size={12}/>}
                          </div>
                          <span className="text-[10px] mt-2 font-medium capitalize text-center px-1">{stage.label}</span>
                        </div>
                        {i < arr.length - 1 && (
                          <div className={`hidden md:block h-0.5 w-full -mt-6 ${stage.done && arr[i+1].done ? (arr[i+1].key === "cancelled" ? "bg-red-650" : arr[i+1].key === "refund" ? "bg-orange-500" : "bg-primary") : "bg-line"}`}/>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

export function OrderDetail() {
  const { user } = useStore();
  const { id } = useParams();
  const [search] = useSearchParams();
  const placed = search.get("placed") === "1";
  const [o, setO] = useState(null);

  // Cancellation States
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);

  // Retry States
  const [retryBusy, setRetryBusy] = useState(false);
  const [showMockPayModal, setShowMockPayModal] = useState(false);
  const [mockOrderData, setMockOrderData] = useState(null);
  const [mockMethod, setMockMethod] = useState("upi");

  // Return States
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [returnBusy, setReturnBusy] = useState(false);

  const handleReturnRequest = async (e) => {
    e.preventDefault();
    setReturnBusy(true);
    try {
      const { data } = await api.post(`/orders/${id}/return`, { reason: returnReason });
      setO(data);
      setShowReturnModal(false);
      toast.success("Return/Replace request submitted!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to submit request");
    } finally {
      setReturnBusy(false);
    }
  };

  const loadOrder = () => api.get(`/orders/${id}`).then(({ data }) => setO(data)).catch(() => {});
  useEffect(() => { loadOrder(); }, [id]);

  if (!o) return <main className="max-w-4xl mx-auto px-5 py-20 text-center text-muted-c">Loading…</main>;

  const handleCancelOrder = async (e) => {
    e.preventDefault();
    setCancelBusy(true);
    try {
      const { data } = await api.post(`/orders/${id}/cancel`, { reason: cancelReason });
      setO(data);
      setShowCancelModal(false);
      toast.success("Order cancelled successfully!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to cancel order");
    } finally {
      setCancelBusy(false);
    }
  };

  const handleRetryPayment = async () => {
    setRetryBusy(true);
    try {
      const { data } = await api.post(`/payment/retry/${id}`);
      if (data.key_id === "rzp_test_mock_123") {
        setMockOrderData(data);
        setShowMockPayModal(true);
        setRetryBusy(false);
      } else {
        if (!window.Razorpay) {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.async = true;
          script.onload = () => triggerRealRazorpay(data);
          script.onerror = () => {
            toast.error("Failed to load Razorpay Payment Gateway script");
            setRetryBusy(false);
          };
          document.body.appendChild(script);
        } else {
          triggerRealRazorpay(data);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to initiate payment retry");
      setRetryBusy(false);
    }
  };

  const triggerRealRazorpay = (data) => {
    const options = {
      key: data.key_id,
      amount: data.amount * 100,
      currency: data.currency,
      name: "CampSmart AI",
      description: "Retry Gear Purchase Payment",
      order_id: data.razorpay_order_id,
      handler: async function (response) {
        try {
          const verifyRes = await api.post(`/payment/verify-retry/${id}`, {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            address: o.address,
            coupon_code: null,
          });
          setO(verifyRes.data);
          window.toast?.success("Payment completed and verified!");
        } catch (e) {
          window.toast?.error("Payment verification failed: " + (e.response?.data?.message || "Invalid signature"));
        } finally {
          setRetryBusy(false);
        }
      },
      modal: {
        ondismiss: function () {
          setRetryBusy(false);
          (window.toast && window.toast.error) ? window.toast.error("Payment modal cancelled") : null;
        }
      },
      prefill: {
        name: user?.name,
        email: user?.email,
      },
      theme: {
        color: "#2C5F2D",
      },
    };
    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  const handleMockSuccess = async () => {
    setShowMockPayModal(false);
    setRetryBusy(true);
    try {
      const mockPayId = "pay_mock_" + Math.random().toString(36).substring(2, 14);
      const mockSig = `mock_sig_${mockOrderData.razorpay_order_id}_${mockPayId}`;
      const { data } = await api.post(`/payment/verify-retry/${id}`, {
        razorpay_order_id: mockOrderData.razorpay_order_id,
        razorpay_payment_id: mockPayId,
        razorpay_signature: mockSig,
        address: o.address,
        coupon_code: null,
      });
      setO(data);
      toast.success("Payment verified successfully!");
    } catch (e) {
      toast.error(e.response?.data?.message || "Signature verification failed.");
    } finally {
      setRetryBusy(false);
    }
  };

  const handleMockFailure = () => {
    setShowMockPayModal(false);
    toast.error("Payment declined by user/issuer.");
  };

  const downloadInvoice = () => {
    const fmt = (v) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(v || 0);
    const html = `<html><head><title>Invoice ${o.order_number}</title><style>body{font-family:sans-serif;padding:40px;max-width:700px;margin:auto}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{text-align:left;padding:10px;border-bottom:1px solid #eee}h1{color:#2C5F2D}</style></head><body>
      <h1>CampSmart AI · Invoice</h1>
      <p><b>Order:</b> ${o.order_number}<br/><b>Date:</b> ${new Date(o.created_at).toLocaleDateString()}<br/><b>Customer:</b> ${o.user_email}</p>
      <p><b>Ship to:</b> ${o.address.full_name}, ${o.address.line1}, ${o.address.city}, ${o.address.state} ${o.address.zip}</p>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>
      ${o.items.map(i => `<tr><td>${i.name}</td><td>${i.quantity}</td><td>${fmt(i.price)}</td><td>${fmt(i.price*i.quantity)}</td></tr>`).join("")}
      </tbody></table>
      <p style="margin-top:20px">Subtotal: ${fmt(o.subtotal)}<br/>Discount: –${fmt(o.discount)}<br/>Shipping: ${fmt(o.shipping)}<br/><b style="font-size:18px">Total: ${fmt(o.total)}</b></p>
      </body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `invoice-${o.order_number}.html`; a.click();
    URL.revokeObjectURL(url);
  };

  const timelineStages = buildTimelineStages(o);

  return (
    <main className="max-w-4xl mx-auto px-5 lg:px-8 py-10">
      {placed && <div data-testid="order-confirmation" className="bg-primary text-white p-5 mb-6 flex items-center gap-3"><Check size={20}/> Order placed! We'll send updates to {o.user_email}.</div>}
      <div className="label-tiny mb-2">Order</div>
      <h1 className="font-display text-4xl">#{o.order_number}</h1>
      <div className="text-sm text-muted-c mt-1">Placed {new Date(o.created_at).toLocaleString()}</div>

      {/* Dynamic Responsive Tracker */}
      <div className="mt-8 border border-line p-6 bg-bg-2">
        <div className="flex items-center justify-between flex-wrap md:flex-nowrap gap-4 md:gap-0">
          {timelineStages.map((stage, i) => (
            <div key={stage.key} className="flex-1 flex items-center min-w-[120px] md:min-w-0">
              <div className="flex flex-col items-center flex-1 relative">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center border-2 ${stage.done ? (stage.key === "cancelled" ? "bg-red-600 border-red-600 text-white" : stage.key === "refund" ? "bg-orange-500 border-orange-500 text-white" : "bg-primary border-primary text-white") : "border-line text-muted-c bg-bg-2"}`}>
                  {stage.key === "cancelled" ? <span className="text-[10px] font-bold">X</span> : stage.key === "refund" ? <span className="text-[10px] font-bold">₹</span> : stage.done ? <Check size={16}/> : <Clock size={14}/>}
                </div>
                <span className="text-[10px] md:text-xs mt-2 font-medium capitalize text-center px-1">{stage.label}</span>
              </div>
              {i < timelineStages.length - 1 && (
                <div className={`hidden md:block h-0.5 w-full -mt-7 ${stage.done && timelineStages[i+1].done ? (timelineStages[i+1].key === "cancelled" ? "bg-red-650" : timelineStages[i+1].key === "refund" ? "bg-orange-500" : "bg-primary") : "bg-line"}`}/>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-8 mt-8">
        <div className="space-y-4">
          {o.status === "cancelled" && (
            <div className="border border-red-200 bg-red-50/50 p-4 text-sm text-red-850 rounded mb-4">
              <span className="font-bold block text-red-700">Order Cancelled</span>
              <span className="block mt-1"><b>Cancelled By:</b> {o.cancelled_by === "user" ? "You" : "Store Administrator"}</span>
              {o.cancellation_reason && <span className="block"><b>Reason:</b> {o.cancellation_reason}</span>}
              {o.cancelled_at && <span className="block"><b>Date:</b> {new Date(o.cancelled_at).toLocaleString()}</span>}
            </div>
          )}

          {o.status === "returned" && (
            <div className="border border-orange-200 bg-orange-50/60 p-4 text-sm rounded mb-4">
              <span className="font-bold block text-orange-700 text-base">✅ Return Approved</span>
              <span className="block mt-1 text-orange-800">Your return request has been approved by the admin. Please follow the return instructions sent to your email.</span>
              {o.return_reason && <span className="block mt-1"><b>Reason:</b> {o.return_reason}</span>}
            </div>
          )}

          {o.status === "replaced" && (
            <div className="border border-blue-200 bg-blue-50/60 p-4 text-sm rounded mb-4">
              <span className="font-bold block text-blue-700 text-base">🔄 Replacement Approved</span>
              <span className="block mt-1 text-blue-800">Your replacement request has been approved. A new item will be shipped to you shortly.</span>
              {o.return_reason && <span className="block mt-1"><b>Reason:</b> {o.return_reason}</span>}
            </div>
          )}

          <h2 className="font-display text-2xl">Items</h2>
          {o.items.map((i, idx) => (
            <div key={idx} className="flex gap-4 border border-line p-4 bg-bg-2">
              <img src={i.image} alt="" className="w-20 h-20 object-cover border border-line"/>
              <div className="flex-1">
                <div className="font-semibold">{i.name}</div>
                <div className="text-xs text-muted-c">Qty {i.quantity} · {inr(i.price)}</div>
              </div>
              <div className="font-bold">{inr(i.price * i.quantity)}</div>
            </div>
          ))}
        </div>
        
        <aside className="border border-line p-5 bg-bg-2 h-fit space-y-3 text-sm">
          <h3 className="font-display text-xl mb-2">Summary</h3>
          <div className="flex justify-between"><span className="text-muted-c">Subtotal</span><span>{inr(o.subtotal)}</span></div>
          {o.discount > 0 && <div className="flex justify-between text-primary-c"><span>Discount</span><span>–{inr(o.discount)}</span></div>}
          <div className="flex justify-between"><span className="text-muted-c">Shipping</span><span>{inr(o.shipping)}</span></div>
          <div className="flex justify-between text-lg font-bold pt-2 border-t border-line"><span>Total</span><span>{inr(o.total)}</span></div>
          
          <div className="pt-2 border-t border-line space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-c">Payment Method</span>
              <span className="font-semibold uppercase">{o.payment_method || "cod"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-c">Payment Status</span>
              <span className={`font-semibold capitalize ${o.payment_status === "paid" ? "text-primary-c" : o.payment_status === "refunded" ? "text-orange-500" : "text-amber-500"}`}>{o.payment_status || "pending"}</span>
            </div>
            {o.refund_status && o.refund_status !== "none" && (
              <div className="flex justify-between">
                <span className="text-muted-c">Refund Status</span>
                <span className="font-semibold text-orange-500 capitalize">{o.refund_status}</span>
              </div>
            )}
            {o.refund_amount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-c">Refunded Amount</span>
                <span className="font-semibold">{inr(o.refund_amount)}</span>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-line space-y-2">
            {o.payment_method === "razorpay" && o.payment_status !== "paid" && o.status !== "cancelled" && (
              <button 
                data-testid="retry-payment-btn" 
                onClick={handleRetryPayment}
                disabled={retryBusy}
                className="btn btn-primary w-full flex items-center justify-center gap-2"
              >
                {retryBusy ? <span className="spinner" /> : "Retry Payment"}
              </button>
            )}
            
            {["pending", "confirmed", "processing"].includes(o.status?.toLowerCase()) && (
              <button
                data-testid="cancel-order-btn"
                onClick={() => setShowCancelModal(true)}
                className="btn btn-outline border-red-500 text-red-500 hover:bg-red-50 w-full"
              >
                Cancel Order
              </button>
            )}

            {o.status?.toLowerCase() === "delivered" && (!o.return_status || o.return_status === "none") && (
              <button
                data-testid="return-order-btn"
                onClick={() => setShowReturnModal(true)}
                className="btn btn-outline w-full"
              >
                Return / Replace Item
              </button>
            )}


            <button data-testid="invoice-download" onClick={downloadInvoice} className="btn btn-outline w-full"><Download size={14}/> Download invoice</button>
          </div>
          
          <div className="pt-3 border-t border-line text-xs space-y-1">
            <div className="label-tiny mb-1">Ship to</div>
            <div>{o.address.full_name}</div>
            <div>{o.address.line1}</div>
            <div>{o.address.city}, {o.address.state} {o.address.zip}</div>
          </div>
        </aside>
      </div>
      <Link to="/orders" className="inline-flex items-center gap-2 mt-8 text-sm font-semibold text-primary-c">← All orders</Link>

      {/* Cancellation Reason Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCancelOrder} className="bg-bg-2 border border-line w-full max-w-md p-6 space-y-4 shadow-xl">
            <h2 className="font-display text-2xl">Cancel Order</h2>
            <p className="text-xs text-muted-c">Are you sure you want to cancel this order? This action cannot be undone.</p>
            <div>
              <label className="label-tiny block mb-2">Reason for Cancellation (Optional)</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="E.g., Ordered wrong size, changed my mind..."
                className="input h-20 py-2"
                disabled={cancelBusy}
              />
            </div>
            <div className="flex gap-3">
              <button type="button" disabled={cancelBusy} onClick={() => setShowCancelModal(false)} className="btn btn-ghost flex-1">Keep Order</button>
              <button type="submit" disabled={cancelBusy} className="btn btn-primary bg-red-600 hover:bg-red-700 text-white flex-1 flex items-center justify-center gap-2">
                {cancelBusy ? <span className="spinner"/> : "Cancel Order"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Return/Replace Reason Modal */}
      {showReturnModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleReturnRequest} className="bg-bg-2 border border-line w-full max-w-md p-6 space-y-4 shadow-xl">
            <h2 className="font-display text-2xl">Return / Replace Item</h2>
            <p className="text-xs text-muted-c">Please provide a reason for the return or replacement. We will review it shortly.</p>
            <div>
              <label className="label-tiny block mb-2">Reason</label>
              <select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="input mb-3"
                required
                disabled={returnBusy}
              >
                <option value="" disabled>Select a reason...</option>
                <option value="Damaged product">Damaged product</option>
                <option value="Defective / Does not work">Defective / Does not work</option>
                <option value="Wrong item received">Wrong item received</option>
                <option value="Not as described">Not as described</option>
                <option value="Changed my mind (Refund)">Changed my mind (Refund)</option>
                <option value="Requesting Replacement">Requesting Replacement</option>
              </select>
            </div>
            <div className="flex gap-3">
              <button type="button" disabled={returnBusy} onClick={() => setShowReturnModal(false)} className="btn btn-ghost flex-1">Cancel</button>
              <button type="submit" disabled={returnBusy} className="btn btn-primary flex-1 flex items-center justify-center gap-2">
                {returnBusy ? <span className="spinner"/> : "Submit Request"}
              </button>
            </div>
          </form>
        </div>
      )}


      {/* Mock Razorpay Payment Simulator for Retries */}
      {showMockPayModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121620] text-white border border-[#2e3748] w-full max-w-md rounded-xl overflow-hidden shadow-2xl font-sans">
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
                <p className="text-sm font-bold text-[#2C5F2D]">{inr(o.total)}</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="bg-[#1b2536] border border-[#2e3748] p-3 text-xs rounded text-primary-c flex items-start gap-2">
                <span className="bg-primary/20 text-[#2C5F2D] p-1 rounded font-bold text-[9px] uppercase">Simulation</span>
                <span>Retry payment simulation modal. No actual transaction is processed.</span>
              </div>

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
