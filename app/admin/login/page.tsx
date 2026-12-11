'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './AdminLogin.module.css';

export default function AdminLoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [name, setName] = useState('Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/auth/me').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/admin/auth/setup').then((r) => r.json()),
    ])
      .then(([meData, setupData]) => {
        if (meData?.authenticated) {
          router.replace('/admin');
          return;
        }
        setNeedsSetup(Boolean(setupData?.needsSetup));
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const payload = needsSetup ? { name, email, password } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Authentication failed');
      }

      router.replace('/admin');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.card}>
          <div className={styles.brand}>KAPRAFIX ADMIN</div>
          <p className={styles.subtitle}>Checking session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.card}>
        <div className={styles.brand}>KAPRAFIX STORE</div>
        <h1 className={styles.title}>
          {needsSetup ? 'Create Admin Account' : 'Admin Sign In'}
        </h1>
        <p className={styles.subtitle}>
          {needsSetup
            ? 'First-time setup: create your store admin credentials. This setup will lock automatically once created.'
            : 'Sign in to manage products, prices, images, orders, and store settings.'}
        </p>

        <form onSubmit={handleSubmit} className={styles.form}>
          {needsSetup && (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="admin-name">
                Admin Name
              </label>
              <input
                id="admin-name"
                type="text"
                className={styles.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="admin-email">
              Email Address
            </label>
            <input
              id="admin-email"
              type="email"
              className={styles.input}
              placeholder="admin@kaprafix.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="admin-password">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              className={styles.input}
              placeholder={needsSetup ? 'Minimum 6 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={needsSetup ? 6 : 1}
            />
          </div>

          {error && <div className={styles.error}>{error}</div>}

          <button type="submit" className={styles.button} disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : needsSetup
                ? 'Create Admin & Enter Dashboard'
                : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
