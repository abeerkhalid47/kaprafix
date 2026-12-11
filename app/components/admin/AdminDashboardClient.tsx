"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import type { OrderRecord } from "@/lib/types";
import { OrderSoundNotifier } from "./OrderSoundNotifier";
import { OrdersPanel } from "./OrdersPanel";
import { ProductsPanel } from "./ProductsPanel";
import { ReviewsPanel } from "./ReviewsPanel";
import { SettingsPanel } from "./SettingsPanel";
import styles from "./Admin.module.css";

type AdminTab = "orders" | "products" | "payments" | "delivery" | "reviews" | "settings";

interface AdminDashboardClientProps {
  adminName: string;
  adminEmail: string;
}

export function AdminDashboardClient({ adminName, adminEmail }: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("orders");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [summary, setSummary] = useState({ totalOrders: 0, pendingCount: 0, totalRevenue: 0 });

  const fetchOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const res = await fetch("/api/admin/orders?limit=150", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/admin/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        if (data.summary) setSummary(data.summary);
      }
    } finally {
      setOrdersLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/orders?limit=150", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.replace("/admin/login");
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (!active) return;
          setOrders(data.orders || []);
          if (data.summary) setSummary(data.summary);
        }
      })
      .finally(() => {
        if (active) setOrdersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleNewOrders = useCallback((incoming: OrderRecord[]) => {
    setOrders((prev) => {
      const existingIds = new Set(prev.map((o) => o.id));
      const uniqueNew = incoming.filter((o) => !existingIds.has(o.id));
      if (uniqueNew.length === 0) return prev;
      return [...uniqueNew, ...prev];
    });
    setSummary((prev) => ({
      totalOrders: prev.totalOrders + incoming.length,
      pendingCount: prev.pendingCount + incoming.filter((o) => o.status === "Pending").length,
      totalRevenue:
        prev.totalRevenue +
        incoming.reduce((acc, o) => acc + (o.status !== "Cancelled" ? o.totalPrice : 0), 0),
    }));
  }, []);

  const handleOrderUpdated = (updated: OrderRecord) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    fetchOrders();
  };

  const handleOrderDeleted = (id: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== id));
    fetchOrders();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  };

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className={styles.shell}>
      {mobileMenuOpen && (
        <div
          className={styles.sidebarBackdrop}
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.sidebarTop}>
          <div className={styles.brandGroup}>
            <div className={styles.brandLeft}>
              <span className={styles.brandTitle}>ITMINAAN</span>
              <span className={styles.brandBadge}>ADMIN</span>
            </div>
            {mobileMenuOpen && (
              <button
                type="button"
                className={styles.mobileMenuBtn}
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <nav className={styles.navTabs}>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === "orders" ? styles.navTabActive : ""}`}
              onClick={() => selectTab("orders")}
            >
              <span className={styles.navTabLabel}>
                <ShoppingBag size={16} />
                <span>Orders</span>
              </span>
              {summary.pendingCount > 0 && (
                <span className={styles.pillCount}>{summary.pendingCount}</span>
              )}
            </button>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === "products" ? styles.navTabActive : ""}`}
              onClick={() => selectTab("products")}
            >
              <span className={styles.navTabLabel}>
                <Package size={16} />
                <span>Products</span>
              </span>
            </button>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === "payments" ? styles.navTabActive : ""}`}
              onClick={() => selectTab("payments")}
            >
              <span className={styles.navTabLabel}>
                <CreditCard size={16} />
                <span>Payments</span>
              </span>
            </button>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === "delivery" ? styles.navTabActive : ""}`}
              onClick={() => selectTab("delivery")}
            >
              <span className={styles.navTabLabel}>
                <Truck size={16} />
                <span>Delivery Fees</span>
              </span>
            </button>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === "reviews" ? styles.navTabActive : ""}`}
              onClick={() => selectTab("reviews")}
            >
              <span className={styles.navTabLabel}>
                <MessageSquare size={16} />
                <span>Reviews</span>
              </span>
            </button>
            <button
              type="button"
              className={`${styles.navTab} ${activeTab === "settings" ? styles.navTabActive : ""}`}
              onClick={() => selectTab("settings")}
            >
              <span className={styles.navTabLabel}>
                <Settings size={16} />
                <span>All Settings</span>
              </span>
            </button>
          </nav>
        </div>

        <div className={styles.sidebarFooter}>
          <OrderSoundNotifier onNewOrders={handleNewOrders} />
          <div className={styles.adminMeta} title={adminEmail}>
            Signed in as <strong>{adminName}</strong>
          </div>
          <button type="button" className={styles.logoutBtn} onClick={handleLogout}>
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className={styles.mainArea}>
        <div className={styles.mobileHeader}>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={16} />
            <span>Menu</span>
          </button>
          <div className={styles.brandLeft}>
            <span className={styles.brandTitle}>ITMINAAN</span>
            <span className={styles.brandBadge}>ADMIN</span>
          </div>
        </div>

        <main className={styles.container}>
          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Total Orders</div>
              <div className={styles.statValue}>{summary.totalOrders}</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Pending Confirmation</div>
              <div className={styles.statValue}>{summary.pendingCount}</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Gross Revenue (excl. Cancelled)</div>
              <div className={styles.statValue}>Rs. {summary.totalRevenue.toLocaleString()}</div>
            </div>
          </div>

          {activeTab === "orders" && (
            <OrdersPanel
              orders={orders}
              loading={ordersLoading}
              onRefresh={fetchOrders}
              onOrderUpdated={handleOrderUpdated}
              onOrderDeleted={handleOrderDeleted}
            />
          )}
          {activeTab === "products" && <ProductsPanel />}
          {activeTab === "payments" && <SettingsPanel section="payments" />}
          {activeTab === "delivery" && <SettingsPanel section="delivery" />}
          {activeTab === "reviews" && <ReviewsPanel />}
          {activeTab === "settings" && <SettingsPanel section="all" />}
        </main>
      </div>
    </div>
  );
}
