import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getServiceById, getMasterById, getPostById } from './constants';
import { openCombinedReceiptPDF } from './pdfReceipt';

const API_URL = `http://${window.location.hostname}:8000`;

function LicensePlate({ plate }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'stretch',
        background: '#f8fafc',
        color: '#0f172a',
        border: '1.5px solid #334155',
        borderRadius: '6px',
        overflow: 'hidden',
        fontFamily: 'monospace',
        fontWeight: 800,
        fontSize: '0.82rem',
        letterSpacing: '0.6px',
        boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#1d4ed8',
          color: '#ffffff',
          fontSize: '0.58rem',
          fontWeight: 800,
          padding: '2px 5px',
          lineHeight: 1.05,
        }}
      >
        <span style={{ display: 'block', width: '10px', height: '3px', background: '#facc15', marginBottom: '2px', borderRadius: '1px' }} />
        UA
      </span>
      <span style={{ padding: '3px 9px', display: 'inline-flex', alignItems: 'center' }}>
        {plate}
      </span>
    </span>
  );
}

function ClientDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  const [user, setUser] = useState(null);
  const [cars, setCars] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loyalty, setLoyalty] = useState({ completed_visits: 0, loyalty_percent: 0 });

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [year, setYear] = useState('');
  const [vin, setVin] = useState('');

  const [carMessage, setCarMessage] = useState({ type: '', text: '' });
  const [loadingCar, setLoadingCar] = useState(false);

  const [reviewDrafts, setReviewDrafts] = useState({});
  const [submittingReviewId, setSubmittingReviewId] = useState(null);

  const fetchData = useCallback(async () => {
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [userRes, carsRes, bookingsRes, loyaltyRes] = await Promise.all([
        fetch(`${API_URL}/users/me`, { headers }),
        fetch(`${API_URL}/cars/my`, { headers }),
        fetch(`${API_URL}/bookings/`, { headers }),
        fetch(`${API_URL}/loyalty/me`, { headers }),
      ]);

      if (userRes.ok) {
        setUser(await userRes.json());
      } else {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        navigate('/login');
        return;
      }

      if (carsRes.ok) setCars(await carsRes.json());
      if (bookingsRes.ok) setBookings(await bookingsRes.json());
      if (loyaltyRes.ok) setLoyalty(await loyaltyRes.json());
    } catch (err) {
      console.error('Помилка завантаження кабінету:', err);
    }
  }, [token, navigate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddCar = async (e) => {
    e.preventDefault();
    setCarMessage({ type: '', text: '' });

    if (!brand.trim() || !model.trim() || !plateNumber.trim()) {
      setCarMessage({ type: 'error', text: 'Заповніть марку, модель та держномер автомобіля.' });
      return;
    }

    setLoadingCar(true);
    try {
      const res = await fetch(`${API_URL}/cars/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          brand: brand.trim(),
          model: model.trim(),
          plate_number: plateNumber.trim().toUpperCase(),
          year: year ? Number(year) : null,
          vin: vin.trim() ? vin.trim().toUpperCase() : null,
        }),
      });

      if (res.ok) {
        setBrand('');
        setModel('');
        setPlateNumber('');
        setYear('');
        setVin('');
        setCarMessage({ type: 'success', text: '✅ Автомобіль успішно додано у ваш гараж!' });
        fetchData();
      } else {
        const errData = await res.json();
        setCarMessage({ type: 'error', text: errData.detail || 'Не вдалося додати автомобіль.' });
      }
    } catch (err) {
      setCarMessage({ type: 'error', text: 'Помилка з’єднання з сервером.' });
    } finally {
      setLoadingCar(false);
    }
  };

  const handleDeleteCar = async (carId, carTitle) => {
    if (!window.confirm(`Видалити ${carTitle} з вашого гаража?`)) return;
    setCarMessage({ type: '', text: '' });

    try {
      const res = await fetch(`${API_URL}/cars/${carId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        setCarMessage({ type: 'success', text: `🗑️ Автомобіль ${carTitle} видалено з гаража.` });
        fetchData();
      } else {
        const errData = await res.json();
        setCarMessage({ type: 'error', text: errData.detail || 'Не вдалося видалити автомобіль.' });
      }
    } catch (err) {
      setCarMessage({ type: 'error', text: 'Помилка з’єднання з сервером.' });
    }
  };

  const handleCancelVisit = async (visitItems) => {
    if (!window.confirm(`Скасувати весь візит (${visitItems.length} послуг)?`)) return;
    try {
      for (const b of visitItems) {
        await fetch(`${API_URL}/bookings/${b.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRatingSelect = (bookingId, stars) => {
    setReviewDrafts((prev) => ({
      ...prev,
      [bookingId]: { rating: stars, text: prev[bookingId]?.text || '' },
    }));
  };

  const handleReviewTextChange = (bookingId, text) => {
    setReviewDrafts((prev) => ({
      ...prev,
      [bookingId]: { rating: prev[bookingId]?.rating || 5, text },
    }));
  };

  const handleSubmitReview = async (bookingId) => {
    const draft = reviewDrafts[bookingId];
    if (!draft?.rating) return;

    setSubmittingReviewId(bookingId);
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating: draft.rating,
          review_text: draft.text,
        }),
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingReviewId(null);
    }
  };

  // Групуємо наряди одного авто в одну дату у спільний візит
  const groupedVisits = [];
  const visitMap = new Map();

  bookings.forEach((b) => {
    const dayKey = b.start_time ? new Date(b.start_time).toISOString().split('T')[0] : 'nodate';
    const key = `${b.car?.id || 'car'}_${dayKey}`;
    if (!visitMap.has(key)) {
      const group = { key, items: [] };
      visitMap.set(key, group);
      groupedVisits.push(group);
    }
    visitMap.get(key).items.push(b);
  });

  groupedVisits.forEach((g) => {
    g.items.sort((a, b) => new Date(a.start_time || 0) - new Date(b.start_time || 0));
  });

  return (
    <div className="page-container">
      <div style={{ marginBottom: '22px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.9rem', fontWeight: 800, marginBottom: '6px' }}>
          Вітаємо, {user?.full_name || user?.username || 'Клієнт'}!
        </h1>
        <p style={{ color: '#60a5fa', fontSize: '0.92rem', marginBottom: '10px' }}>
          Керуйте своїми автомобілями, переглядайте кошториси та завантажуйте акти робіт
        </p>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '6px 14px', borderRadius: '999px', fontSize: '0.84rem', color: '#34d399' }}>
          <span>🎟️ Ваша картка постійного клієнта: <strong>-{loyalty.loyalty_percent}%</strong></span>
          <span style={{ color: '#64748b' }}>|</span>
          <span>Завершено робіт: <strong>{loyalty.completed_visits}</strong></span>
        </div>
      </div>

      {/* БЛОК 1: МІЙ ГАРАЖ */}
      <div className="glass-card">
        <h3 style={{ marginBottom: '16px', fontSize: '1.15rem' }}>🚘 Мій гараж</h3>

        {cars.length > 0 ? (
          <div className="cars-grid" style={{ marginBottom: '22px' }}>
            {cars.map((car) => (
              <div key={car.id} className="car-item" style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#fff' }}>
                    {car.brand} {car.model} {car.year ? `(${car.year})` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCar(car.id, `${car.brand} ${car.model}`)}
                    title="Видалити автомобіль з гаража"
                    style={{
                      background: 'rgba(239, 68, 68, 0.14)',
                      color: '#f87171',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      borderRadius: '6px',
                      padding: '2px 7px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ✕
                  </button>
                </div>

                <div style={{ marginTop: '8px' }}>
                  <LicensePlate plate={car.plate_number} />
                </div>

                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '10px' }}>
                  VIN: <span style={{ color: car.vin ? '#e2e8f0' : '#64748b', fontFamily: 'monospace' }}>{car.vin || 'Не вказано'}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '18px' }}>
            У вашому гаражі ще немає доданих автомобілів. Додайте авто нижче, щоб записатися на СТО.
          </p>
        )}

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '16px' }}>
          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '12px' }}>
            + Додати новий автомобіль
          </div>

          {carMessage.text && (
            <div className={carMessage.type === 'error' ? 'alert-error' : 'alert-success'} style={{ marginBottom: '12px' }}>
              {carMessage.text}
            </div>
          )}

          <form onSubmit={handleAddCar}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '12px',
                marginBottom: '12px',
              }}
            >
              <input
                type="text"
                className="form-control"
                placeholder="Марка (напр. BMW)"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                required
              />
              <input
                type="text"
                className="form-control"
                placeholder="Модель (напр. X5)"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                required
              />
              <input
                type="text"
                className="form-control"
                placeholder="Держномер (напр. AA 7777 KI)"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                required
              />
              <input
                type="number"
                className="form-control"
                placeholder="Рік випуску"
                min="1960"
                max="2027"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
              <input
                type="text"
                className="form-control"
                placeholder="VIN-код (17 символів)"
                maxLength={17}
                value={vin}
                onChange={(e) => setVin(e.target.value.toUpperCase())}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loadingCar}>
              {loadingCar ? 'Збереження...' : 'Додати в гараж'}
            </button>
          </form>
        </div>
      </div>

      {/* БЛОК 2: ЗВЕДЕНІ ВІЗИТИ НА СТО ТА ЄДИНИЙ ЧЕК */}
      <div className="glass-card">
        <h3 style={{ marginBottom: '16px', fontSize: '1.15rem' }}>📅 Мої візити на СТО та зведені акти робіт</h3>

        {groupedVisits.length === 0 ? (
          <p style={{ color: '#94a3b8', fontSize: '0.92rem' }}>
            У вас поки немає записів на обслуговування. Перейдіть у розділ «Послуги та запис», щоб оформити візит.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {groupedVisits.map((visit) => {
              const first = visit.items[0];
              const last = visit.items[visit.items.length - 1];
              const visitTotal = visit.items.reduce((acc, item) => acc + Number(item.total_price || 0), 0);
              const allPending = visit.items.every((i) => i.status === 'pending');

              const dateLabel = first.start_time
                ? new Date(first.start_time).toLocaleDateString('uk-UA', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })
                : '—';
              const timeStart = first.start_time
                ? new Date(first.start_time).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
                : '';
              const timeEnd = last.end_time
                ? new Date(last.end_time).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
                : '';

              return (
                <div
                  key={visit.key}
                  style={{
                    background: 'rgba(15, 23, 42, 0.72)',
                    border: '1px solid rgba(59, 130, 246, 0.28)',
                    borderRadius: '14px',
                    padding: '18px',
                  }}
                >
                  {/* ШАПКА ВІЗИТУ З ОДНІЄЮ КНОПКОЮ PDF-ЧЕКА */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                      paddingBottom: '14px',
                      marginBottom: '14px',
                      borderBottom: '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontSize: '0.78rem', color: '#60a5fa', fontWeight: 700, textTransform: 'uppercase' }}>
                          Візит від {dateLabel} ({timeStart} – {timeEnd})
                        </div>
                        <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#fff', marginTop: '2px' }}>
                          {first.car ? `${first.car.brand} ${first.car.model}` : 'Автомобіль'}
                        </div>
                      </div>
                      {first.car?.plate_number && <LicensePlate plate={first.car.plate_number} />}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                          Загальний чек:
                        </div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#38bdf8' }}>
                          {visitTotal} грн
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openCombinedReceiptPDF(visit.items)}
                        className="btn btn-primary"
                        style={{
                          background: 'linear-gradient(135deg, #10b981, #059669)',
                          border: 'none',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        📄 Єдиний PDF-чек
                      </button>

                      {allPending && (
                        <button
                          type="button"
                          onClick={() => handleCancelVisit(visit.items)}
                          className="btn btn-danger btn-sm"
                        >
                          Скасувати візит
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ПЕРЕЛІК УСІХ РОБІТ У МЕЖАХ ЦЬОГО ВІЗИТУ */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {visit.items.map((b, idx) => {
                      const srv = getServiceById(b.service_id);
                      const mst = getMasterById(b.master_id);
                      const post = getPostById(b.post_id);
                      const draft = reviewDrafts[b.id] || { rating: 0, text: '' };

                      return (
                        <div
                          key={b.id}
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            borderRadius: '10px',
                            padding: '12px 14px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            flexWrap: 'wrap',
                            gap: '12px',
                          }}
                        >
                          <div style={{ flex: 1, minWidth: '240px' }}>
                            <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.94rem' }}>
                              {idx + 1}. {srv.icon} {srv.name}{' '}
                              <span style={{ color: '#94a3b8', fontWeight: 500 }}>({b.price} грн)</span>
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '3px' }}>
                              🔧 {mst.name} • 📍 {post.name}
                            </div>

                            {b.discount_amount > 0 && (
                              <div style={{ fontSize: '0.78rem', color: '#34d399', marginTop: '4px', fontWeight: 600 }}>
                                🎟️ Знижка {b.promo_code ? `(${b.promo_code})` : ''}: −{b.discount_amount} грн
                              </div>
                            )}

                            {b.extra_items && b.extra_items.length > 0 && (
                              <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                {b.extra_items.map((item) => (
                                  <div
                                    key={item.id}
                                    style={{
                                      fontSize: '0.8rem',
                                      color: '#fbbf24',
                                      background: 'rgba(245, 158, 11, 0.1)',
                                      padding: '4px 8px',
                                      borderRadius: '6px',
                                    }}
                                  >
                                    + {item.title} ({item.price} грн)
                                  </div>
                                ))}
                              </div>
                            )}

                            {b.master_note && (
                              <div
                                style={{
                                  marginTop: '6px',
                                  fontSize: '0.8rem',
                                  color: '#34d399',
                                  background: 'rgba(16, 185, 129, 0.1)',
                                  padding: '5px 8px',
                                  borderRadius: '6px',
                                }}
                              >
                                ✅ Висновок майстра: {b.master_note}
                              </div>
                            )}

                            {/* Оцінка роботи після завершення */}
                            {b.status === 'completed' && (
                              <div style={{ marginTop: '8px' }}>
                                {b.rating ? (
                                  <span style={{ fontSize: '0.8rem', color: '#fbbf24', fontWeight: 700 }}>
                                    Оцінка: {'★'.repeat(b.rating)}{'☆'.repeat(5 - b.rating)} {b.review_text ? `«${b.review_text}»` : ''}
                                  </span>
                                ) : (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '0.78rem', color: '#fbbf24' }}>Оцінити роботу:</span>
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <button
                                        key={star}
                                        type="button"
                                        onClick={() => handleRatingSelect(b.id, star)}
                                        style={{
                                          background: 'transparent',
                                          border: 'none',
                                          cursor: 'pointer',
                                          fontSize: '1.1rem',
                                          color: draft.rating >= star ? '#fbbf24' : '#475569',
                                          padding: 0,
                                        }}
                                      >
                                        ★
                                      </button>
                                    ))}
                                    {draft.rating > 0 && (
                                      <>
                                        <input
                                          type="text"
                                          className="form-control"
                                          style={{ fontSize: '0.78rem', padding: '4px 8px', width: '200px' }}
                                          placeholder="Короткий відгук..."
                                          value={draft.text}
                                          onChange={(e) => handleReviewTextChange(b.id, e.target.value)}
                                        />
                                        <button
                                          type="button"
                                          disabled={submittingReviewId === b.id}
                                          onClick={() => handleSubmitReview(b.id)}
                                          className="btn btn-primary btn-sm"
                                        >
                                          ОК
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ fontWeight: 700, color: '#38bdf8' }}>{b.total_price} грн</span>
                            {b.status === 'completed' ? (
                              <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 700, background: 'rgba(16, 185, 129, 0.16)', color: '#34d399' }}>
                                Виконано
                              </span>
                            ) : b.status === 'in_progress' ? (
                              <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 700, background: 'rgba(59, 130, 246, 0.16)', color: '#60a5fa' }}>
                                У роботі
                              </span>
                            ) : (
                              <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 700, background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24' }}>
                                Очікує
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default ClientDashboard;