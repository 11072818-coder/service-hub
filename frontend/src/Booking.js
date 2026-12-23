import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  RECEPTION_MASTER,
  SERVICE_CATEGORIES,
  SERVICES,
  getMasterById,
  getPostById,
} from './constants';

const API_URL = `http://${window.location.hostname}:8000`;

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'
];

function Booking() {
  const token = localStorage.getItem('token');
  const [cars, setCars] = useState([]);
  const [selectedCar, setSelectedCar] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedTime, setSelectedTime] = useState('');
  const [clientComment, setClientComment] = useState('');
  const [busySlots, setBusySlots] = useState([]);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);

  const [loyaltyInfo, setLoyaltyInfo] = useState({
    completed_visits: 0,
    loyalty_percent: 0,
    available_promos: [],
  });
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoFeedback, setPromoFeedback] = useState('');

  const [publicReviews, setPublicReviews] = useState([]);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewName, setReviewName] = useState('');
  const [reviewCar, setReviewCar] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewSending, setReviewSending] = useState(false);

  const selectedServicesList = SERVICES.filter((s) => selectedServiceIds.includes(s.id));
  const totalBasePrice = selectedServicesList.reduce((acc, s) => acc + s.price, 0);

  const loyaltyDiscount = Math.round((totalBasePrice * (loyaltyInfo.loyalty_percent || 0)) / 100);
  let promoDiscount = 0;
  if (appliedPromo) {
    if (appliedPromo.type === 'percent') {
      promoDiscount = Math.round((totalBasePrice * appliedPromo.value) / 100);
    } else if (appliedPromo.type === 'fixed') {
      promoDiscount = Math.min(totalBasePrice, appliedPromo.value);
    }
  }

  const usePromo = appliedPromo && promoDiscount >= loyaltyDiscount;
  const effectiveDiscount = totalBasePrice > 0 ? (usePromo ? promoDiscount : loyaltyDiscount) : 0;
  const effectiveDiscountLabel = usePromo
    ? `Промокод ${appliedPromo.code}`
    : loyaltyDiscount > 0
      ? `Картка лояльності (-${loyaltyInfo.loyalty_percent}%)`
      : null;

  const finalPrice = Math.max(0, totalBasePrice - effectiveDiscount);

  const filteredServices = activeCategory === 'all'
    ? SERVICES
    : SERVICES.filter((s) => s.category === activeCategory);

  const fetchMyCars = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/cars/my`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCars(data);
        if (data.length > 0) setSelectedCar(data[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  }, [token]);

  const fetchLoyalty = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/loyalty/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setLoyaltyInfo(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  }, [token]);

  const fetchBusySlots = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/bookings/busy-slots`);
      if (res.ok) {
        setBusySlots(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchReviews = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/reviews/public`);
      if (res.ok) {
        setPublicReviews(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchBusySlots();
    fetchReviews();
    if (token) {
      fetchMyCars();
      fetchLoyalty();
    }
  }, [token, fetchBusySlots, fetchReviews, fetchMyCars, fetchLoyalty]);

  const handleApplyPromo = (codeOverride) => {
    const code = (codeOverride ?? promoInput).trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      setPromoFeedback('');
      return;
    }
    const found = (loyaltyInfo.available_promos || []).find((p) => p.code === code);
    if (found) {
      setPromoInput(code);
      setAppliedPromo(found);
      setPromoFeedback(`✅ Промокод ${found.code} активовано (${found.label})`);
    } else {
      setAppliedPromo(null);
      setPromoFeedback('❌ Промокод не знайдено. Спробуйте WELCOME500, SERVICE10 або WINTER15.');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewText.trim()) return;
    setReviewSending(true);
    try {
      const res = await fetch(`${API_URL}/reviews/public`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: reviewName.trim() || 'Клієнт СТО',
          car_title: reviewCar.trim() || 'Автомобіль',
          rating: reviewRating,
          review_text: reviewText.trim(),
        }),
      });
      if (res.ok) {
        setReviewName('');
        setReviewCar('');
        setReviewRating(5);
        setReviewText('');
        setShowReviewForm(false);
        fetchReviews();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setReviewSending(false);
    }
  };

  const toggleService = (serviceId) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const getReceptionSlotStatus = (timeStr) => {
    if (selectedServicesList.length === 0) {
      return { disabled: false, reason: '' };
    }
    const receptionStart = new Date(`${selectedDate}T${timeStr}:00`);
    const receptionEnd = new Date(receptionStart.getTime() + 30 * 60 * 1000);

    const conflict = busySlots.some((b) => {
      if (!b.start_time || !b.end_time) return false;
      const bStart = new Date(b.start_time);
      const bEnd = new Date(b.end_time);
      const overlap = receptionStart < bEnd && receptionEnd > bStart;
      if (!overlap) return false;
      return Number(b.master_id) === Number(selectedServicesList[0]?.defaultMasterId);
    });

    if (conflict) {
      return { disabled: true, reason: 'Вікно приймання на цей час вже зайняте' };
    }
    return { disabled: false, reason: '' };
  };

  const findNextAvailableWindow = (startFrom, masterId, postId, durationMin, tempOccupied) => {
    let candidateStart = new Date(startFrom.getTime());

    for (let attempt = 0; attempt < 40; attempt++) {
      const candidateEnd = new Date(candidateStart.getTime() + durationMin * 60 * 1000);

      const allOccupied = [...busySlots, ...tempOccupied];
      const hasConflict = allOccupied.some((b) => {
        if (!b.start_time || !b.end_time) return false;
        const bStart = new Date(b.start_time);
        const bEnd = new Date(b.end_time);
        const overlap = candidateStart < bEnd && candidateEnd > bStart;
        if (!overlap) return false;
        return Number(b.master_id) === Number(masterId) || Number(b.post_id) === Number(postId);
      });

      if (!hasConflict) {
        return { start: candidateStart, end: candidateEnd };
      }

      candidateStart = new Date(candidateStart.getTime() + 30 * 60 * 1000);
    }

    return {
      start: startFrom,
      end: new Date(startFrom.getTime() + durationMin * 60 * 1000)
    };
  };

  const getReceptionEndFormatted = (startStr) => {
    if (!startStr) return '';
    const start = new Date(`${selectedDate}T${startStr}:00`);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    return end.toTimeString().slice(0, 5);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!token) {
      setMessage({ type: 'error', text: 'Будь ласка, увійдіть в акаунт для запису на СТО.' });
      return;
    }
    if (selectedServicesList.length === 0) {
      setMessage({ type: 'error', text: 'Оберіть хоча б одну послугу зі списку вище.' });
      return;
    }
    if (!selectedCar) {
      setMessage({ type: 'error', text: 'Спочатку додайте автомобіль у розділі «Мій гараж та акти».' });
      return;
    }
    if (!selectedTime) {
      setMessage({ type: 'error', text: 'Оберіть час прибуття на СТО для приймання авто.' });
      return;
    }

    setLoading(true);
    const dropOffTime = new Date(`${selectedDate}T${selectedTime}:00`);
    const tempOccupied = [];
    let currentCarPointer = new Date(dropOffTime.getTime() + 30 * 60 * 1000);

    try {
      for (let i = 0; i < selectedServicesList.length; i++) {
        const srv = selectedServicesList[i];
        const durationMin = 30;
        const itemDiscount = i === 0 ? effectiveDiscount : 0;
        const itemPromoLabel = i === 0 ? effectiveDiscountLabel : null;

        const windowSlot = findNextAvailableWindow(
          currentCarPointer,
          srv.defaultMasterId,
          srv.defaultPostId,
          durationMin,
          tempOccupied
        );

        const res = await fetch(`${API_URL}/bookings/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            car_id: Number(selectedCar),
            service_id: Number(srv.id),
            master_id: Number(srv.defaultMasterId),
            post_id: Number(srv.defaultPostId),
            start_time: windowSlot.start.toISOString(),
            end_time: windowSlot.end.toISOString(),
            price: srv.price,
            discount_amount: itemDiscount,
            promo_code: itemPromoLabel,
            client_comment: clientComment.trim() || null
          })
        });

        if (!res.ok) {
          const errData = await res.json();
          setMessage({
            type: 'error',
            text: `Помилка при оформленні «${srv.name}»: ${errData.detail || 'час зайнятий'}`
          });
          setLoading(false);
          fetchBusySlots();
          return;
        }

        tempOccupied.push({
          master_id: srv.defaultMasterId,
          post_id: srv.defaultPostId,
          start_time: windowSlot.start.toISOString(),
          end_time: windowSlot.end.toISOString()
        });

        currentCarPointer = new Date(windowSlot.end.getTime());
      }

      const assignedMasters = [
        ...new Set(selectedServicesList.map((s) => getMasterById(s.defaultMasterId).name))
      ].join(', ');

      setMessage({
        type: 'success',
        text: `✅ Запис оформлено! О ${selectedTime} вас зустріне ${RECEPTION_MASTER.name} (${RECEPTION_MASTER.spec}), після чого наряди передані в роботу: ${assignedMasters}.`
      });
      setSelectedServiceIds([]);
      setSelectedTime('');
      setClientComment('');
      fetchBusySlots();
    } catch (err) {
      setMessage({ type: 'error', text: 'Не вдалося з’єднатися з сервером.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <section className="hero-banner">
        <div className="hero-badge">⚡ Професійний автосервіс нового покоління</div>
        <h1 className="hero-title">
          Здайте авто за 15 хвилин — <span>решту зроблять наші майстри</span>
        </h1>
        <p className="hero-desc">
          На в'їзді вас зустрічає головний майстер-приймальник {RECEPTION_MASTER.name}. Ви передаєте ключі та скарги один раз — система автоматично розподіляє завдання між профільними майстрами без вашого очікування в черзі.
        </p>
        <div className="hero-actions">
          <a href="#prices-section" className="btn btn-primary">
            📅 Обрати послуги та записатися
          </a>
          <a href="#booking-section" className="btn btn-secondary">
            🎟️ Програма лояльності та промокоди
          </a>
        </div>

        <div className="hero-stats">
          <div>
            <div className="hero-stat-num">15–30 хв</div>
            <div className="hero-stat-label">Приймання авто головним майстром</div>
          </div>
          <div>
            <div className="hero-stat-num">до 15%</div>
            <div className="hero-stat-label">Накопичувальна знижка клієнта</div>
          </div>
          <div>
            <div className="hero-stat-num">6 фахівців</div>
            <div className="hero-stat-label">Приймальник + 5 профільних майстрів</div>
          </div>
          <div>
            <div className="hero-stat-num">12 міс.</div>
            <div className="hero-stat-label">Офіційна гарантія та PDF-акт</div>
          </div>
        </div>
      </section>

      <div id="prices-section" className="glass-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div>
            <h3 style={{ marginBottom: '4px', fontSize: '1.25rem' }}>📋 Послуги та прайс-лист СТО</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem' }}>
              Оберіть одну або декілька робіт із різних категорій — майстри виконають їх послідовно після приймання авто
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {SERVICE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`btn btn-sm ${activeCategory === cat.id ? 'btn-primary' : 'btn-secondary'}`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="cars-grid">
          {filteredServices.map((srv) => {
            const isSelected = selectedServiceIds.includes(srv.id);
            const assignedMaster = getMasterById(srv.defaultMasterId);
            return (
              <div
                key={srv.id}
                onClick={() => toggleService(srv.id)}
                className="car-item"
                style={{
                  cursor: 'pointer',
                  borderColor: isSelected ? '#3b82f6' : undefined,
                  background: isSelected ? 'rgba(59,130,246,0.16)' : undefined,
                  boxShadow: isSelected ? '0 0 0 1px #3b82f6' : undefined
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '1.4rem' }}>{srv.icon}</span>
                  <span style={{ fontWeight: 800, color: '#38bdf8', fontSize: '1.05rem' }}>{srv.price} грн</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{srv.name}</div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  👨‍🔧 Профільний майстер: <span style={{ color: '#cbd5e1' }}>{assignedMaster.name}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: '6px' }}>
                  <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Регламент: ~{srv.duration}</span>
                  {isSelected ? (
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#34d399' }}>✓ Додано у візит</span>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>+ Обрати</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div id="booking-section" className="glass-card">
        <h3 style={{ marginBottom: '16px', fontSize: '1.25rem' }}>📅 Час приймання авто, промокод та маршрутний лист</h3>

        <div style={{
          background: 'rgba(15, 23, 42, 0.85)',
          border: '1px solid rgba(59, 130, 246, 0.35)',
          borderRadius: '14px',
          padding: '16px',
          marginBottom: '20px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '0.82rem', color: '#60a5fa', textTransform: 'uppercase', fontWeight: 700 }}>
              Маршрутний лист візиту ({selectedServicesList.length} послуг):
            </span>
            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#38bdf8' }}>
              Сума: {totalBasePrice} грн
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                background: 'rgba(16, 185, 129, 0.1)',
                padding: '10px 12px',
                borderRadius: '10px',
                borderLeft: '3px solid #10b981'
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#34d399' }}>
                  0. 🔑 Приймання авто, фіксація скарг та передача ключів
                </div>
                <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '2px' }}>
                  👨‍💼 Приймає: <strong>{RECEPTION_MASTER.name}</strong> ({RECEPTION_MASTER.spec}) • 📍 {RECEPTION_MASTER.postName}
                </div>
              </div>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#34d399' }}>
                {selectedTime ? `${selectedTime}–${getReceptionEndFormatted(selectedTime)} (30 хв)` : 'Безкоштовно (30 хв)'}
              </span>
            </div>

            {selectedServicesList.length === 0 ? (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px dashed rgba(148, 163, 184, 0.3)',
                  color: '#94a3b8',
                  fontSize: '0.86rem',
                  textAlign: 'center',
                }}
              >
                Поки не обрано жодної послуги. Натисніть на потрібні роботи у прайс-листі вище.
              </div>
            ) : (
              selectedServicesList.map((srv, idx) => {
                const mst = getMasterById(srv.defaultMasterId);
                const post = getPostById(srv.defaultPostId);

                return (
                  <div
                    key={srv.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                      background: 'rgba(255,255,255,0.04)',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      borderLeft: '3px solid #3b82f6'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#fff' }}>
                        {idx + 1}. {srv.icon} {srv.name}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '2px' }}>
                        🔧 Виконавець: <strong style={{ color: '#e2e8f0' }}>{mst.name}</strong> ({mst.spec}) • 📍 {post.name}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ fontWeight: 700, color: '#38bdf8' }}>{srv.price} грн</span>
                      <button
                        type="button"
                        onClick={() => toggleService(srv.id)}
                        className="btn btn-danger"
                        style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                        title="Прибрати послугу"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div style={{
          background: 'rgba(16, 185, 129, 0.08)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          borderRadius: '14px',
          padding: '16px',
          marginBottom: '20px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#34d399' }}>
                🎟️ Програма лояльності та промокоди
              </div>
              <div style={{ fontSize: '0.82rem', color: '#cbd5e1', marginTop: '2px' }}>
                Виконаних візитів: <strong>{loyaltyInfo.completed_visits}</strong> • Ваша персональна накопичувальна знижка: <strong style={{ color: '#34d399' }}>{loyaltyInfo.loyalty_percent}%</strong> (+2% за кожне виконане ТО, до 15%)
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['WELCOME500', 'SERVICE10', 'WINTER15'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleApplyPromo(code)}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.75rem', fontFamily: 'monospace' }}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="form-control"
              style={{ maxWidth: '280px', textTransform: 'uppercase' }}
              placeholder="Введіть промокод (напр. WELCOME500)"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
            />
            <button type="button" onClick={() => handleApplyPromo()} className="btn btn-secondary">
              Застосувати код
            </button>
          </div>
          {promoFeedback && (
            <div style={{ marginTop: '8px', fontSize: '0.84rem', color: promoFeedback.startsWith('✅') ? '#34d399' : '#f87171' }}>
              {promoFeedback}
            </div>
          )}
        </div>

        {!token && (
          <div className="alert-error">
            Щоб оформити запис, необхідно <Link to="/login" style={{ color: '#60a5fa', fontWeight: 700 }}>увійти в систему</Link> або <Link to="/register" style={{ color: '#60a5fa', fontWeight: 700 }}>зареєструватися</Link>.
          </div>
        )}

        {message.text && (
          <div className={message.type === 'error' ? 'alert-error' : 'alert-success'}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Ваш автомобіль</label>
              {cars.length > 0 ? (
                <select
                  className="form-control"
                  value={selectedCar}
                  onChange={(e) => setSelectedCar(e.target.value)}
                >
                  {cars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.brand} {c.model} ({c.plate_number})
                    </option>
                  ))}
                </select>
              ) : (
                <div style={{ padding: '10px', background: 'rgba(255,255,255,0.04)', borderRadius: '10px', fontSize: '0.88rem' }}>
                  Немає авто. <Link to="/dashboard" style={{ color: '#60a5fa' }}>Додати в гараж →</Link>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Дата прибуття на СТО</label>
              <input
                type="date"
                className="form-control"
                value={selectedDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedTime('');
                }}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '8px' }}>
            <label className="form-label">
              Оберіть час приймання автомобіля ({RECEPTION_MASTER.name}, 30 хв — далі майстри працюють без вашого очікування)
            </label>
            <div className="slots-grid">
              {TIME_SLOTS.map((slot) => {
                const status = getReceptionSlotStatus(slot);
                return (
                  <button
                    type="button"
                    key={slot}
                    disabled={status.disabled}
                    title={status.reason || `Приїхати на приймання о ${slot}`}
                    onClick={() => setSelectedTime(slot)}
                    className={`slot-btn ${selectedTime === slot ? 'selected' : ''}`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
            {selectedTime && (
              <div style={{ marginTop: '8px', fontSize: '0.86rem', color: '#34d399', fontWeight: 600 }}>
                🔑 Вікно приймання авто ({RECEPTION_MASTER.name}): з {selectedTime} до {getReceptionEndFormatted(selectedTime)}
              </div>
            )}
          </div>

          <div className="form-group" style={{ marginTop: '14px' }}>
            <label className="form-label">Опишіть проблему або симптоми</label>
            <input
              type="text"
              className="form-control"
              placeholder="Наприклад: горить Check Engine, стукіт справа спереду на ямах..."
              value={clientComment}
              onChange={(e) => setClientComment(e.target.value)}
            />
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
            marginTop: '20px',
            paddingTop: '16px',
            borderTop: '1px solid rgba(255,255,255,0.08)'
          }}>
            <div>
              {effectiveDiscount > 0 && (
                <div style={{ fontSize: '0.86rem', color: '#34d399', marginBottom: '2px' }}>
                  🎉 Застосовано: <strong>{effectiveDiscountLabel}</strong> (−{effectiveDiscount} грн)
                </div>
              )}
              <span style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Разом до сплати: </span>
              {effectiveDiscount > 0 && (
                <span style={{ textDecoration: 'line-through', color: '#64748b', marginRight: '8px', fontSize: '1rem' }}>
                  {totalBasePrice} грн
                </span>
              )}
              <span style={{ fontSize: '1.35rem', fontWeight: 800, color: '#38bdf8' }}>
                {finalPrice} грн
              </span>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading || !token || selectedServicesList.length === 0}>
              {loading ? 'Оформлення запису...' : 'Записатися на приймання авто'}
            </button>
          </div>
        </form>
      </div>

      <div className="glass-card" style={{ marginTop: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '1.2rem' }}>⭐ Відгуки клієнтів</h3>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowReviewForm((prev) => !prev)}
          >
            {showReviewForm ? '✕ Закрити форму' : '✍️ Залишити відгук'}
          </button>
        </div>

        {showReviewForm && (
          <form
            onSubmit={handleReviewSubmit}
            style={{
              background: 'rgba(15, 23, 42, 0.75)',
              border: '1px solid rgba(59, 130, 246, 0.35)',
              borderRadius: '12px',
              padding: '16px',
              marginBottom: '20px',
            }}
          >
            <div style={{ marginBottom: '12px' }}>
              <label className="form-label">Ваша оцінка:</label>
              <div style={{ display: 'flex', gap: '6px', fontSize: '1.8rem', cursor: 'pointer' }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    onClick={() => setReviewRating(star)}
                    style={{ color: star <= reviewRating ? '#fbbf24' : '#475569', userSelect: 'none' }}
                  >
                    ★
                  </span>
                ))}
              </div>
            </div>

                        <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Ваше ім'я</label>
                <input
                  type="text"
                  className="form-control"
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Автомобіль</label>
                <input
                  type="text"
                  className="form-control"
                  value={reviewCar}
                  onChange={(e) => setReviewCar(e.target.value)}
                />
              </div>
            </div>


            <div className="form-group" style={{ marginTop: '8px' }}>
              <label className="form-label">Ваш коментар</label>
              <textarea
                className="form-control"
                rows="3"
                placeholder="Поділіться враженнями про обслуговування..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={reviewSending} style={{ marginTop: '10px' }}>
              {reviewSending ? 'Збереження...' : 'Опублікувати відгук'}
            </button>
          </form>
        )}

        <section className="features-grid" style={{ marginTop: 0 }}>
          {publicReviews.length > 0 ? (
            publicReviews.map((rev) => {
              const mst = rev.master_id ? getMasterById(rev.master_id) : null;
              return (
                <div key={rev.id} className="feature-card">
                  <div style={{ color: '#fbbf24', marginBottom: '6px', letterSpacing: '2px' }}>
                    {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                  </div>
                  <div className="feature-text" style={{ marginBottom: '10px', color: '#e2e8f0' }}>
                    «{rev.review_text || 'Чудова робота, автомобіль обслуговано швидко та якісно!'}»
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
                    — {rev.client_name}, {rev.car_title}{mst ? ` (Майстер: ${mst.name})` : ''}
                  </div>
                </div>
              );
            })
          ) : (
            <>
              <div className="feature-card">
                <div style={{ color: '#fbbf24', marginBottom: '6px' }}>★★★★★</div>
                <div className="feature-text" style={{ marginBottom: '10px', color: '#e2e8f0' }}>
                  «Приїхав на 13:00, головний майстер Максим за 15 хвилин прийняв авто та записав усі скарги. Авто само пройшло по постах, а ввечері забрав з готовим PDF-актом!»
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>— Андрій М., Volkswagen Passat B8</div>
              </div>
              <div className="feature-card">
                <div style={{ color: '#fbbf24', marginBottom: '6px' }}>★★★★★</div>
                <div className="feature-text" style={{ marginBottom: '10px', color: '#e2e8f0' }}>
                  «Під час огляду знайшли зношену стійку стабілізатора, майстер одразу додав у наряд і погодив ціну. Отримала PDF-акт з гарантією.»
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>— Олена К., Mazda CX-5</div>
              </div>
              <div className="feature-card">
                <div style={{ color: '#fbbf24', marginBottom: '6px' }}>★★★★★</div>
                <div className="feature-text" style={{ marginBottom: '10px', color: '#e2e8f0' }}>
                  «У кабінеті видно всю історію ТО та рекомендації майстра на наступний візит. Сервіс на рівні офіційного дилера.»
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>— Дмитро С., BMW X5</div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default Booking;
