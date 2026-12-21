import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { MASTERS, getServiceById, getMasterById, getPostById } from './constants';
import { openCombinedReceiptPDF } from './pdfReceipt';

const API_URL = `http://${window.location.hostname}:8000`;

function Admin() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  const [bookings, setBookings] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [extraDrafts, setExtraDrafts] = useState({});
  const [noteDrafts, setNoteDrafts] = useState({});

  const loadBookings = useCallback(async () => {
    if (!token || (role !== 'admin' && role !== 'master')) {
      navigate('/login');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/bookings/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setBookings(data);
        const notes = {};
        data.forEach((b) => {
          notes[b.id] = b.master_note || '';
        });
        setNoteDrafts(notes);
      } else {
        navigate('/login');
      }
    } catch (err) {
      console.error(err);
    }
  }, [token, role, navigate]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleStatusChange = async (bookingId, newStatus) => {
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: newStatus,
          master_note: noteDrafts[bookingId] ?? '',
        }),
      });
      if (res.ok) {
        loadBookings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveNote = async (booking) => {
    await handleStatusChange(booking.id, booking.status);
  };

  const handleAddExtraItem = async (bookingId) => {
    const draft = extraDrafts[bookingId];
    if (!draft?.title?.trim() || !draft?.price) return;

    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: draft.title.trim(),
          price: Number(draft.price),
        }),
      });
      if (res.ok) {
        setExtraDrafts((prev) => ({ ...prev, [bookingId]: { title: '', price: '' } }));
        loadBookings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteExtraItem = async (itemId) => {
    try {
      const res = await fetch(`${API_URL}/bookings/items/${itemId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        loadBookings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getVisitSiblings = (targetBooking) => {
    const dayKey = targetBooking.start_time
      ? new Date(targetBooking.start_time).toISOString().split('T')[0]
      : 'nodate';
    return bookings.filter((item) => {
      const itemDay = item.start_time ? new Date(item.start_time).toISOString().split('T')[0] : 'nodate';
      return item.car?.id === targetBooking.car?.id && itemDay === dayKey;
    });
  };

  // --- АНАЛІТИКА ДЛЯ ВЛАСНИКА СТО (ADMIN) ---
  const totalRevenue = bookings.reduce((sum, b) => sum + Number(b.total_price || 0), 0);
  const completedCount = bookings.filter((b) => b.status === 'completed').length;
  const inProgressCount = bookings.filter((b) => b.status === 'in_progress').length;

  const revenueByDateMap = {};
  bookings.forEach((b) => {
    const dayKey = b.start_time
      ? new Date(b.start_time).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' })
      : 'Без дати';
    revenueByDateMap[dayKey] = (revenueByDateMap[dayKey] || 0) + Number(b.total_price || 0);
  });
  const revenueChartData = Object.entries(revenueByDateMap).slice(-7);
  const maxDayRevenue = Math.max(...revenueChartData.map(([, val]) => val), 1);

  const masterStats = MASTERS.map((m) => {
    const mBookings = bookings.filter((b) => Number(b.master_id) === Number(m.id));
    const mRevenue = mBookings.reduce((sum, b) => sum + Number(b.total_price || 0), 0);
    const mCompleted = mBookings.filter((b) => b.status === 'completed').length;
    const ratedList = mBookings.filter((b) => b.rating);
    const avgRating =
      ratedList.length > 0
        ? (ratedList.reduce((acc, b) => acc + b.rating, 0) / ratedList.length).toFixed(1)
        : null;

    return {
      ...m,
      ordersCount: mBookings.length,
      completedCount: mCompleted,
      revenue: mRevenue,
      avgRating,
      reviewsCount: ratedList.length,
    };
  });
  const maxMasterOrders = Math.max(...masterStats.map((m) => m.ordersCount), 1);

  const filteredBookings = bookings.filter((b) => {
    if (dateFilter !== 'all' && b.start_time) {
      const bDate = new Date(b.start_time).toDateString();
      const target = new Date();
      if (dateFilter === 'tomorrow') target.setDate(target.getDate() + 1);
      if (bDate !== target.toDateString()) return false;
    }

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const plate = (b.car?.plate_number || '').toLowerCase();
    const carName = `${b.car?.brand || ''} ${b.car?.model || ''}`.toLowerCase();
    const clientName = (b.client?.full_name || '').toLowerCase();
    return plate.includes(q) || carName.includes(q) || clientName.includes(q);
  });

  const renderedVisitKeys = new Set();

  return (
    <div className="page-container" style={{ maxWidth: '1280px', margin: '0 auto', boxSizing: 'border-box', overflowX: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>
            {role === 'admin' ? '👑 Панель управління Власника СТО' : '🔧 Робоче місце Майстра'}
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
            {role === 'admin'
              ? 'Фінансова аналітика, завантаженість персоналу та контроль замовлень-нарядів'
              : 'Управління замовленнями-нарядами, додатковими роботами та актами'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            className="form-control"
            style={{ width: '220px' }}
            placeholder="🔍 Пошук: номер авто або клієнт..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setDateFilter('all')}
            className={`btn btn-sm ${dateFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Всі записи
          </button>
          <button
            type="button"
            onClick={() => setDateFilter('today')}
            className={`btn btn-sm ${dateFilter === 'today' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Сьогодні
          </button>
          <button
            type="button"
            onClick={() => setDateFilter('tomorrow')}
            className={`btn btn-sm ${dateFilter === 'tomorrow' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Завтра
          </button>
        </div>
      </div>

      {/* КАРТКИ KPI */}
      <div className="hero-stats" style={{ marginBottom: '22px' }}>
        <div className="glass-card" style={{ marginBottom: 0 }}>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Всього нарядів</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff', marginTop: '4px' }}>{bookings.length}</div>
        </div>
        <div className="glass-card" style={{ marginBottom: 0 }}>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Зараз у боксах</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fbbf24', marginTop: '4px' }}>{inProgressCount}</div>
        </div>
        <div className="glass-card" style={{ marginBottom: 0 }}>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Виконано робіт</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#34d399', marginTop: '4px' }}>{completedCount}</div>
        </div>
        <div className="glass-card" style={{ marginBottom: 0 }}>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Загальна виручка</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#38bdf8', marginTop: '4px' }}>{totalRevenue} грн</div>
        </div>
      </div>

      {/* АНАЛІТИКА ВЛАСНИКА СТО */}
      {role === 'admin' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', marginBottom: '22px' }}>
          <div className="glass-card" style={{ marginBottom: 0 }}>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '4px' }}>📈 Динаміка виручки СТО по днях</h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '18px' }}>
              Сума сформованих замовлень-нарядів (грн)
            </p>

            {revenueChartData.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.88rem' }}>Недостатньо даних для побудови графіка.</p>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '14px', height: '180px', paddingTop: '24px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                {revenueChartData.map(([day, amount]) => {
                  const heightPct = Math.max(12, Math.round((amount / maxDayRevenue) * 100));
                  return (
                    <div key={day} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#38bdf8', marginBottom: '6px' }}>
                        {amount} ₴
                      </div>
                      <div
                        style={{
                          width: '100%',
                          maxWidth: '46px',
                          height: `${heightPct}%`,
                          background: 'linear-gradient(180deg, #38bdf8 0%, #2563eb 100%)',
                          borderRadius: '8px 8px 0 0',
                          boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
                          transition: 'height 0.4s ease',
                        }}
                      />
                      <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '8px', fontWeight: 600 }}>
                        {day}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="glass-card" style={{ marginBottom: 0 }}>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '4px' }}>👨‍🔧 Завантаженість та рейтинг майстрів</h3>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '14px' }}>
              Кількість нарядів, виручка та середня оцінка клієнтів
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {masterStats.map((m) => {
                const loadPct = Math.round((m.ordersCount / maxMasterOrders) * 100);
                return (
                  <div key={m.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', marginBottom: '4px' }}>
                      <div>
                        <strong style={{ color: '#fff' }}>{m.name}</strong>{' '}
                        {m.avgRating && (
                          <span style={{ color: '#fbbf24', fontSize: '0.78rem', marginLeft: '4px' }}>
                            ★ {m.avgRating} ({m.reviewsCount})
                          </span>
                        )}
                      </div>
                      <div style={{ color: '#cbd5e1', fontSize: '0.8rem' }}>
                        <strong>{m.ordersCount}</strong> нарядів • <span style={{ color: '#38bdf8', fontWeight: 700 }}>{m.revenue} грн</span>
                      </div>
                    </div>
                    <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${loadPct}%`,
                          height: '100%',
                          background: m.ordersCount > 0 ? 'linear-gradient(90deg, #10b981, #38bdf8)' : 'transparent',
                          borderRadius: '999px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ТАБЛИЦЯ ЗАМОВЛЕНЬ-НАРЯДІВ БЕЗ ГОРИЗОНТАЛЬНОЇ ПРОКРУТКИ */}
      <div className="glass-card" style={{ width: '100%', boxSizing: 'border-box' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', tableLayout: 'fixed' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8', fontSize: '0.74rem', textTransform: 'uppercase' }}>
              <th style={{ padding: '10px 8px', width: '95px' }}>Час</th>
              <th style={{ padding: '10px 8px', width: '150px' }}>Клієнт та авто</th>
              <th style={{ padding: '10px 8px' }}>Замовлення-наряд та виявлені поломки</th>
              <th style={{ padding: '10px 8px', width: '175px' }}>Майстер / Пост</th>
              <th style={{ padding: '10px 8px', width: '85px' }}>Сума</th>
              <th style={{ padding: '10px 8px', width: '150px' }}>Статус та акт</th>
            </tr>
          </thead>
          <tbody>
            {filteredBookings.map((b) => {
              const srv = getServiceById(b.service_id);
              const mst = getMasterById(b.master_id);
              const post = getPostById(b.post_id);
              const dateStr = b.start_time
                ? new Date(b.start_time).toLocaleString('uk-UA', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '—';

              const extraDraft = extraDrafts[b.id] || { title: '', price: '' };

              const visitDay = b.start_time ? new Date(b.start_time).toISOString().split('T')[0] : 'nodate';
              const visitKey = `${b.car?.id || 'car'}_${visitDay}`;
              const isFirstRowOfVisit = !renderedVisitKeys.has(visitKey);
              if (isFirstRowOfVisit) renderedVisitKeys.add(visitKey);
              const visitGroup = getVisitSiblings(b);

              return (
                <tr key={b.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', verticalAlign: 'top' }}>
                  <td style={{ padding: '12px 8px', color: '#60a5fa', fontWeight: 700, fontSize: '0.84rem', wordWrap: 'break-word' }}>
                    {dateStr}
                  </td>

                  <td style={{ padding: '12px 8px', wordWrap: 'break-word' }}>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.88rem' }}>{b.client?.full_name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{b.client?.phone}</div>
                    <div style={{ fontWeight: 700, color: '#e2e8f0', marginTop: '5px', fontSize: '0.85rem' }}>
                      {b.car?.brand} {b.car?.model}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#38bdf8', fontFamily: 'monospace' }}>
                      {b.car?.plate_number}
                    </div>
                  </td>

                  <td style={{ padding: '12px 8px' }}>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem', lineHeight: 1.35 }}>
                      {srv.icon} {srv.name} <span style={{ color: '#94a3b8', fontWeight: 500 }}>({b.price} грн)</span>
                    </div>

                    {b.discount_amount > 0 && (
                      <div style={{ fontSize: '0.76rem', color: '#34d399', marginTop: '3px' }}>
                        🎟️ Знижка {b.promo_code ? `(${b.promo_code})` : ''}: −{b.discount_amount} грн
                      </div>
                    )}

                    {b.client_comment && (
                      <div style={{ marginTop: '6px', fontSize: '0.78rem', color: '#cbd5e1', background: 'rgba(255,255,255,0.04)', padding: '5px 8px', borderRadius: '6px' }}>
                        💬 Скарга: {b.client_comment}
                      </div>
                    )}

                    {b.extra_items && b.extra_items.length > 0 && (
                      <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {b.extra_items.map((item) => (
                          <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: '#fbbf24', background: 'rgba(245, 158, 11, 0.1)', padding: '4px 8px', borderRadius: '6px' }}>
                            <span>+ {item.title} ({item.price} грн)</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteExtraItem(item.id)}
                              style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontWeight: 700 }}
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
                      <input
                        type="text"
                        className="form-control"
                        style={{ fontSize: '0.78rem', padding: '5px 8px', minWidth: 0, flex: 1 }}
                        placeholder="+ Виявлена поломка / запчастина..."
                        value={extraDraft.title}
                        onChange={(e) =>
                          setExtraDrafts((prev) => ({
                            ...prev,
                            [b.id]: { ...extraDraft, title: e.target.value },
                          }))
                        }
                      />
                      <input
                        type="number"
                        className="form-control"
                        style={{ width: '72px', fontSize: '0.78rem', padding: '5px 6px' }}
                        placeholder="Ціна"
                        value={extraDraft.price}
                        onChange={(e) =>
                          setExtraDrafts((prev) => ({
                            ...prev,
                            [b.id]: { ...extraDraft, price: e.target.value },
                          }))
                        }
                      />
                      <button
                        type="button"
                        onClick={() => handleAddExtraItem(b.id)}
                        className="btn btn-primary btn-sm"
                        style={{ padding: '4px 10px' }}
                      >
                        +
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                      <input
                        type="text"
                        className="form-control"
                        style={{ fontSize: '0.78rem', padding: '5px 8px', minWidth: 0, flex: 1 }}
                        placeholder="Технічний висновок та рекомендації..."
                        value={noteDrafts[b.id] ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveNote(b)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '4px 9px' }}
                        title="Зберегти висновок"
                      >
                        💾
                      </button>
                    </div>

                    {b.rating && (
                      <div style={{ marginTop: '6px', fontSize: '0.76rem', color: '#fbbf24' }}>
                        Оцінка клієнта: {'★'.repeat(b.rating)} {b.review_text ? `— «${b.review_text}»` : ''}
                      </div>
                    )}
                  </td>

                  <td style={{ padding: '12px 8px', wordWrap: 'break-word' }}>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.86rem' }}>{mst.name}</div>
                    <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: '2px' }}>{post.name}</div>
                  </td>

                  <td style={{ padding: '12px 8px', fontWeight: 800, color: '#38bdf8', fontSize: '0.92rem' }}>
                    {b.total_price} грн
                  </td>

                  <td style={{ padding: '12px 8px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <select
                        className="form-control"
                        style={{ fontSize: '0.8rem', padding: '5px 6px', width: '100%' }}
                        value={b.status}
                        onChange={(e) => handleStatusChange(b.id, e.target.value)}
                      >
                        <option value="pending">🟡 Очікує</option>
                        <option value="in_progress">🔵 У роботі</option>
                        <option value="completed">🟢 Виконано</option>
                      </select>

                      {isFirstRowOfVisit && (
                        <button
                          type="button"
                          onClick={() => openCombinedReceiptPDF(visitGroup)}
                          className="btn btn-sm"
                          style={{
                            width: '100%',
                            background: 'rgba(16, 185, 129, 0.2)',
                            color: '#34d399',
                            border: '1px solid rgba(16, 185, 129, 0.45)',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            padding: '6px 8px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          📄 Зведений чек
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Admin;