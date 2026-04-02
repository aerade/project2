import asyncio
import json
import uuid as _uuid
from datetime import datetime, timezone
from dataclasses import dataclass, field
from fastapi import WebSocket
from sqlalchemy import text
from app.models.database import async_session


@dataclass
class Participant:
    name: str
    color: str
    websocket: WebSocket
    cursor_line: int = 0
    cursor_col: int = 0
    selection: dict = field(default_factory=dict)


@dataclass
class FileEntry:
    id: str
    name: str
    language: str = ""
    content: str = ""
    entry_type: str = "file"   # "file" or "folder"
    parent_id: str = ""        # "" means root


@dataclass
class RoomState:
    room_id: str
    name: str
    language: str
    code: str = ""
    participants: dict = field(default_factory=dict)  # ws_id -> Participant
    events: list = field(default_factory=list)
    history: list = field(default_factory=list)
    redo_stack: list = field(default_factory=list)
    files: dict = field(default_factory=dict)  # file_id -> FileEntry
    active_file_id: str = ""
    last_ai_review_time: datetime = field(default_factory=lambda: datetime.min.replace(tzinfo=timezone.utc))
    pending_ai_review: bool = False
    conflict_detected: bool = False


COLORS = [
    "#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4",
    "#FFEAA7", "#DDA0DD", "#98D8C8", "#F7DC6F",
    "#BB8FCE", "#85C1E9", "#F0B27A", "#82E0AA",
]

LANG_DEFAULT_FILE = {
    "python": "main.py", "javascript": "index.js", "typescript": "index.ts",
    "java": "Main.java", "c": "main.c", "cpp": "main.cpp", "csharp": "Program.cs",
    "go": "main.go", "rust": "main.rs", "ruby": "main.rb", "php": "index.php",
    "swift": "main.swift", "kotlin": "main.kt", "sql": "query.sql",
    "bash": "script.sh", "html": "index.html", "css": "styles.css",
}


