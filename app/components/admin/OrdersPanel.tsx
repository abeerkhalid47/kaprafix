"use client";

import React, { useState } from "react";
import { Eye, RefreshCw, Search, Trash2, X } from "lucide-react";
import { ORDER_STATUSES, type OrderRecord, type OrderStatus } from "@/lib/types";
import styles from "./Admin.module.css";

interface OrdersPanelProps {
  orders: OrderRecord[];
  loading: boolean;
  onRefresh: () => void;
  onOrderUpdated: (updated: OrderRecord) => void;
  onOrderDeleted: (id: string) => void;
}

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case "Confirmed":
      return styles.statusConfirmed;
    case "Packed":
      return styles.statusPacked;
    case "Shipped":
      return styles.statusShipped;
    case "Delivered":
      return styles.statusDelivered;
    case "Cancelled":
      return styles.statusCancelled;
    default:
      return styles.statusPending;
  }
}

export function OrdersPanel({
  orders,
  loading,
  onRefresh,
  onOrderUpdated,
  onOrderDeleted,
}: OrdersPanelProps) {
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [editStatus, setEditStatus] = useState<OrderStatus>("Pending");
  const [editAdminNote, setEditAdminNote] = useState("");
  const [saving, setSaving] = useState(false);

  const openOrderModal = (order: OrderRecord) => {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditAdminNote(order.adminNote || "");
  };

  const handleSaveOrder = async () => {
    if (!selectedOrder) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          adminNote: editAdminNote,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Failed to update order");
        return;
      }
      onOrderUpdated(data.order);
      setSelectedOrder(data.order);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!confirm("Delete this order permanently?")) return;
    const res = await fetch(`/api/admin/orders/${id}`, { method: "DELETE" });
    if (res.ok) {
      onOrderDeleted(id);
      if (selectedOrder?.id === id) setSelectedOrder(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    if (statusFilter !== "All" && order.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      order.orderNumber.toLowerCase().includes(q) ||
      order.customer.firstName.toLowerCase().includes(q) ||
      order.customer.lastName.toLowerCase().includes(q) ||
      order.customer.phone.toLowerCase().includes(q) ||
      (order.customer.email || "").toLowerCase().includes(q) ||
      order.shippingAddress.city.toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.panelCard}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>Orders ({filteredOrders.length})</h2>
        <div className={styles.controlsRow}>
          <div style={{ position: "relative" }}>
            <Search
              size={14}
              style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", opacity: 0.5 }}
            />
            <input
              type="text"
              className={styles.input}
              style={{ paddingLeft: 30, width: 220 }}
              placeholder="Search order, name, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className={styles.select}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <button type="button" className={styles.secondaryBtn} onClick={onRefresh} disabled={loading}>
            <RefreshCw size={14} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>City & Address</th>
              <th>Items</th>
              <th>Total</th>
              <th>Status</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: 32, color: "#6b6560" }}>
                  No orders found.
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td style={{ fontWeight: 700 }}>
                    <div>{order.orderNumber}</div>
                    {order.paymentReceipt?.url && (
                      <span
                        style={{
                          display: "inline-block",
                          marginTop: 4,
                          fontSize: 10,
                          fontWeight: 700,
                          color: "#166534",
                          background: "#dcfce7",
                          padding: "2px 6px",
                          borderRadius: 999,
                        }}
                      >
                        Receipt
                      </span>
                    )}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>
                      {order.customer.firstName} {order.customer.lastName}
                    </div>
                    <div style={{ fontSize: 12, color: "#6b6560" }}>{order.customer.phone}</div>
                  </td>
                  <td>
                    <div>{order.shippingAddress.city}</div>
                    <div style={{ fontSize: 12, color: "#6b6560", maxWidth: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {order.shippingAddress.address1}
                    </div>
                  </td>
                  <td>
                    {order.items.map((it, idx) => (
                      <div key={idx} style={{ fontSize: 12 }}>
                        {it.quantity}× {it.title}
                      </div>
                    ))}
                  </td>
                  <td style={{ fontWeight: 700 }}>Rs. {order.totalPrice.toLocaleString()}</td>
                  <td>
                    <span className={`${styles.statusBadge} ${getStatusBadgeClass(order.status)}`}>
                      {order.status}
                    </span>
                  </td>
                  <td style={{ fontSize: 12, color: "#6b6560" }}>
                    {new Date(order.createdAt).toLocaleString()}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        onClick={() => openOrderModal(order)}
                      >
                        <Eye size={13} />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        className={styles.dangerBtn}
                        onClick={() => handleDeleteOrder(order.id)}
                        title="Delete order"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedOrder(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>
                  Order {selectedOrder.orderNumber}
                </h3>
                <div style={{ fontSize: 12, color: "#6b6560" }}>
                  Placed on {new Date(selectedOrder.createdAt).toLocaleString()} • {selectedOrder.paymentMethod}
                </div>
              </div>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setSelectedOrder(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className={styles.grid2} style={{ marginBottom: 18 }}>
              <div style={{ padding: 14, background: "#fafaf7", borderRadius: 10 }}>
                <div className={styles.label} style={{ marginBottom: 6 }}>Customer Details</div>
                <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                  <strong>{selectedOrder.customer.firstName} {selectedOrder.customer.lastName}</strong><br />
                  Phone: {selectedOrder.customer.phone}<br />
                  Email: {selectedOrder.customer.email || "Not provided"}
                </div>
              </div>
              <div style={{ padding: 14, background: "#fafaf7", borderRadius: 10 }}>
                <div className={styles.label} style={{ marginBottom: 6 }}>Shipping Address</div>
                <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                  {selectedOrder.shippingAddress.address1}<br />
                  {selectedOrder.shippingAddress.address2 && (
                    <>
                      {selectedOrder.shippingAddress.address2}
                      <br />
                    </>
                  )}
                  {selectedOrder.shippingAddress.city}
                  {selectedOrder.shippingAddress.province ? `, ${selectedOrder.shippingAddress.province}` : ""}{" "}
                  {selectedOrder.shippingAddress.zip || ""}<br />
                  {selectedOrder.shippingAddress.country}
                </div>
              </div>
            </div>

            {selectedOrder.note && (
              <div style={{ padding: 12, background: "#fef3c7", borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
                <strong>Customer Note:</strong> {selectedOrder.note}
              </div>
            )}

            {selectedOrder.paymentReceipt?.url && (
              <div
                style={{
                  padding: 14,
                  background: "#fafaf7",
                  border: "1px solid rgba(32, 32, 29, 0.12)",
                  borderRadius: 10,
                  marginBottom: 18,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 10,
                  }}
                >
                  <div className={styles.label}>Payment Receipt / Screenshot</div>
                  <a
                    href={selectedOrder.paymentReceipt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 12, fontWeight: 600, color: "#9a6b24", textDecoration: "underline" }}
                  >
                    Open Full Image
                  </a>
                </div>
                <a
                  href={selectedOrder.paymentReceipt.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "inline-block" }}
                >
                  <img
                    src={selectedOrder.paymentReceipt.url}
                    alt={`Payment receipt for ${selectedOrder.orderNumber}`}
                    style={{
                      maxWidth: "100%",
                      maxHeight: 320,
                      borderRadius: 8,
                      border: "1px solid rgba(32, 32, 29, 0.1)",
                      objectFit: "contain",
                    }}
                  />
                </a>
              </div>
            )}

            <div style={{ marginBottom: 18 }}>
              <div className={styles.label} style={{ marginBottom: 8 }}>Order Items</div>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((it, idx) => (
                    <tr key={idx}>
                      <td>{it.title}</td>
                      <td>{it.quantity}</td>
                      <td>Rs. {it.price.toLocaleString()}</td>
                      <td style={{ fontWeight: 600 }}>Rs. {(it.price * it.quantity).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ textAlign: "right", marginTop: 10, fontSize: 13, lineHeight: 1.8 }}>
                <div>Subtotal: Rs. {selectedOrder.subtotal.toLocaleString()}</div>
                <div>Delivery Fee: Rs. {selectedOrder.shippingFee.toLocaleString()}</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>
                  Total: Rs. {selectedOrder.totalPrice.toLocaleString()}
                </div>
              </div>
            </div>

            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label}>Order Status</label>
                <select
                  className={styles.select}
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Internal Admin Note</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Courier tracking #, call notes..."
                  value={editAdminNote}
                  onChange={(e) => setEditAdminNote(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 12 }}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setSelectedOrder(null)}>
                Close
              </button>
              <button type="button" className={styles.primaryBtn} onClick={handleSaveOrder} disabled={saving}>
                {saving ? "Saving..." : "Save Order Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
