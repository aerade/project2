import json
import uuid
import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.services.room_manager import room_manager
from app.services.ai_reviewer import reviewer
from app.services.code_executor import executor

router = APIRouter()


async def auto_ai_review(room_id: str, code: str, language: str):
    """Background task for automatic AI review."""
    try:
        # Wait a bit to batch multiple rapid changes
        await asyncio.sleep(2)
        
        # Get fresh code (might have changed)
        room = room_manager.rooms.get(room_id)
        if not room:
            return
        
        current_code = room.code
        
        # Run AI review
        result = await reviewer.review_code(current_code, language, context="Автоматический анализ")
        
        # Mark review as done
        room_manager.mark_ai_review_done(room_id)
        
        # Only send if there are actual issues (not just "код хорошо")
        if "🔴" in result or "🟡" in result or "🔀" in result:
            room.events.append({
                "type": "ai_review",
                "user": "AI Reviewer",
                "detail": "Автоматический анализ",
                "timestamp": __import__("datetime").datetime.now(
                    __import__("datetime").timezone.utc
                ).isoformat(),
            })
            
            await room_manager.broadcast(room_id, {
                "type": "auto_ai_review",
                "result": result,
                "events": room.events[-20:],
            })
    except Exception as e:
        print(f"Auto AI review error: {e}")
        room_manager.mark_ai_review_done(room_id)


