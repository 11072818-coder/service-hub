import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

const API_URL = `http://${window.location.hostname}:8000`;

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });

      const data = await response.json();
      if (response.ok) {
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('role', data.role);

        if (data.role === 'admin' || data.role === 'master') {
          navigate('/admin');
        } else {
          navigate('/dashboard');
        }
      } else {
        setError(data.detail || 'Неправильний логін або пароль');
      }
    } catch (err) {
      setError('Помилка з’єднання з сервером');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (u, p) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="auth-wrapper">
      <div className="glass-card auth-card" style={{ maxWidth: '480px' }}>
        <h2 style={{ marginBottom: '6px' }}>Вхід у Service Hub</h2>
        <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '20px' }}>
          Увійдіть у свій кабінет клієнта або робочу панель СТО
        </p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label className="form-label">Логін</label>
            <input
              type="text"
              className="form-control"
              placeholder="Введіть ваш логін"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Пароль</label>
            <input
              type="password"
              className="form-control"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }} disabled={loading}>
            {loading ? 'Перевірка...' : 'Увійти'}
          </button>
        </form>

        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: '8px' }}>
            Швидкий вхід для персоналу СТО (пароль: 123):
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => fillDemo('admin', '123')} className="btn btn-secondary btn-sm">
              👑 Власник
            </button>
            <button type="button" onClick={() => fillDemo('reception', '123')} className="btn btn-secondary btn-sm">
              🔑 Савченко (Приймальник)
            </button>
            <button type="button" onClick={() => fillDemo('master1', '123')} className="btn btn-secondary btn-sm">
              🔧 Петренко (ТО/Ходова)
            </button>
            <button type="button" onClick={() => fillDemo('master2', '123')} className="btn btn-secondary btn-sm">
              ⚡ Коваленко (Електрик)
            </button>
            <button type="button" onClick={() => fillDemo('master3', '123')} className="btn btn-secondary btn-sm">
              📐 Бондаренко (Розвал/Шини)
            </button>
            <button type="button" onClick={() => fillDemo('master4', '123')} className="btn btn-secondary btn-sm">
              ⚙️ Мельник (Моторист)
            </button>
            <button type="button" onClick={() => fillDemo('master5', '123')} className="btn btn-secondary btn-sm">
              ❄️ Ткаченко (Клімат)
            </button>
          </div>
        </div>

        <p style={{ marginTop: '18px', textAlign: 'center', fontSize: '0.9rem', color: '#94a3b8' }}>
          Ще не маєте акаунту? <Link to="/register" style={{ color: '#60a5fa', fontWeight: 600 }}>Зареєструватися</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;