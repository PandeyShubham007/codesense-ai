import { useState, FormEvent } from 'react';
import { login, signup, setAccessToken } from '../api/client';
import type { User } from '../types';

interface Props {
  onAuth: (user: User) => void;
}

export function AuthPanel({ onAuth }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = mode === 'login' ? await login(email, password) : await signup(email, password);
      setAccessToken(result.accessToken);
      onAuth(result.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <p className="section-label">{mode === 'login' ? 'Log in' : 'Create account'}</p>
      <form onSubmit={handleSubmit} className="repo-form">
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password (min 8 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
        {error && <div className="error-banner">{error}</div>}
        <button className="primary" type="submit" disabled={loading}>
          {loading ? <span className="spinner" /> : mode === 'login' ? 'Log in' : 'Sign up'}
        </button>
      </form>
      <button
        className="secondary"
        style={{ width: '100%', marginTop: 4 }}
        onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
      >
        {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Log in'}
      </button>
      <p style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 10 }}>
        Optional — saves your repo history &amp; chat. You can also use every feature below without an account.
      </p>
    </div>
  );
}
