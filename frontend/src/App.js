import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import './App.css';
import Booking from './Booking';
import Login from './Login';
import Register from './Register';
import Admin from './Admin';
import ClientDashboard from './ClientDashboard';

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  // На сторінках входу та реєстрації ховаємо верхнє меню
  if (location.pathname === '/login' || location.pathname === '/register') {
    return null;
  }

  const isStaff = token && (role === 'admin' || role === 'master');

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    navigate('/login');
  };

  const roleLabels = {
    admin: '👑 Власник СТО',
    master: '🔧 Майстер',
    client: '🚘 Клієнт',
  };

  return (
    <nav className="navbar">
      <Link to={isStaff ? '/admin' : '/booking'} className="navbar-brand">
        <span>⚙️</span>
        <span>Service <span className="logo-accent">Hub</span></span>
      </Link>

      <div className="navbar-links">
        {!isStaff && (
          <Link to="/booking" className={`nav-link ${location.pathname === '/booking' ? 'active' : ''}`}>
            Послуги та запис
          </Link>
        )}

        {token && role === 'client' && (
          <Link to="/dashboard" className={`nav-link ${location.pathname === '/dashboard' ? 'active' : ''}`}>
            Мій гараж та акти
          </Link>
        )}

        {isStaff && (
          <Link to="/admin" className={`nav-link ${location.pathname === '/admin' ? 'active' : ''}`}>
            Робоча панель СТО
          </Link>
        )}

        {token ? (
          <>
            <span className="role-badge">{roleLabels[role] || role}</span>
            <button onClick={handleLogout} className="btn btn-secondary btn-sm">
              Вийти
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-secondary btn-sm">Увійти</Link>
            <Link to="/register" className="btn btn-primary btn-sm">Реєстрація</Link>
          </>
        )}
      </div>
    </nav>
  );
}

function Footer() {
  const location = useLocation();
  if (location.pathname === '/login' || location.pathname === '/register') {
    return null;
  }

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div>
          <div className="footer-title">⚙️ Service Hub Auto</div>
          <div className="footer-text">
            Сучасний автосервіс повного циклу з прозорим цифровим обліком робіт, гарантією на запчастини та онлайн-записом 24/7.
          </div>
        </div>
        <div>
          <div className="footer-title">📍 Контакти та адреса</div>
          <div className="footer-text">
            м. Київ, вул. Промислова, 14<br />
            Тел.: +380 (67) 555-01-99<br />
            Email: service@servicehub.ua
          </div>
        </div>
        <div>
          <div className="footer-title">🕒 Графік роботи</div>
          <div className="footer-text">
            Пн – Пт: 09:00 – 19:00<br />
            Субота: 09:00 – 16:00<br />
            Неділя: вихідний (онлайн-запис працює цілодобово)
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Service Hub Auto. Усі права захищено.</span>
        <span>Інформаційна система автоматизації СТО</span>
      </div>
    </footer>
  );
}

function RootRedirect() {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  if (!token) {
    return <Navigate to="/login" replace />;
  }
  if (role === 'admin' || role === 'master') {
    return <Navigate to="/admin" replace />;
  }
  return <Navigate to="/booking" replace />;
}

function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/booking" element={<Booking />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/dashboard" element={<ClientDashboard />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <Footer />
    </Router>
  );
}

export default App;