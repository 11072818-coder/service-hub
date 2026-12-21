from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text
from sqlalchemy.dialects.postgresql import TSTZRANGE
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="client")
    master_profile_id = Column(Integer, nullable=True)

    cars = relationship("Car", back_populates="owner")
    bookings = relationship("Booking", back_populates="client")


class Car(Base):
    __tablename__ = "cars"

    id = Column(Integer, primary_key=True, index=True)
    brand = Column(String, nullable=False)
    model = Column(String, nullable=False)
    plate_number = Column(String, nullable=False)
    year = Column(Integer, nullable=True)
    vin = Column(String, unique=True, nullable=True)
    owner_id = Column(Integer, ForeignKey("users.id"))

    owner = relationship("User", back_populates="cars")
    bookings = relationship("Booking", back_populates="car")


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("users.id"))
    car_id = Column(Integer, ForeignKey("cars.id"))
    master_id = Column(Integer, nullable=False)
    post_id = Column(Integer, nullable=False)
    service_id = Column(Integer, nullable=False)

    start_time = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime(timezone=True), nullable=False)
    time_range = Column(TSTZRANGE, nullable=True)

    price = Column(Integer, default=0)
    discount_amount = Column(Integer, default=0)
    promo_code = Column(String, nullable=True)

    status = Column(String, default="pending")
    client_comment = Column(Text, nullable=True)
    master_note = Column(Text, nullable=True)

    rating = Column(Integer, nullable=True)
    review_text = Column(Text, nullable=True)

    client = relationship("User", back_populates="bookings")
    car = relationship("Car", back_populates="bookings")
    extra_items = relationship("BookingExtraItem", back_populates="booking", cascade="all, delete-orphan")


class BookingExtraItem(Base):
    __tablename__ = "booking_extra_items"

    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="CASCADE"))
    title = Column(String, nullable=False)
    price = Column(Integer, nullable=False)

    booking = relationship("Booking", back_populates="extra_items")