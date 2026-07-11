/**
 * AddressCard — Display card for a saved address with action buttons.
 *
 * Props:
 *   address      – address object
 *   onEdit       – (address) => void
 *   onDelete     – (id) => void
 *   onSetDefault – (id) => void
 *   isOnly       – boolean (true if this is the only address — disables delete)
 */
import React, { useState } from "react";
import { MapPin, Pencil, Trash2, Star, Phone, Home, Briefcase, Building } from "lucide-react";

const TYPE_ICONS = {
  Home: Home,
  Work: Briefcase,
  Other: Building,
};

export default function AddressCard({ address, onEdit, onDelete, onSetDefault, isOnly = false }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const TypeIcon = TYPE_ICONS[address.addressType] || MapPin;

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDelete(address.id);
    setConfirmDelete(false);
  };

  return (
    <div
      className={`relative border p-5 bg-bg-2 transition-all hover:shadow-md ${
        address.isDefault ? "border-primary ring-1 ring-primary/20" : "border-line"
      }`}
    >
      {/* Default badge */}
      {address.isDefault && (
        <div className="absolute -top-2.5 left-4 bg-primary text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 flex items-center gap-1">
          <Star size={10} fill="currentColor" /> Default
        </div>
      )}

      {/* Type badge */}
      <div className="flex items-center gap-2 mb-3">
        <span className="inline-flex items-center gap-1 pill pill-muted text-xs font-semibold capitalize">
          <TypeIcon size={12} /> {address.addressType}
        </span>
      </div>

      {/* Name + Phone */}
      <h3 className="font-semibold text-base">{address.fullName}</h3>
      <div className="flex items-center gap-1.5 text-sm text-muted-c mt-1">
        <Phone size={12} /> {address.phone}
        {address.alternatePhone && <span className="ml-2">/ {address.alternatePhone}</span>}
      </div>

      {/* Full address */}
      <p className="text-sm mt-2 leading-relaxed">
        {address.houseNo}, {address.street}
        {address.landmark && <>, near {address.landmark}</>}
        <br />
        {address.area}, {address.city}, {address.state} – {address.pincode}
        <br />
        {address.country}
      </p>

      {/* Delivery instructions */}
      {address.deliveryInstructions && (
        <p className="text-xs text-muted-c mt-2 italic">
          📝 {address.deliveryInstructions}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 mt-4 pt-3 border-t border-line">
        <button
          type="button"
          onClick={() => onEdit(address)}
          className="btn btn-ghost text-xs flex items-center gap-1 !px-3 !py-1.5"
        >
          <Pencil size={12} /> Edit
        </button>

        {!address.isDefault && (
          <button
            type="button"
            onClick={() => onSetDefault(address.id)}
            className="btn btn-ghost text-xs flex items-center gap-1 !px-3 !py-1.5 text-primary-c"
          >
            <Star size={12} /> Set Default
          </button>
        )}

        <div className="ml-auto">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-600">Delete?</span>
              <button
                type="button"
                onClick={handleDelete}
                className="btn text-xs !px-3 !py-1.5 bg-red-600 text-white hover:bg-red-700"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="btn btn-ghost text-xs !px-3 !py-1.5"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleDelete}
              title="Delete address"
              className="btn btn-ghost text-xs flex items-center gap-1 !px-3 !py-1.5 text-red-600 hover:bg-red-50"
            >
              <Trash2 size={12} /> Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
