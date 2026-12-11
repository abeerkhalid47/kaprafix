"use client";

import React, { useEffect, useState } from "react";
import { Edit3, Plus, Trash2, Upload, X } from "lucide-react";
import type { ProductImage, ProductVariant, StoreProduct } from "@/lib/types";
import styles from "./Admin.module.css";

interface ProductFormState {
  id?: string;
  title: string;
  handle: string;
  description: string;
  active: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
}

const emptyForm = (): ProductFormState => ({
  title: "",
  handle: "",
  description: "",
  active: true,
  images: [],
  variants: [
    {
      id: `var-${Date.now()}`,
      title: "1 Bag",
      sku: "",
      price: 1300,
      compareAtPrice: 1884,
      stock: 100,
      availableForSale: true,
    },
  ],
});

export function ProductsPanel() {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/products", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/products", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.products) setProducts(data.products);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (p: StoreProduct) => {
    setForm({
      id: p.id,
      title: p.title,
      handle: p.handle,
      description: p.description,
      active: p.active !== false,
      images: p.images || [],
      variants: p.variants || [],
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (res.ok && data.image) {
          setForm((prev) => ({
            ...prev,
            images: [...prev.images, { url: data.image.url, publicId: data.image.publicId, altText: prev.title || "Product image" }],
          }));
        } else {
          alert(data.error || "Image upload failed");
        }
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleMoveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= form.images.length) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, images: next };
    });
  };

  const handleVariantChange = (index: number, field: keyof ProductVariant, value: unknown) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    }));
  };

  const addVariant = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: `var-${Date.now()}-${prev.variants.length + 1}`,
          title: "New Option",
          price: 1300,
          compareAtPrice: 1884,
          stock: 50,
          availableForSale: true,
        },
      ],
    }));
  };

  const removeVariant = (index: number) => {
    if (form.variants.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const url = isEdit ? `/api/admin/products/${form.id}` : "/api/admin/products";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Failed to save product");
        return;
      }
      setModalOpen(false);
      await fetchProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Delete this product permanently?")) return;
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  return (
    <div className={styles.panelCard}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>Products ({products.length})</h2>
        <button type="button" className={styles.primaryBtn} onClick={openCreate}>
          <Plus size={15} />
          <span>Add Product</span>
        </button>
      </div>

      {loading ? (
        <p style={{ color: "#6b6560", padding: 20 }}>Loading products...</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Handle</th>
                <th>Base Price</th>
                <th>Variants</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {p.images[0]?.url && (
                        <img
                          src={p.images[0].url}
                          alt={p.title}
                          style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 8 }}
                        />
                      )}
                      <div>
                        <div style={{ fontWeight: 700 }}>{p.title}</div>
                        <div style={{ fontSize: 12, color: "#6b6560", maxWidth: 260, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {p.description}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontSize: 12, color: "#6b6560" }}>{p.handle}</td>
                  <td style={{ fontWeight: 700 }}>Rs. {p.price.toLocaleString()}</td>
                  <td>{p.variants.length} options</td>
                  <td>
                    <span className={`${styles.statusBadge} ${p.active !== false ? styles.statusDelivered : styles.statusCancelled}`}>
                      {p.active !== false ? "Active" : "Hidden"}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button type="button" className={styles.secondaryBtn} onClick={() => openEdit(p)}>
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className={styles.dangerBtn}
                        onClick={() => handleDeleteProduct(p.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setModalOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>
                {form.id ? "Edit Product" : "Add New Product"}
              </h3>
              <button type="button" className={styles.secondaryBtn} onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className={styles.grid2}>
                <div className={styles.field}>
                  <label className={styles.label}>Title</label>
                  <input
                    className={styles.input}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>URL Handle</label>
                  <input
                    className={styles.input}
                    value={form.handle}
                    placeholder="crafted-handbag"
                    onChange={(e) => setForm({ ...form, handle: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label}>Description</label>
                <textarea
                  className={styles.textarea}
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className={styles.field}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  />
                  Visible on storefront
                </label>
              </div>

              <div className={styles.field} style={{ marginTop: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <label className={styles.label}>Product Images (Cloudinary)</label>
                  <label className={styles.secondaryBtn} style={{ cursor: "pointer" }}>
                    <Upload size={13} />
                    <span>{uploading ? "Uploading..." : "Upload Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={handleImageUpload}
                      disabled={uploading}
                    />
                  </label>
                </div>
                <div className={styles.imageGrid}>
                  {form.images.map((img, idx) => (
                    <div key={idx} className={styles.imageThumb}>
                      <img src={img.url} alt={img.altText || "Product"} />
                      <button
                        type="button"
                        className={styles.imageRemoveBtn}
                        onClick={() => handleRemoveImage(idx)}
                        title="Remove image"
                      >
                        ×
                      </button>
                      <div
                        style={{
                          position: "absolute",
                          bottom: 4,
                          left: 4,
                          right: 4,
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 4,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleMoveImage(idx, -1)}
                          disabled={idx === 0}
                          style={{
                            border: "none",
                            borderRadius: 4,
                            padding: "2px 6px",
                            fontSize: 11,
                            background: "rgba(0,0,0,0.65)",
                            color: "#fff",
                            cursor: idx === 0 ? "default" : "pointer",
                            opacity: idx === 0 ? 0.4 : 1,
                          }}
                          title="Move left"
                        >
                          ←
                        </button>
                        {idx === 0 && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              background: "rgba(200,148,58,0.92)",
                              color: "#fff",
                              padding: "2px 5px",
                              borderRadius: 4,
                            }}
                          >
                            Main
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleMoveImage(idx, 1)}
                          disabled={idx === form.images.length - 1}
                          style={{
                            border: "none",
                            borderRadius: 4,
                            padding: "2px 6px",
                            fontSize: 11,
                            background: "rgba(0,0,0,0.65)",
                            color: "#fff",
                            cursor: idx === form.images.length - 1 ? "default" : "pointer",
                            opacity: idx === form.images.length - 1 ? 0.4 : 1,
                          }}
                          title="Move right"
                        >
                          →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.field} style={{ marginTop: 18 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <label className={styles.label}>Variants & Pricing</label>
                  <button type="button" className={styles.secondaryBtn} onClick={addVariant}>
                    <Plus size={13} />
                    <span>Add Variant</span>
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {form.variants.map((v, idx) => (
                    <div
                      key={v.id}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.4fr 1fr 1fr 0.8fr auto",
                        gap: 8,
                        alignItems: "end",
                        padding: 10,
                        background: "#fafaf7",
                        borderRadius: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11, color: "#6b6560", marginBottom: 4 }}>Option Title</div>
                        <input
                          className={styles.input}
                          style={{ width: "100%" }}
                          value={v.title}
                          onChange={(e) => handleVariantChange(idx, "title", e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "#6b6560", marginBottom: 4 }}>Price (PKR)</div>
                        <input
                          type="number"
                          className={styles.input}
                          style={{ width: "100%" }}
                          value={v.price}
                          onChange={(e) => handleVariantChange(idx, "price", Number(e.target.value))}
                          required
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "#6b6560", marginBottom: 4 }}>Compare At</div>
                        <input
                          type="number"
                          className={styles.input}
                          style={{ width: "100%" }}
                          value={v.compareAtPrice || ""}
                          onChange={(e) =>
                            handleVariantChange(
                              idx,
                              "compareAtPrice",
                              e.target.value ? Number(e.target.value) : undefined
                            )
                          }
                        />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "#6b6560", marginBottom: 4 }}>Stock</div>
                        <input
                          type="number"
                          className={styles.input}
                          style={{ width: "100%" }}
                          value={v.stock}
                          onChange={(e) => {
                            const s = Number(e.target.value);
                            handleVariantChange(idx, "stock", s);
                            handleVariantChange(idx, "availableForSale", s > 0);
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        className={styles.dangerBtn}
                        onClick={() => removeVariant(idx)}
                        disabled={form.variants.length <= 1}
                        title="Remove variant"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={saving || uploading}>
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
