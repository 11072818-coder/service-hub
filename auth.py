import jwt
from datetime import datetime, timedelta
from passlib.context import CryptContext

# Секретний ключ для підпису токенів (у реальних проєктах його ховають)
SECRET_KEY = "super_secret_key_for_kyrsova"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # Токен діятиме 24 години (1 доба)

# Налаштування для хешування (шифрування) паролів
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password, hashed_password):
    """Перевіряє, чи збігається введений пароль із зашифрованим у базі"""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    """Шифрує пароль перед збереженням у базу"""
    return pwd_context.hash(password)

def create_access_token(data: dict):
    """Створює JWT-токен (перепустку) після успішного логіну"""
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

