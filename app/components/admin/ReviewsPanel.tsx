'use client';

import React, { useEffect, useState } from 'react';
import styles from './Admin.module.css';

interface AdminReviewItem {
  id: string;
  name: string;
  location: string;
  rating: number;
  text: string;
  label: string;
  imageUrls: string[];
  status: 'published' | 'pending';
  createdAt: string;
}

export function ReviewsPanel() {
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchReviews = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/reviews');
      if (!res.ok) throw new Error('Failed to load reviews');
      const data = (await res.json()) as { reviews?: AdminReviewItem[] };
      setReviews(data.reviews || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/admin/reviews')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load reviews');
        return (await res.json()) as { reviews?: AdminReviewItem[] };
      })
      .then((data) => {
        if (active) setReviews(data.reviews || []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load reviews');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleStatus = async (review: AdminReviewItem) => {
    const nextStatus = review.status === 'published' ? 'pending' : 'published';
    setBusyId(review.id);
    try {
      const res = await fetch(`/api/admin/reviews/${review.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error('Failed to update review');
      setReviews((prev) =>
        prev.map((r) => (r.id === review.id ? { ...r, status: nextStatus } : r))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update review');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this review permanently?')) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete review');
      setReviews((prev) => prev.filter((r) => r.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete review');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Customer Reviews</h2>
          <p className={styles.panelSubtitle}>
            Moderate customer reviews and photos shown on the storefront.
          </p>
        </div>
        <button type="button" className={styles.secondaryBtn} onClick={fetchReviews}>
          Refresh
        </button>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      {loading ? (
        <div className={styles.emptyState}>Loading reviews...</div>
      ) : reviews.length === 0 ? (
        <div className={styles.emptyState}>No reviews found.</div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Rating</th>
                <th>Review</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((rev) => (
                <tr key={rev.id}>
                  <td>
                    <div className={styles.cellPrimary}>{rev.name}</div>
                    <div className={styles.cellSecondary}>{rev.location || 'Pakistan'}</div>
                  </td>
                  <td>{'★'.repeat(Math.max(1, Math.min(5, rev.rating)))}</td>
                  <td style={{ maxWidth: 380 }}>
                    {rev.label && <div className={styles.cellPrimary}>{rev.label}</div>}
                    <div className={styles.cellSecondary}>{rev.text}</div>
                    {rev.imageUrls?.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        {rev.imageUrls.map((url, idx) => (
                          <a key={idx} href={url} target="_blank" rel="noreferrer">
                            <img
                              src={url}
                              alt="Review"
                              style={{
                                width: 40,
                                height: 40,
                                objectFit: 'cover',
                                borderRadius: 6,
                                border: '1px solid #e4e4e7',
                              }}
                            />
                          </a>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      className={
                        rev.status === 'published' ? styles.badgeConfirmed : styles.badgePending
                      }
                    >
                      {rev.status === 'published' ? 'Published' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        disabled={busyId === rev.id}
                        onClick={() => handleToggleStatus(rev)}
                      >
                        {rev.status === 'published' ? 'Hide' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        className={styles.dangerBtn}
                        disabled={busyId === rev.id}
                        onClick={() => handleDelete(rev.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
