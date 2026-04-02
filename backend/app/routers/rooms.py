from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.models.database import get_session
from app.models.schemas import Room, Event
from app.services.room_manager import room_manager

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


class CreateRoomRequest(BaseModel):
    name: str
    language: str = "python"
    is_private: bool = False
    owner_id: str = ""
    room_password: str = ""


class RoomResponse(BaseModel):
    id: str
    name: str
    language: str
    is_private: bool = False
    has_password: bool = False
    owner_id: str = ""
    participants: list = []
    events: list = []


@router.post("/", response_model=RoomResponse)
async def create_room(req: CreateRoomRequest, session: AsyncSession = Depends(get_session)):
    room = Room(
        name=req.name,
        language=req.language,
        is_private=1 if req.is_private else 0,
        owner_id=req.owner_id,
        room_password=req.room_password if req.is_private else "",
    )
    session.add(room)
    await session.commit()
    await session.refresh(room)

    room_manager.get_or_create_room(room.id, room.name, room.language)

    return RoomResponse(
        id=room.id, name=room.name, language=room.language,
        is_private=bool(room.is_private),
        has_password=bool(room.room_password),
        owner_id=room.owner_id or "",
    )


@router.get("/", response_model=list[RoomResponse])
async def list_rooms(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Room).order_by(Room.created_at.desc()))
    rooms = result.scalars().all()
    responses = []
    for r in rooms:
        state = room_manager.rooms.get(r.id)
        responses.append(RoomResponse(
            id=r.id,
            name=r.name,
            language=r.language,
            is_private=bool(r.is_private),
            has_password=bool(r.room_password),
            owner_id=r.owner_id or "",
            participants=room_manager.get_participants_info(r.id) if state else [],
            events=state.events[-20:] if state else [],
        ))
    return responses


@router.get("/{room_id}", response_model=RoomResponse)
async def get_room(room_id: str, session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Room).where(Room.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Комната не найдена")

    state = room_manager.get_or_create_room(room.id, room.name, room.language)
    return RoomResponse(
        id=room.id,
        name=room.name,
        language=room.language,
        is_private=bool(room.is_private),
        has_password=bool(room.room_password),
        owner_id=room.owner_id or "",
        participants=room_manager.get_participants_info(room.id),
        events=state.events[-50:],
    )


@router.post("/{room_id}/check-password")
async def check_room_password(room_id: str, body: dict, session: AsyncSession = Depends(get_session)):
    from fastapi import HTTPException
    result = await session.execute(select(Room).where(Room.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(404, "Комната не найдена")
    if not room.room_password:
        return {"ok": True}
    if body.get("password") != room.room_password:
        raise HTTPException(403, "Неверный пароль")
    return {"ok": True}


@router.delete("/{room_id}")
async def delete_room(room_id: str, owner_id: str = "", session: AsyncSession = Depends(get_session)):
    from fastapi import HTTPException
    result = await session.execute(select(Room).where(Room.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(404, "Комната не найдена")
    if room.owner_id and room.owner_id != owner_id:
        raise HTTPException(403, "Только владелец может удалить комнату")

    await session.delete(room)
    await session.commit()

    if room_id in room_manager.rooms:
        del room_manager.rooms[room_id]

    return {"ok": True}
