/**
 * AddressForm — Reusable modal form for adding / editing addresses.
 *
 * Props:
 *   address    – existing address object (for edit mode), or null (add mode)
 *   onSave     – async (formData) => void   (caller does the API call)
 *   onClose    – () => void
 *   busy       – boolean (disables form while saving)
 */
import React, { useState, useEffect } from "react";
import { X, MapPin } from "lucide-react";

const EMPTY = {
  fullName: "", phone: "", alternatePhone: "",
  houseNo: "", street: "", landmark: "", area: "",
  city: "", state: "", country: "India", pincode: "",
  addressType: "Home", deliveryInstructions: "", isDefault: false,
};

export default function AddressForm({ address, onSave, onClose, busy = false }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const isEdit = !!address;

  useEffect(() => {
    if (address) {
      setForm({ ...EMPTY, ...address });
    } else {
      setForm(EMPTY);
    }
  }, [address]);

  const set = (field) => (e) => {
    const val = e.target ? e.target.value : e;
    setForm((f) => ({ ...f, [field]: val }));
    setErrors((err) => ({ ...err, [field]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!form.fullName.trim()) e.fullName = "Full name is required";
    if (!form.phone.trim() || !/^\d{10,}$/.test(form.phone.trim()))
      e.phone = "Enter a valid phone number (min 10 digits)";
    if (form.alternatePhone && !/^\d{10,}$/.test(form.alternatePhone.trim()))
      e.alternatePhone = "Enter a valid phone number";
    if (!form.houseNo.trim()) e.houseNo = "House/Flat number is required";
    if (!form.street.trim()) e.street = "Street is required";
    if (!form.area.trim()) e.area = "Area/Locality is required";
    if (!form.city.trim()) e.city = "City is required";
    if (!form.state.trim()) e.state = "State is required";
    if (!form.country.trim()) e.country = "Country is required";
    if (!form.pincode.trim() || !/^\d{5,6}$/.test(form.pincode.trim()))
      e.pincode = "Enter a valid PIN code (5-6 digits)";
    if (!form.addressType) e.addressType = "Address type is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    // Clean the payload
    const payload = { ...form };
    delete payload.id;
    delete payload.createdAt;
    delete payload.updatedAt;
    await onSave(payload);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-bg-2 border border-line w-full max-w-lg max-h-[90vh] overflow-y-auto fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line sticky top-0 bg-bg-2 z-10">
          <div className="flex items-center gap-2">
            <MapPin size={18} className="text-primary-c" />
            <span className="font-display text-xl">{isEdit ? "Edit Address" : "Add New Address"}</span>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost btn !px-2 !py-2"><X size={18} /></button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Full Name */}
          <div>
            <label className="label-tiny block mb-1">Full Name *</label>
            <input
              value={form.fullName} onChange={set("fullName")}
              disabled={busy} required placeholder="John Doe"
              className={`input ${errors.fullName ? "border-red-400" : ""}`}
            />
            {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName}</p>}
          </div>

          {/* Phone numbers */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-tiny block mb-1">Phone *</label>
              <input
                value={form.phone} onChange={set("phone")}
                disabled={busy} required placeholder="9876543210"
                className={`input ${errors.phone ? "border-red-400" : ""}`}
              />
              {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
            </div>
            <div>
              <label className="label-tiny block mb-1">Alternate Phone</label>
              <input
                value={form.alternatePhone} onChange={set("alternatePhone")}
                disabled={busy} placeholder="Optional"
                className={`input ${errors.alternatePhone ? "border-red-400" : ""}`}
              />
              {errors.alternatePhone && <p className="text-xs text-red-600 mt-1">{errors.alternatePhone}</p>}
            </div>
          </div>

          {/* House + Street */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-tiny block mb-1">House/Flat No *</label>
              <input
                value={form.houseNo} onChange={set("houseNo")}
                disabled={busy} required placeholder="42-B"
                className={`input ${errors.houseNo ? "border-red-400" : ""}`}
              />
              {errors.houseNo && <p className="text-xs text-red-600 mt-1">{errors.houseNo}</p>}
            </div>
            <div>
              <label className="label-tiny block mb-1">Street *</label>
              <input
                value={form.street} onChange={set("street")}
                disabled={busy} required placeholder="MG Road"
                className={`input ${errors.street ? "border-red-400" : ""}`}
              />
              {errors.street && <p className="text-xs text-red-600 mt-1">{errors.street}</p>}
            </div>
          </div>

          {/* Landmark + Area */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-tiny block mb-1">Landmark</label>
              <input
                value={form.landmark} onChange={set("landmark")}
                disabled={busy} placeholder="Near City Mall"
                className="input"
              />
            </div>
            <div>
              <label className="label-tiny block mb-1">Area/Locality *</label>
              <input
                value={form.area} onChange={set("area")}
                disabled={busy} required placeholder="Koramangala"
                className={`input ${errors.area ? "border-red-400" : ""}`}
              />
              {errors.area && <p className="text-xs text-red-600 mt-1">{errors.area}</p>}
            </div>
          </div>

          {/* City + State */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-tiny block mb-1">City *</label>
              <input
                value={form.city} onChange={set("city")}
                disabled={busy} required placeholder="Bangalore"
                className={`input ${errors.city ? "border-red-400" : ""}`}
              />
              {errors.city && <p className="text-xs text-red-600 mt-1">{errors.city}</p>}
            </div>
            <div>
              <label className="label-tiny block mb-1">State *</label>
              <input
                value={form.state} onChange={set("state")}
                disabled={busy} required placeholder="Karnataka"
                className={`input ${errors.state ? "border-red-400" : ""}`}
              />
              {errors.state && <p className="text-xs text-red-600 mt-1">{errors.state}</p>}
            </div>
          </div>

          {/* Country + Pincode */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label-tiny block mb-1">Country *</label>
              <input
                value={form.country} onChange={set("country")}
                disabled={busy} required placeholder="India"
                className={`input ${errors.country ? "border-red-400" : ""}`}
              />
              {errors.country && <p className="text-xs text-red-600 mt-1">{errors.country}</p>}
            </div>
            <div>
              <label className="label-tiny block mb-1">PIN Code *</label>
              <input
                value={form.pincode} onChange={set("pincode")}
                disabled={busy} required placeholder="560001"
                className={`input ${errors.pincode ? "border-red-400" : ""}`}
              />
              {errors.pincode && <p className="text-xs text-red-600 mt-1">{errors.pincode}</p>}
            </div>
          </div>

          {/* Address Type */}
          <div>
            <label className="label-tiny block mb-1">Address Type *</label>
            <select
              value={form.addressType} onChange={set("addressType")}
              disabled={busy} className="input"
            >
              <option value="Home">Home</option>
              <option value="Work">Work</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Delivery Instructions */}
          <div>
            <label className="label-tiny block mb-1">Delivery Instructions</label>
            <textarea
              value={form.deliveryInstructions} onChange={set("deliveryInstructions")}
              disabled={busy} placeholder="Ring the doorbell twice..."
              rows={2} className="input resize-none"
            />
          </div>

          {/* Set as Default */}
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
              disabled={busy}
              className="accent-primary"
            />
            Set as default address
          </label>

          {/* Submit */}
          <button
            type="submit" disabled={busy}
            className="btn btn-primary w-full flex items-center justify-center gap-2"
          >
            {busy ? <span className="spinner" /> : isEdit ? "Update Address" : "Save Address"}
          </button>
        </form>
      </div>
    </div>
  );
}