@router.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str, user_name: str = "Аноним"):
    await websocket.accept()
    ws_id = str(uuid.uuid4())[:8]

    room = room_manager.get_or_create_room(room_id)
    
    # Load room state from database
    await room_manager.load_room_state(room_id)
    
    participant = room_manager.add_participant(room_id, ws_id, user_name, websocket)

    # Send initial state
    await websocket.send_text(json.dumps({
        "type": "init",
        "code": room.code,
        "language": room.language,
        "participants": room_manager.get_participants_info(room_id),
        "events": room.events[-50:],
        "your_id": ws_id,
        "your_color": participant.color,
        "files": room_manager.get_files_info(room_id),
        "active_file_id": room.active_file_id,
    }, ensure_ascii=False))

    # Notify others
    await room_manager.broadcast(room_id, {
        "type": "user_joined",
        "user": user_name,
        "color": participant.color,
        "participants": room_manager.get_participants_info(room_id),
    }, exclude_ws_id=ws_id)

    try:
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)
            msg_type = msg.get("type")

            if msg_type == "code_update":
                code = msg.get("code", "")
                update_result = room_manager.update_code(room_id, code, user_name)
                
                # Broadcast code update
                await room_manager.broadcast(room_id, {
                    "type": "code_update",
                    "code": code,
                    "user": user_name,
                    "events": room.events[-20:],
                }, exclude_ws_id=ws_id)
                
                # Save to database after broadcasting
                asyncio.create_task(room_manager.save_room_state(room_id))
                
                # Handle conflict detection
                if update_result["conflict"]:
                    conflict_msg = f"⚠️ Конфликт: {user_name} и {', '.join(update_result['conflict_users'])} редактируют одновременно"
                    await room_manager.broadcast(room_id, {
                        "type": "conflict_detected",
                        "message": conflict_msg,
                        "users": [user_name] + update_result["conflict_users"],
                    })
                
                # Auto AI review if needed
                if update_result["needs_ai_review"]:
                    # Run AI review in background
                    asyncio.create_task(auto_ai_review(room_id, code, room.language))

            elif msg_type == "cursor_update":
                line = msg.get("line", 0)
                col = msg.get("col", 0)
                selection = msg.get("selection")
                room_manager.update_cursor(room_id, ws_id, line, col, selection)
                await room_manager.broadcast(room_id, {
                    "type": "cursor_update",
                    "user_id": ws_id,
                    "user": user_name,
                    "color": participant.color,
                    "line": line,
                    "col": col,
                    "selection": selection,
                }, exclude_ws_id=ws_id)
                await room_manager.broadcast(room_id, {
                    "type": "participants_update",
                    "participants": room_manager.get_participants_info(room_id),
                })

            elif msg_type == "file_create":
                name = msg.get("name", "untitled.py")
                language = msg.get("language", room.language)
                parent_id = msg.get("parent_id", "")
                file_info = room_manager.create_file(room_id, name, language, parent_id)
                # Automatically switch to the newly created file
                room_manager.switch_file(room_id, file_info["id"])
                asyncio.create_task(room_manager.save_room_state(room_id))
                await room_manager.broadcast(room_id, {
                    "type": "file_created",
                    "file": file_info,
                    "files": room_manager.get_files_info(room_id),
                    "active_file_id": file_info["id"],
                    "code": file_info["content"],
                    "language": file_info["language"],
                })

            elif msg_type == "folder_create":
                name = msg.get("name", "folder")
                parent_id = msg.get("parent_id", "")
                folder_info = room_manager.create_folder(room_id, name, parent_id)
                asyncio.create_task(room_manager.save_room_state(room_id))
                await room_manager.broadcast(room_id, {
                    "type": "folder_created",
                    "folder": folder_info,
                    "files": room_manager.get_files_info(room_id),
                })

            elif msg_type == "file_delete":
                file_id = msg.get("file_id", "")
                ok = room_manager.delete_file(room_id, file_id)
                if ok:
                    asyncio.create_task(room_manager.save_room_state(room_id))
                    await room_manager.broadcast(room_id, {
                        "type": "file_deleted",
                        "file_id": file_id,
                        "files": room_manager.get_files_info(room_id),
                        "active_file_id": room.active_file_id,
                        "code": room.code,
                        "language": room.language,
                    })

            elif msg_type == "file_switch":
                file_id = msg.get("file_id", "")
                result = room_manager.switch_file(room_id, file_id)
                if result:
                    asyncio.create_task(room_manager.save_room_state(room_id))
                    await room_manager.broadcast(room_id, {
                        "type": "file_switched",
                        "file_id": file_id,
                        "file": result,
                        "code": result["content"],
                        "language": result["language"],
                    })

            elif msg_type == "file_rename":
                file_id = msg.get("file_id", "")
                new_name = msg.get("name", "")
                if new_name:
                    ok = room_manager.rename_file(room_id, file_id, new_name)
                    if ok:
                        asyncio.create_task(room_manager.save_room_state(room_id))
                        await room_manager.broadcast(room_id, {
                            "type": "file_renamed",
                            "file_id": file_id,
                            "name": new_name,
                            "files": room_manager.get_files_info(room_id),
                        })

            elif msg_type == "ai_review":
                code = msg.get("code", room.code)
                result = await reviewer.review_code(code, room.language)
                room.events.append({
                    "type": "ai_review",
                    "user": "AI Reviewer",
                    "detail": "Провёл ревью кода",
                    "timestamp": __import__("datetime").datetime.now(
                        __import__("datetime").timezone.utc
                    ).isoformat(),
                })
                await room_manager.broadcast(room_id, {
                    "type": "ai_review_result",
                    "result": result,
                    "events": room.events[-20:],
                })

            elif msg_type == "ai_conflict":
                result = await reviewer.resolve_conflict(
                    msg.get("original", ""),
                    msg.get("change_a", ""),
                    msg.get("change_b", ""),
                    room.language,
                )
                await room_manager.broadcast(room_id, {
                    "type": "ai_conflict_result",
                    "result": result,
                })

            elif msg_type == "ai_chat":
                message = msg.get("message", "")
                code = msg.get("code", room.code)
                callback_id = msg.get("_callback_id", "")
                use_tools = msg.get("use_tools", True)  # По умолчанию включены инструменты
                
                # Используем chat_with_tools если запрошено
                if use_tools:
                    import os
                    project_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
                    result = await reviewer.chat_with_tools(message, code, room.language, project_root, room_id)
                    
                    # Проверяем, является ли результат JSON с action
                    try:
                        # Пытаемся распарсить как JSON
                        result_data = json.loads(result)
                        
                        # Если это create_file action
                        if result_data.get("action") == "create_file" and result_data.get("success"):
                            file_name = result_data.get("name", "untitled.py")
                            file_content = result_data.get("content", "")
                            file_lang = result_data.get("language", "python")
                            
                            print(f"[AI] Создание файла: {file_name}, язык: {file_lang}, размер кода: {len(file_content)}")
                            
                            # Создаем файл в комнате
                            file_info = room_manager.create_file(room_id, file_name, file_lang, "")
                            room_manager.switch_file(room_id, file_info["id"])
                            
                            # Обновляем содержимое файла
                            room_manager.update_code(room_id, file_content, "AI")
                            
                            asyncio.create_task(room_manager.save_room_state(room_id))
                            
                            print(f"[AI] Файл создан, отправка broadcast...")
                            
                            # Уведомляем всех о создании файла
                            await room_manager.broadcast(room_id, {
                                "type": "file_created",
                                "file": file_info,
                                "files": room_manager.get_files_info(room_id),
                                "active_file_id": file_info["id"],
                                "code": file_content,
                                "language": file_lang,
                            })
                            
                            print(f"[AI] Broadcast отправлен успешно")
                            result = f"✅ Файл `{file_name}` успешно создан в комнате с кодом!"
                    except json.JSONDecodeError:
                        # Это обычный текстовый ответ, не JSON
                        pass
                    except Exception as e:
                        print(f"[AI] Ошибка при создании файла: {e}")
                        import traceback
                        traceback.print_exc()
                        result = f"Ошибка при создании файла: {str(e)}"
                else:
                    result = await reviewer.chat(message, code, room.language)
                
                await websocket.send_text(json.dumps({
                    "type": "ai_chat_result",
                    "result": result,
                    "_callback_id": callback_id,
                }, ensure_ascii=False))

            elif msg_type == "run_code":
                try:
                    code = msg.get("code", room.code)
                    language = msg.get("language", room.language)
                    result = await executor.execute(code, language)
                    await room_manager.broadcast(room_id, {
                        "type": "execution_result",
                        "result": result,
                        "user": user_name,
                    })
                except Exception as exec_err:
                    await websocket.send_text(json.dumps({
                        "type": "execution_result",
                        "result": {"stdout": "", "stderr": str(exec_err), "exit_code": 1},
                        "user": user_name,
                    }, ensure_ascii=False))

            elif msg_type == "undo":
                code = room_manager.undo(room_id)
                if code is not None:
                    await room_manager.broadcast(room_id, {
                        "type": "code_update",
                        "code": code,
                        "user": f"{user_name} (undo)",
                    })
                    asyncio.create_task(room_manager.save_room_state(room_id))

            elif msg_type == "redo":
                code = room_manager.redo(room_id)
                if code is not None:
                    await room_manager.broadcast(room_id, {
                        "type": "code_update",
                        "code": code,
                        "user": f"{user_name} (redo)",
                    })
                    asyncio.create_task(room_manager.save_room_state(room_id))

            elif msg_type == "undo_to_index":
                history_index = msg.get("history_index", -1)
                code = room_manager.undo_to_index(room_id, history_index)
                if code is not None:
                    await room_manager.broadcast(room_id, {
                        "type": "code_update",
                        "code": code,
                        "user": f"{user_name} (отменил изменение)",
                        "events": room.events[-20:],
                    })
                    asyncio.create_task(room_manager.save_room_state(room_id))

    except WebSocketDisconnect:
        name = room_manager.remove_participant(room_id, ws_id)
        if name:
            # Save room state before user leaves
            await room_manager.save_room_state(room_id)
            await room_manager.broadcast(room_id, {
                "type": "user_left",
                "user": name,
                "participants": room_manager.get_participants_info(room_id),
            })
    except Exception:
        room_manager.remove_participant(room_id, ws_id)
        # Save room state on error too
        await room_manager.save_room_state(room_id)
