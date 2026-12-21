Запуск проєкту (Windows / PowerShell)
1. Клонування репозиторію
git clone [https://github.com/11072818-coder/service-hub.git](https://github.com/11072818-coder/service-hub.git)
cd service-hub
2. Запуск бази даних (PostgreSQL 15)

Переконайтеся, що Docker Desktop запущено, після чого виконайте:

docker compose up -d

База даних налаштована на роботу в контейнері (порт 5433).

3. Запуск серверної частини (Backend / FastAPI)
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload

Після запуску API буде доступне за адресою http://127.0.0.1:8000, а інтерактивна документація Swagger — за адресою:

http://127.0.0.1:8000/docs
4. Запуск клієнтської частини (Frontend / React)

Відкрийте новий термінал і виконайте:

cd frontend
npm install
npm start

Інтерфейс відкриється у браузері за адресою http://localhost:3000.

Зупинка бази даних
docker compose down

Додаткові скрипти

У корені репозиторію також присутні допоміжні скрипти для первинного наповнення та обслуговування БД (seed.py, add_car.py, add_more.py, rebuild_db.py, reset_db.py). Використовуйте rebuild_db.py або reset_db.py обережно — вони скидають стан таблиць.