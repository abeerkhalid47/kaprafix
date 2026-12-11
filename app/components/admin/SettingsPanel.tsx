"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import type { PaymentMethodConfig, StoreSettings } from "@/lib/types";
import styles from "./Admin.module.css";

interface SettingsPanelProps {
  section?: "all" | "payments" | "delivery";
}

export function SettingsPanel({ section = "all" }: SettingsPanelProps) {
  const [settings, setSettings] = useState<StoreSettings>({
    storeName: "ITMINAAN",
    deliveryFee: 200,
    freeShippingThreshold: 0,
    adminAlertEmail: "",
    sendStatusEmails: true,
    paymentMethods: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data.settings) setSettings(data.settings);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updatePaymentMethod = (
    id: PaymentMethodConfig["id"],
    patch: Partial<PaymentMethodConfig>
  ) => {
    setSettings((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.map((m) =>
        m.id === id ? { ...m, ...patch } : m
      ),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSettings(data.settings);
        setSavedMsg("Settings saved and synced to checkout.");
      } else {
        alert(data.error || "Failed to save settings");
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.panelCard}>
        <p style={{ color: "#6b6560" }}>Loading settings...</p>
      </div>
    );
  }

  return (
    <div className={styles.panelCard}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          {section === "payments"
            ? "Payment Methods"
            : section === "delivery"
              ? "Delivery Fees & Shipping"
              : "Store, Delivery & Payment Settings"}
        </h2>
      </div>

      <form onSubmit={handleSave} style={{ maxWidth: 760 }}>
        {(section === "all" || section === "delivery") && (
          <div style={{ marginBottom: 28 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>
              Delivery Fees & Store Details
            </h3>
            <div className={styles.grid2}>
              <div className={styles.field}>
                <label className={styles.label}>Store Name</label>
                <input
                  className={styles.input}
                  value={settings.storeName}
                  onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Standard Delivery Fee (PKR)</label>
                <input
                  type="number"
                  min={0}
                  className={styles.input}
                  value={settings.deliveryFee}
                  onChange={(e) =>
                    setSettings({ ...settings, deliveryFee: Number(e.target.value) })
                  }
                  required
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Free Delivery Above (PKR)</label>
                <input
                  type="number"
                  min={0}
                  className={styles.input}
                  value={settings.freeShippingThreshold}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      freeShippingThreshold: Number(e.target.value),
                    })
                  }
                />
                <span style={{ fontSize: 11, color: "#6b6560" }}>
                  Set to 0 to always charge the standard delivery fee.
                </span>
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Admin Order Alert Email (Resend)</label>
                <input
                  type="email"
                  className={styles.input}
                  placeholder="owner@itminaan.pk"
                  value={settings.adminAlertEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, adminAlertEmail: e.target.value })
                  }
                />
              </div>
            </div>

            <div className={styles.field} style={{ marginTop: 6 }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <input
                  type="checkbox"
                  checked={settings.sendStatusEmails}
                  onChange={(e) =>
                    setSettings({ ...settings, sendStatusEmails: e.target.checked })
                  }
                />
                Send customer email updates when order is marked Shipped or Delivered
              </label>
            </div>
          </div>
        )}

        {(section === "all" || section === "payments") && (
          <div style={{ marginBottom: 24 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>
              Checkout Payment Methods
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {settings.paymentMethods.map((method) => (
                <div
                  key={method.id}
                  style={{
                    border: "1px solid rgba(32, 32, 29, 0.12)",
                    borderRadius: 12,
                    padding: 16,
                    background: method.enabled ? "#fafaf7" : "#f5f5f4",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: method.enabled ? 12 : 0,
                    }}
                  >
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 14,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={method.enabled}
                        onChange={(e) =>
                          updatePaymentMethod(method.id, { enabled: e.target.checked })
                        }
                      />
                      <span>{method.label}</span>
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#4a4843",
                          background: "rgba(32, 32, 29, 0.06)",
                          padding: "3px 9px",
                          borderRadius: 999,
                        }}
                      >
                        {(method.fee ?? 0) === 0 ? "Free" : `Rs. ${(method.fee ?? 0).toLocaleString()}`}
                      </span>
                      <span
                        className={`${styles.statusBadge} ${
                          method.enabled ? styles.statusDelivered : styles.statusCancelled
                        }`}
                      >
                        {method.enabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                  </div>

                  {method.enabled && (
                    <div className={styles.grid2}>
                      <div className={styles.field}>
                        <label className={styles.label}>Display Label</label>
                        <input
                          className={styles.input}
                          value={method.label}
                          onChange={(e) =>
                            updatePaymentMethod(method.id, { label: e.target.value })
                          }
                        />
                      </div>
                      <div className={styles.field}>
                        <label className={styles.label}>Delivery / Payment Fee (PKR)</label>
                        <input
                          type="number"
                          min={0}
                          className={styles.input}
                          value={method.fee ?? 0}
                          onChange={(e) =>
                            updatePaymentMethod(method.id, {
                              fee: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                        <span style={{ fontSize: 11, color: "#6b6560" }}>
                          Set to 0 for free delivery with this payment method.
                        </span>
                      </div>
                      <div className={styles.field}>
                        <label className={styles.label}>Checkout Instructions</label>
                        <input
                          className={styles.input}
                          value={method.instructions || ""}
                          onChange={(e) =>
                            updatePaymentMethod(method.id, { instructions: e.target.value })
                          }
                        />
                      </div>

                      {method.id === "bank_transfer" && (
                        <div className={styles.field}>
                          <label className={styles.label}>Bank Name</label>
                          <input
                            className={styles.input}
                            placeholder="e.g. Meezan Bank"
                            value={method.bankName || ""}
                            onChange={(e) =>
                              updatePaymentMethod(method.id, { bankName: e.target.value })
                            }
                          />
                        </div>
                      )}

                      {method.id !== "cod" && (
                        <>
                          <div className={styles.field}>
                            <label className={styles.label}>Account Title</label>
                            <input
                              className={styles.input}
                              placeholder="Account holder name"
                              value={method.accountTitle || ""}
                              onChange={(e) =>
                                updatePaymentMethod(method.id, {
                                  accountTitle: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className={styles.field}>
                            <label className={styles.label}>Account Number / IBAN</label>
                            <input
                              className={styles.input}
                              placeholder="03XX-XXXXXXX or PK..."
                              value={method.accountNumber || ""}
                              onChange={(e) =>
                                updatePaymentMethod(method.id, {
                                  accountNumber: e.target.value,
                                })
                              }
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {savedMsg && (
          <div
            style={{
              padding: 10,
              background: "#dcfce7",
              color: "#166534",
              borderRadius: 8,
              fontSize: 13,
              marginBottom: 12,
            }}
          >
            {savedMsg}
          </div>
        )}

        <button type="submit" className={styles.primaryBtn} disabled={saving}>
          <Save size={14} />
          <span>{saving ? "Saving..." : "Save Changes"}</span>
        </button>
      </form>
    </div>
  );
}
