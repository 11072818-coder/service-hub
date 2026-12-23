from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from psycopg2.extras import DateTimeTZRange
from fastapi.security import OAuth2PasswordRequestForm, OAuth2PasswordBearer
from pydantic import BaseModel
import jwt
from jwt.exceptions import InvalidTokenError
from typing import List

import auth
from database import engine, Base, get_db, SessionLocal
import models, schemas

app = FastAPI(title="Service Hub API")

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

PROMO_CODES = {
    "WELCOME500": {
        "type": "fixed",
        "value": 500,
        "label": "Сертифікат на 500 грн",
    },
    "SERVICE10": {
        "type": "percent",
        "value": 10,
        "label": "Знижка 10% на перший візит",
    },
    "WINTER15": {
        "type": "percent",
        "value": 15,
        "label": "Сезонна знижка 15% на всі роботи",
    },
}


class PublicReviewCreate(BaseModel):
    client_name: str
    car_title: str = "Автомобіль"
    rating: int
    review_text: str


def apply_promo(total_price: float, promo_code: str | None):
    if not promo_code:
        return total_price, 0, None

    code = promo_code.strip().upper()
    promo = PROMO_CODES.get(code)
    if not promo:
        return total_price, 0, None

    if promo["type"] == "fixed":
        discount = min(total_price, promo["value"])
    else:
        discount = round(total_price * (promo["value"] / 100), 2)

    final_price = max(0, round(total_price - discount, 2))
    return final_price, discount, promo["label"]


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=401,
        detail="Недійсний токен або термін його дії закінчився",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except InvalidTokenError:
        raise credentials_exception

    user = db.query(models.User).filter(models.User.username == username).first()
    if user is None:
        raise credentials_exception
    return user


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    with engine.connect() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS btree_gist;"))
        conn.commit()
    Base.metadata.create_all(bind=engine)

    with engine.connect() as conn:
        conn.execute(text("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS discount_amount INTEGER DEFAULT 0;"))
        conn.execute(text("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS promo_code VARCHAR;"))
        conn.execute(text("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS rating INTEGER;"))
        conn.execute(text("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS review_text TEXT;"))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS public_reviews (
                id SERIAL PRIMARY KEY,
                client_name VARCHAR NOT NULL,
                car_title VARCHAR DEFAULT 'Автомобіль',
                rating INTEGER NOT NULL,
                review_text TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """))
        conn.commit()

    db = SessionLocal()
    try:
        if not db.query(models.User).filter(models.User.username == "admin").first():
            db.add(models.User(
                username="admin",
                full_name="Власник СТО",
                phone="+380 00 000 00 01",
                hashed_password=auth.get_password_hash("123"),
                role="admin"
            ))

        if not db.query(models.User).filter(models.User.username == "reception").first():
            db.add(models.User(
                username="reception",
                full_name="Максим Савченко (Приймальник)",
                phone="+380 67 111 11 00",
                hashed_password=auth.get_password_hash("123"),
                role="master",
                master_profile_id=None
            ))

        default_masters = [
            ("master1", "Олександр Петренко", "+380 67 111 11 01", 1),
            ("master2", "Дмитро Коваленко", "+380 67 111 11 02", 2),
            ("master3", "Сергій Бондаренко", "+380 67 111 11 03", 3),
            ("master4", "Ігор Мельник", "+380 67 111 11 04", 4),
            ("master5", "Андрій Ткаченко", "+380 67 111 11 05", 5),
        ]

        for uname, fname, phone, m_id in default_masters:
            if not db.query(models.User).filter(models.User.username == uname).first():
                db.add(models.User(
                    username=uname,
                    full_name=fname,
                    phone=phone,
                    hashed_password=auth.get_password_hash("123"),
                    role="master",
                    master_profile_id=m_id
                ))

        db.commit()
    finally:
        db.close()


@app.get("/loyalty/me")
def get_my_loyalty(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    completed_count = (
        db.query(models.Booking)
        .filter(models.Booking.client_id == current_user.id, models.Booking.status == "completed")
        .count()
    )
    loyalty_percent = min(completed_count * 2, 15)
    return {
        "completed_visits": completed_count,
        "loyalty_percent": loyalty_percent,
        "next_tier_visits": completed_count + 1 if loyalty_percent < 15 else None,
        "available_promos": [
            {"code": k, "type": v["type"], "value": v["value"], "label": v["label"]}
            for k, v in PROMO_CODES.items()
        ]
    }


@app.post("/cars/", response_model=schemas.CarResponse)
def add_car(
    car: schemas.CarCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    new_car = models.Car(
        brand=car.brand,
        model=car.model,
        plate_number=car.plate_number,
        year=car.year,
        vin=car.vin if car.vin else None,
        owner_id=current_user.id
    )
    try:
        db.add(new_car)
        db.commit()
        db.refresh(new_car)
        return new_car
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Авто з таким VIN вже існує в базі.")


@app.get("/cars/my", response_model=List[schemas.CarResponse])
def get_my_cars(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    return db.query(models.Car).filter(models.Car.owner_id == current_user.id).all()


@app.delete("/cars/{car_id}")
def delete_car(
    car_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    car = db.query(models.Car).filter(models.Car.id == car_id, models.Car.owner_id == current_user.id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Автомобіль не знайдено.")

    has_bookings = db.query(models.Booking).filter(models.Booking.car_id == car_id).first()
    if has_bookings:
        raise HTTPException(
            status_code=400,
            detail="Неможливо видалити авто, оскільки за ним уже є замовлення-наряди в історії."
        )

    db.delete(car)
    db.commit()
    return {"message": "Автомобіль видалено з гаража"}


@app.post("/bookings/", response_model=schemas.BookingResponse)
def create_booking(
    booking: schemas.BookingCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    car = db.query(models.Car).filter(models.Car.id == booking.car_id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Обраний автомобіль не знайдено.")
    if current_user.role == "client" and car.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Ви не можете записати чужий автомобіль.")

    trange = DateTimeTZRange(booking.start_time, booking.end_time, '[)')

    db_booking = models.Booking(
        client_id=current_user.id,
        car_id=booking.car_id,
        master_id=booking.master_id,
        post_id=booking.post_id,
        service_id=booking.service_id,
        start_time=booking.start_time,
        end_time=booking.end_time,
        time_range=trange,
        price=booking.price or 0,
        discount_amount=booking.discount_amount or 0,
        promo_code=booking.promo_code,
        client_comment=booking.client_comment,
        status="pending"
    )

    try:
        db.add(db_booking)
        db.commit()
        db.refresh(db_booking)
        return db_booking
    except IntegrityError as e:
        db.rollback()
        error_msg = str(e.orig)
        if 'no_overlapping_master_bookings' in error_msg:
            raise HTTPException(status_code=400, detail="Цей майстер вже зайнятий на обраний час.")
        elif 'no_overlapping_post_bookings' in error_msg:
            raise HTTPException(status_code=400, detail="Цей робочий пост вже зайнятий на обраний час.")
        raise HTTPException(status_code=400, detail="Помилка цілісності даних.")


@app.get("/bookings/busy-slots")
def get_busy_slots(db: Session = Depends(get_db)):
    bookings = db.query(models.Booking).all()
    result = []
    for b in bookings:
        start_str = b.time_range.lower.isoformat() if getattr(b, 'time_range', None) and b.time_range.lower else (b.start_time.isoformat() if b.start_time else None)
        end_str = b.time_range.upper.isoformat() if getattr(b, 'time_range', None) and b.time_range.upper else (b.end_time.isoformat() if b.end_time else None)
        result.append({
            "id": b.id,
            "master_id": b.master_id,
            "post_id": b.post_id,
            "start_time": start_str,
            "end_time": end_str
        })
    return result


@app.get("/bookings/")
def get_all_bookings(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    query = db.query(models.Booking).order_by(models.Booking.id.desc())

    if current_user.role == "client":
        query = query.filter(models.Booking.client_id == current_user.id)
    elif current_user.role == "master" and current_user.master_profile_id:
        query = query.filter(models.Booking.master_id == current_user.master_profile_id)

    bookings = query.all()

    result = []
    for b in bookings:
        start_time_str = b.time_range.lower.isoformat() if getattr(b, 'time_range', None) and b.time_range.lower else (b.start_time.isoformat() if b.start_time else None)
        end_time_str = b.time_range.upper.isoformat() if getattr(b, 'time_range', None) and b.time_range.upper else (b.end_time.isoformat() if b.end_time else None)

        extra_list = [
            {"id": item.id, "booking_id": item.booking_id, "title": item.title, "price": item.price}
            for item in b.extra_items
        ]
        extra_sum = sum(item.price for item in b.extra_items)
        base_price = b.price or 0
        discount = b.discount_amount or 0
        total_price = max(0, base_price + extra_sum - discount)

        result.append({
            "id": b.id,
            "status": b.status,
            "service_id": b.service_id,
            "master_id": b.master_id,
            "post_id": b.post_id,
            "start_time": start_time_str,
            "end_time": end_time_str,
            "price": base_price,
            "discount_amount": discount,
            "promo_code": b.promo_code,
            "total_price": total_price,
            "extra_items": extra_list,
            "client_comment": b.client_comment,
            "master_note": b.master_note,
            "rating": b.rating,
            "review_text": b.review_text,
            "client": {
                "id": b.client.id,
                "full_name": b.client.full_name or b.client.username,
                "phone": b.client.phone or "Не вказано"
            } if b.client else None,
            "car": {
                "id": b.car.id,
                "brand": b.car.brand,
                "model": b.car.model,
                "plate_number": b.car.plate_number,
                "year": b.car.year,
                "vin": b.car.vin
            } if b.car else None
        })

    return result


@app.post("/bookings/{booking_id}/review")
def submit_booking_review(
    booking_id: int,
    review: schemas.BookingReviewCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    booking = db.query(models.Booking).filter(models.Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Замовлення не знайдено.")
    if booking.client_id != current_user.id:
        raise HTTPException(status_code=403, detail="Ви можете оцінювати лише власні замовлення.")
    if booking.status != "completed":
        raise HTTPException(status_code=400, detail="Оцінку можна залишити лише після завершення робіт.")

    booking.rating = review.rating
    booking.review_text = review.review_text.strip() if review.review_text else None
    db.commit()
    return {"message": "Дякуємо за оцінку!"}


@app.get("/reviews/public")
def get_public_reviews(db: Session = Depends(get_db)):
    rows = db.execute(
        text("SELECT id, client_name, car_title, rating, review_text FROM public_reviews ORDER BY id DESC LIMIT 12")
    ).fetchall()

    out = [
        {
            "id": f"pub_{r.id}",
            "rating": r.rating,
            "review_text": r.review_text,
            "client_name": r.client_name,
            "car_title": r.car_title,
            "master_id": None,
        }
        for r in rows
    ]

    rated = (
        db.query(models.Booking)
        .filter(models.Booking.rating.isnot(None))
        .order_by(models.Booking.id.desc())
        .limit(6)
        .all()
    )
    for b in rated:
        out.append({
            "id": f"bk_{b.id}",
            "rating": b.rating,
            "review_text": b.review_text,
            "client_name": b.client.full_name if b.client and b.client.full_name else "Клієнт СТО",
            "car_title": f"{b.car.brand} {b.car.model}" if b.car else "Автомобіль",
            "master_id": b.master_id,
        })
    return out


@app.post("/reviews/public")
def create_public_review(review: PublicReviewCreate, db: Session = Depends(get_db)):
    rating = max(1, min(5, review.rating))
    name = review.client_name.strip() or "Клієнт СТО"
    car = review.car_title.strip() or "Автомобіль"
    comment = review.review_text.strip()
    if not comment:
        raise HTTPException(status_code=400, detail="Введіть текст відгуку.")

    db.execute(
        text("""
            INSERT INTO public_reviews (client_name, car_title, rating, review_text)
            VALUES (:name, :car, :rating, :comment)
        """),
        {"name": name, "car": car, "rating": rating, "comment": comment}
    )
    db.commit()
    return {"message": "Відгук збережено"}


@app.post("/bookings/{booking_id}/items", response_model=schemas.ExtraItemResponse)
def add_extra_item(
    booking_id: int,
    item: schemas.ExtraItemCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role not in ["admin", "master"]:
        raise HTTPException(status_code=403, detail="Тільки майстер або власник може додавати роботи в чек")
    booking = db.query(models.Booking).filter(models.Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Замовлення не знайдено")

    new_item = models.BookingExtraItem(
        booking_id=booking_id,
        title=item.title,
        price=item.price
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item


@app.delete("/bookings/items/{item_id}")
def delete_extra_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role not in ["admin", "master"]:
        raise HTTPException(status_code=403, detail="Недостатньо прав")
    item = db.query(models.BookingExtraItem).filter(models.BookingExtraItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Позицію не знайдено")
    db.delete(item)
    db.commit()
    return {"message": "Позицію видалено"}


@app.patch("/bookings/{booking_id}/status")
def update_booking_status(
    booking_id: int,
    status_data: schemas.BookingStatusUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if current_user.role not in ["admin", "master"]:
        raise HTTPException(status_code=403, detail="Недостатньо прав для зміни статусу")

    booking = db.query(models.Booking).filter(models.Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Запис не знайдено")

    booking.status = status_data.status
    if status_data.master_note is not None:
        booking.master_note = status_data.master_note
    db.commit()
    return {"message": "Запис успішно оновлено"}


@app.delete("/bookings/{booking_id}")
def delete_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    booking = db.query(models.Booking).filter(models.Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Запис не знайдено")

    if current_user.role == "client" and booking.client_id != current_user.id:
        raise HTTPException(status_code=403, detail="Ви не можете скасувати чужий запис")

    db.delete(booking)
    db.commit()
    return {"message": "Запис успішно видалено"}


@app.post("/register", response_model=schemas.UserResponse)
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Користувач з таким логіном вже існує")

    hashed_pw = auth.get_password_hash(user.password)
    new_user = models.User(
        username=user.username,
        full_name=user.full_name,
        phone=user.phone,
        hashed_password=hashed_pw,
        role=user.role,
        master_profile_id=user.master_profile_id
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@app.post("/login", response_model=schemas.Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()

    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Неправильний логін або пароль")

    access_token = auth.create_access_token(data={"sub": user.username, "role": user.role})
    return {"access_token": access_token, "token_type": "bearer", "role": user.role}


@app.get("/users/me", response_model=schemas.UserResponse)
def read_users_me(current_user: models.User = Depends(get_current_user)):
    return current_user