class RoomManager:
    def __init__(self):
        self.rooms: dict[str, RoomState] = {}
    
    async def save_room_state(self, room_id: str):
        """Save room state and files to database."""
        room = self.rooms.get(room_id)
        if not room:
            return
        
        try:
            async with async_session() as session:
                # Save room state
                await session.execute(
                    text("""
                        INSERT INTO room_state (room_id, code, active_file_id, updated_at)
                        VALUES (:room_id, :code, :active_file_id, :updated_at)
                        ON CONFLICT(room_id) DO UPDATE SET
                            code = :code,
                            active_file_id = :active_file_id,
                            updated_at = :updated_at
                    """),
                    {
                        "room_id": room_id,
                        "code": room.code,
                        "active_file_id": room.active_file_id,
                        "updated_at": datetime.now(timezone.utc),
                    }
                )
                
                # Delete old files
                await session.execute(
                    text("DELETE FROM room_files WHERE room_id = :room_id"),
                    {"room_id": room_id}
                )
                
                # Save all files
                for file_id, file_entry in room.files.items():
                    await session.execute(
                        text("""
                            INSERT INTO room_files 
                            (id, room_id, name, language, content, entry_type, parent_id, created_at)
                            VALUES (:id, :room_id, :name, :language, :content, :entry_type, :parent_id, :created_at)
                        """),
                        {
                            "id": file_id,
                            "room_id": room_id,
                            "name": file_entry.name,
                            "language": file_entry.language,
                            "content": file_entry.content,
                            "entry_type": file_entry.entry_type,
                            "parent_id": file_entry.parent_id,
                            "created_at": datetime.now(timezone.utc),
                        }
                    )
                
                await session.commit()
        except Exception as e:
            print(f"Error saving room state: {e}")
    
    async def load_room_state(self, room_id: str):
        """Load room state and files from database."""
        try:
            async with async_session() as session:
                # Load room state
                result = await session.execute(
                    text("SELECT code, active_file_id FROM room_state WHERE room_id = :room_id"),
                    {"room_id": room_id}
                )
                state_row = result.fetchone()
                
                if state_row:
                    room = self.rooms.get(room_id)
                    if room:
                        room.code = state_row[0] or ""
                        room.active_file_id = state_row[1] or ""
                
                # Load files
                result = await session.execute(
                    text("""
                        SELECT id, name, language, content, entry_type, parent_id 
                        FROM room_files 
                        WHERE room_id = :room_id
                    """),
                    {"room_id": room_id}
                )
                file_rows = result.fetchall()
                
                room = self.rooms.get(room_id)
                if room:
                    room.files.clear()
                    for row in file_rows:
                        file_entry = FileEntry(
                            id=row[0],
                            name=row[1],
                            language=row[2] or "",
                            content=row[3] or "",
                            entry_type=row[4] or "file",
                            parent_id=row[5] or "",
                        )
                        room.files[row[0]] = file_entry
                    
                    # Update language from active file
                    if room.active_file_id and room.active_file_id in room.files:
                        room.language = room.files[room.active_file_id].language
        except Exception as e:
            print(f"Error loading room state: {e}")
    
    def mark_ai_review_done(self, room_id: str):
        """Mark that AI review has been completed."""
        room = self.rooms.get(room_id)
        if room:
            room.last_ai_review_time = datetime.now(timezone.utc)
            room.pending_ai_review = False
    
    def clear_conflict(self, room_id: str):
        """Clear conflict flag after resolution."""
        room = self.rooms.get(room_id)
        if room:
            room.conflict_detected = False

    def get_or_create_room(self, room_id: str, name: str = "", language: str = "python") -> RoomState:
        if room_id not in self.rooms:
            room = RoomState(
                room_id=room_id,
                name=name or f"Room {room_id}",
                language=language,
            )
            self.rooms[room_id] = room
        return self.rooms[room_id]

    def get_files_info(self, room_id: str) -> list:
        room = self.rooms.get(room_id)
        if not room:
            return []
        return [
            {
                "id": f.id, "name": f.name, "language": f.language,
                "type": f.entry_type, "parent_id": f.parent_id,
            }
            for f in room.files.values()
        ]

    def create_file(self, room_id: str, name: str, language: str, parent_id: str = "") -> dict:
        room = self.rooms.get(room_id)
        if not room:
            return {}
        file_id = str(_uuid.uuid4())[:8]
        f = FileEntry(id=file_id, name=name, language=language, content="", entry_type="file", parent_id=parent_id)
        room.files[file_id] = f
        return {"id": file_id, "name": name, "language": language, "type": "file", "parent_id": parent_id}

    def create_folder(self, room_id: str, name: str, parent_id: str = "") -> dict:
        room = self.rooms.get(room_id)
        if not room:
            return {}
        folder_id = str(_uuid.uuid4())[:8]
        f = FileEntry(id=folder_id, name=name, language="", content="", entry_type="folder", parent_id=parent_id)
        room.files[folder_id] = f
        return {"id": folder_id, "name": name, "type": "folder", "parent_id": parent_id}

    def delete_file(self, room_id: str, file_id: str) -> bool:
        room = self.rooms.get(room_id)
        if not room or file_id not in room.files:
            return False
        del room.files[file_id]
        if room.active_file_id == file_id:
            if room.files:
                room.active_file_id = next(iter(room.files))
                room.code = room.files[room.active_file_id].content
                room.language = room.files[room.active_file_id].language
            else:
                room.active_file_id = ""
                room.code = ""
        return True

    def switch_file(self, room_id: str, file_id: str) -> dict | None:
        room = self.rooms.get(room_id)
        if not room or file_id not in room.files:
            return None
        # Save current file content
        if room.active_file_id and room.active_file_id in room.files:
            room.files[room.active_file_id].content = room.code
        # Switch
        room.active_file_id = file_id
        f = room.files[file_id]
        room.code = f.content
        room.language = f.language
        return {"id": f.id, "name": f.name, "language": f.language, "content": f.content}

    def rename_file(self, room_id: str, file_id: str, new_name: str) -> bool:
        room = self.rooms.get(room_id)
        if not room or file_id not in room.files:
            return False
        room.files[file_id].name = new_name
        return True

    def add_participant(self, room_id: str, ws_id: str, name: str, websocket: WebSocket) -> Participant:
        room = self.rooms[room_id]
        color_index = len(room.participants) % len(COLORS)
        participant = Participant(name=name, color=COLORS[color_index], websocket=websocket)
        room.participants[ws_id] = participant
        room.events.append({
            "type": "join",
            "user": name,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
        return participant

    def remove_participant(self, room_id: str, ws_id: str) -> str | None:
        room = self.rooms.get(room_id)
        if not room or ws_id not in room.participants:
            return None
        name = room.participants[ws_id].name
        del room.participants[ws_id]
        room.events.append({
            "type": "leave",
            "user": name,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
        return name

    def update_code(self, room_id: str, code: str, user: str) -> dict:
        """Update code and return info about conflicts and AI review needs."""
        room = self.rooms[room_id]
        result = {"conflict": False, "needs_ai_review": False, "conflict_users": []}
        
        if room.code != code:
            timestamp = datetime.now(timezone.utc)
            timestamp_iso = timestamp.isoformat()
            history_index = len(room.history)
            
            # Detect conflicts: multiple users editing within 5 seconds
            recent_editors = set()
            if room.history:
                for entry in reversed(room.history[-5:]):  # Check last 5 edits
                    try:
                        entry_time = datetime.fromisoformat(entry["timestamp"].replace('Z', '+00:00'))
                        if (timestamp - entry_time).total_seconds() < 5:
                            recent_editors.add(entry["user"])
                    except:
                        pass
            
            if len(recent_editors) > 0 and user not in recent_editors:
                result["conflict"] = True
                result["conflict_users"] = list(recent_editors)
                room.conflict_detected = True
            
            # Save to history
            room.history.append({
                "code": room.code,
                "user": user,
                "timestamp": timestamp_iso,
                "code_after": code,
            })
            if len(room.history) > 200:
                room.history = room.history[-200:]
            room.redo_stack.clear()
            
            # Check if we should merge with last event (within 30 seconds, same user)
            should_merge = False
            if room.events:
                last_event = room.events[-1]
                if (last_event.get("type") == "edit" and 
                    last_event.get("user") == user and
                    last_event.get("timestamp")):
                    try:
                        last_time = datetime.fromisoformat(last_event["timestamp"].replace('Z', '+00:00'))
                        if (timestamp - last_time).total_seconds() < 30:
                            should_merge = True
                    except:
                        pass
            
            if should_merge:
                # Update existing event
                room.events[-1]["timestamp"] = timestamp_iso
                room.events[-1]["code_after"] = code
                room.events[-1]["edit_count"] = room.events[-1].get("edit_count", 1) + 1
            else:
                # Create new event
                room.events.append({
                    "type": "edit",
                    "user": user,
                    "detail": "Изменил код",
                    "timestamp": timestamp_iso,
                    "history_index": history_index,
                    "code_before": room.history[-1]["code"] if room.history else "",
                    "code_after": code,
                    "edit_count": 1,
                })
            
            room.code = code
            # Sync active file
            if room.active_file_id and room.active_file_id in room.files:
                room.files[room.active_file_id].content = code
            
            # Keep only last 100 events to avoid bloat
            if len(room.events) > 100:
                room.events = room.events[-100:]
            
            # Check if AI review is needed (every 15 seconds minimum)
            time_since_last_review = (timestamp - room.last_ai_review_time).total_seconds()
            if time_since_last_review > 15 and not room.pending_ai_review:
                result["needs_ai_review"] = True
                room.pending_ai_review = True
        
        return result

    def undo(self, room_id: str) -> str | None:
        room = self.rooms[room_id]
        if room.history:
            entry = room.history.pop()
            room.redo_stack.append({"code": room.code})
            room.code = entry["code"]
            if room.active_file_id and room.active_file_id in room.files:
                room.files[room.active_file_id].content = room.code
            return room.code
        return None

    def redo(self, room_id: str) -> str | None:
        room = self.rooms[room_id]
        if room.redo_stack:
            entry = room.redo_stack.pop()
            room.history.append({
                "code": room.code,
                "user": "redo",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "code_after": entry["code"],
            })
            room.code = entry["code"]
            if room.active_file_id and room.active_file_id in room.files:
                room.files[room.active_file_id].content = room.code
            return room.code
        return None

    def undo_to_index(self, room_id: str, history_index: int) -> str | None:
        room = self.rooms[room_id]
        if 0 <= history_index < len(room.history):
            target_entry = room.history[history_index]
            room.code = target_entry["code"]
            if room.active_file_id and room.active_file_id in room.files:
                room.files[room.active_file_id].content = room.code
            return room.code
        return None

    def update_cursor(self, room_id: str, ws_id: str, line: int, col: int, selection: dict = None) -> None:
        room = self.rooms.get(room_id)
        if room and ws_id in room.participants:
            p = room.participants[ws_id]
            p.cursor_line = line
            p.cursor_col = col
            if selection:
                p.selection = selection

    def get_participants_info(self, room_id: str) -> list:
        room = self.rooms.get(room_id)
        if not room:
            return []
        return [
            {
                "id": ws_id,
                "name": p.name,
                "color": p.color,
                "cursor": {"line": p.cursor_line, "col": p.cursor_col},
                "selection": p.selection,
            }
            for ws_id, p in room.participants.items()
        ]

    async def broadcast(self, room_id: str, message: dict, exclude_ws_id: str = None):
        room = self.rooms.get(room_id)
        if not room:
            return
        data = json.dumps(message, ensure_ascii=False)
        disconnected = []
        for ws_id, participant in room.participants.items():
            if ws_id == exclude_ws_id:
                continue
            try:
                await participant.websocket.send_text(data)
            except Exception:
                disconnected.append(ws_id)
        for ws_id in disconnected:
            self.remove_participant(room_id, ws_id)


room_manager = RoomManager()
