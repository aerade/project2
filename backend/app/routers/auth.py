import os
import hashlib
import secrets
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.staticfiles import StaticFiles
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.models.database import get_session
from app.models.schemas import User

router = APIRouter(prefix="/api/auth", tags=["auth"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads", "avatars")
os.makedirs(UPLOAD_DIR, exist_ok=True)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    h = hashlib.sha256((salt + password).encode()).hexdigest()
    return f"{salt}:{h}"


def verify_password(password: str, stored: str) -> bool:
    salt, h = stored.split(":")
    return hashlib.sha256((salt + password).encode()).hexdigest() == h


def generate_token(user_id: str) -> str:
    return secrets.token_urlsafe(32) + "." + user_id


def get_user_id_from_token(token: str) -> str:
    try:
        return token.split(".")[-1]
    except Exception:
        raise HTTPException(401, "Невалидный токен")


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    avatar_url: str
    description: str


class AuthResponse(BaseModel):
    token: str
    user: UserResponse


@router.post("/register", response_model=AuthResponse)
async def register(req: RegisterRequest, session: AsyncSession = Depends(get_session)):
    if len(req.password) < 6:
        raise HTTPException(400, "Пароль должен быть не менее 6 символов")
    if not req.name.strip():
        raise HTTPException(400, "Введите имя")

    existing = await session.execute(select(User).where(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(400, "Email уже зарегистрирован")

    user = User(
        name=req.name.strip(),
        email=req.email.strip().lower(),
        password_hash=hash_password(req.password),
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)

    return AuthResponse(
        token=generate_token(user.id),
        user=UserResponse(
            id=user.id, name=user.name, email=user.email,
            avatar_url=user.avatar_url or "", description=user.description or "",
        ),
    )


@router.post("/login", response_model=AuthResponse)
async def login(req: LoginRequest, session: AsyncSession = Depends(get_session)):
    result = await session.execute(
        select(User).where(User.email == req.email.strip().lower())
    )
    user = result.scalar_one_or_none()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "Неверный email или пароль")

    return AuthResponse(
        token=generate_token(user.id),
        user=UserResponse(
            id=user.id, name=user.name, email=user.email,
            avatar_url=user.avatar_url or "", description=user.description or "",
        ),
    )


@router.get("/me", response_model=UserResponse)
async def get_me(token: str, session: AsyncSession = Depends(get_session)):
    user_id = get_user_id_from_token(token)
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(401, "Пользователь не найден")
    return UserResponse(
        id=user.id, name=user.name, email=user.email,
        avatar_url=user.avatar_url or "", description=user.description or "",
    )


# ── FormData profile update (supports avatar file upload) ──
@router.put("/profile/update")
async def update_profile_form(
    token: str = Form(""),
    name: str = Form(None),
    email: str = Form(None),
    current_password: str = Form(None),
    new_password: str = Form(None),
    avatar: UploadFile = File(None),
    session: AsyncSession = Depends(get_session),
):
    user_id = get_user_id_from_token(token)
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(401, "Пользователь не найден")

    if name is not None and name.strip():
        user.name = name.strip()
    if email is not None and email.strip():
        user.email = email.strip().lower()
    if new_password:
        if not current_password or not verify_password(current_password, user.password_hash):
            raise HTTPException(400, "Неверный текущий пароль")
        if len(new_password) < 6:
            raise HTTPException(400, "Новый пароль должен быть не менее 6 символов")
        user.password_hash = hash_password(new_password)
    if avatar and avatar.filename:
        ext = os.path.splitext(avatar.filename)[1].lower()
        if ext not in ('.jpg', '.jpeg', '.png'):
            raise HTTPException(400, "Поддерживаются только JPG и PNG")
        # Delete old avatar if exists
        if user.avatar_url:
            old_filename = os.path.basename(user.avatar_url)
            old_filepath = os.path.join(UPLOAD_DIR, old_filename)
            if os.path.exists(old_filepath):
                os.remove(old_filepath)
        filename = f"{user.id}{ext}"
        filepath = os.path.join(UPLOAD_DIR, filename)
        content = await avatar.read()
        with open(filepath, "wb") as f:
            f.write(content)
        user.avatar_url = f"/uploads/avatars/{filename}"

    await session.commit()
    await session.refresh(user)
    return {"user": {"id": user.id, "name": user.name, "email": user.email, "avatar_url": user.avatar_url or ""}}


@router.delete("/profile/avatar")
async def reset_avatar(token: str, session: AsyncSession = Depends(get_session)):
    user_id = get_user_id_from_token(token)
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(401, "Пользователь не найден")
    
    # Delete avatar file if exists
    if user.avatar_url:
        filename = os.path.basename(user.avatar_url)
        filepath = os.path.join(UPLOAD_DIR, filename)
        if os.path.exists(filepath):
            os.remove(filepath)
    
    user.avatar_url = ""
    await session.commit()
    await session.refresh(user)
    return {"user": {"id": user.id, "name": user.name, "email": user.email, "avatar_url": ""}}
