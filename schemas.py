from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class UserCreate(BaseModel):
    username: str
    full_name: Optional[str] = None
    phone: Optional[str] = None
    password: str
    role: str = "client"
    master_profile_id: Optional[int] = None

class UserResponse(BaseModel):
    id: int
    username: str
    full_name: Optional[str] = None
    phone: Optional[str] = None
    role: str
    master_profile_id: Optional[int] = None

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str

class CarCreate(BaseModel):
    brand: str
    model: str
    plate_number: str
    year: Optional[int] = None
    vin: Optional[str] = None

class CarResponse(BaseModel):
    id: int
    brand: str
    model: str
    plate_number: str
    year: Optional[int] = None
    vin: Optional[str] = None
    owner_id: int

    class Config:
        from_attributes = True

class ExtraItemCreate(BaseModel):
    title: str
    price: int

class ExtraItemResponse(BaseModel):
    id: int
    booking_id: int
    title: str
    price: int

    class Config:
        from_attributes = True

class BookingCreate(BaseModel):
    car_id: int
    service_id: int
    master_id: int
    post_id: int
    start_time: datetime
    end_time: datetime
    price: Optional[int] = 0
    discount_amount: Optional[int] = 0
    promo_code: Optional[str] = None
    client_comment: Optional[str] = None

class BookingResponse(BaseModel):
    id: int
    client_id: int
    car_id: int
    master_id: int
    post_id: int
    service_id: int
    start_time: datetime
    end_time: datetime
    price: int
    discount_amount: int
    promo_code: Optional[str] = None
    status: str
    client_comment: Optional[str] = None
    master_note: Optional[str] = None
    rating: Optional[int] = None
    review_text: Optional[str] = None

    class Config:
        from_attributes = True

class BookingStatusUpdate(BaseModel):
    status: str
    master_note: Optional[str] = None

class BookingReviewCreate(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    review_text: Optional[str] = None