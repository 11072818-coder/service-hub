from database import SessionLocal
from sqlalchemy import text

db = SessionLocal()
try:
    # Примусово додаємо запис в таблицю автомобілів з id=1
    db.execute(text("INSERT INTO cars (id) VALUES (1) ON CONFLICT DO NOTHING;"))
    db.commit()
    print("✅ Машину (car_id=1) успішно повернуто в базу!")
except Exception as e:
    db.rollback()
    print("❌ Не вийшло через обов'язкові поля. Створіть машину вручну через Swagger: http://127.0.0.1:8000/docs")
finally:
    db.close()