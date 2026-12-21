import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

const API_URL = `http://${window.location.hostname}:8000`;

function Register() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const res = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          full_name: fullName,
          phone,
          password,
          role: 'client'
        })
      });

      const data = await res.json();
      if (res.ok) {
        navigate('/login');
      } else {
        setError(data.detail || 'Помилка реєстрації');
      }
    } catch (err) {
      setError('Помилка підключення до сервера');
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="glass-card auth-card">
        <h2 style={{ textAlign: 'center', marginBottom: '6px' }}>📝 Реєстрація клієнта</h2>
        <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '0.88rem', marginBottom: '20px' }}>
          Створіть особистий кабінет та цифровий гараж
        </p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleRegister}>
          <div className="form-group">
            <label className="form-label">Логін (для входу)</label>
            <input
              type="text"
              className="form-control"
              placeholder="Наприклад: ivan_k"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Прізвище та Ім'я</label>
            <input
              type="text"
              className="form-control"
              placeholder="Іван Коваленко"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Номер телефону</label>
            <input
              type="text"
              className="form-control"
              placeholder="+380 67 123 45 67"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Пароль</label>
            <input
              type="password"
              className="form-control"
              placeholder="Придумайте пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }}>
            Створити акаунт
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '18px', fontSize: '0.88rem', color: '#94a3b8' }}>
          Вже маєте акаунт? <Link to="/login" style={{ color: '#60a5fa', fontWeight: 600 }}>Увійти</Link>
        </div>
      </div>
    </div>
  );
}

export default Register;