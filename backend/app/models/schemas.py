from sqlalchemy import Column, String, Integer, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
import uuid

from app.models.database import Base


def generate_id():
    return str(uuid.uuid4())[:8]


class Room(Base):
    __tablename__ = "rooms"

    id = Column(String, primary_key=True, default=generate_id)
    name = Column(String(255), nullable=False)
    language = Column(String(50), default="python")
    is_private = Column(Integer, default=0)
    owner_id = Column(String, default="")
    room_password = Column(String, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    events = relationship("Event", back_populates="room", cascade="all, delete-orphan")


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=generate_id)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    avatar_url = Column(String(500), default="")
    description = Column(Text, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    room_id = Column(String, ForeignKey("rooms.id"), nullable=False)
    user_name = Column(String(100), nullable=False)
    event_type = Column(String(50), nullable=False)  # join, leave, edit, ai_review
    detail = Column(Text, default="")
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    room = relationship("Room", back_populates="events")
