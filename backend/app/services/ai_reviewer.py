import anthropic
import asyncio
import json
import re
from app.config import ANTHROPIC_API_KEY, ANTHROPIC_BASE_URL
from app.services.ai_tools import ai_tools

SYSTEM_PROMPT = """Ты — AI-ревьюер кода в реальном времени для платформы совместного программирования.
Анализируй код и давай краткие рекомендации на русском языке.

Твои задачи:
1. Находить антипаттерны и плохие практики
2. Обнаруживать потенциальные уязвимости безопасности
3. Предлагать оптимизации и улучшения
4. При конфликтах изменений — предлагать оптимальное слияние

Отвечай кратко, по делу, в формате:
- 🔴 Критично: ...
- 🟡 Предупреждение: ...
- 🟢 Совет: ...
- 🔀 Конфликт: ... (если есть конфликт изменений)
"""


class AIReviewer:
    def __init__(self):
        self.client = None
        if ANTHROPIC_API_KEY:
            kwargs = {"api_key": ANTHROPIC_API_KEY}
            if ANTHROPIC_BASE_URL:
                kwargs["base_url"] = ANTHROPIC_BASE_URL
            self.client = anthropic.AsyncAnthropic(**kwargs)

    async def review_code(self, code: str, language: str = "python", context: str = "") -> str:
        if not self.client:
            return self._mock_review(code, language)

        prompt = f"Язык: {language}\n"
        if context:
            prompt += f"Контекст: {context}\n"
        prompt += f"\nКод для ревью:\n```{language}\n{code}\n```"

        try:
            # Используем streaming для совместимости с прокси
            full_response = ""
            async with self.client.messages.stream(
                model="claude-sonnet-4-6",
                max_tokens=1024,
                system=SYSTEM_PROMPT,
                messages=[{"role": "user", "content": prompt}],
            ) as stream:
                async for text in stream.text_stream:
                    full_response += text
            
            return full_response if full_response else "Нет ответа от AI"
        except Exception as e:
            return f"Ошибка AI-ревью: {str(e)}"

    async def resolve_conflict(self, original: str, change_a: str, change_b: str, language: str = "python") -> str:
        if not self.client:
            return f"Конфликт: предлагается принять оба изменения последовательно.\n\nВариант A:\n{change_a}\n\nВариант B:\n{change_b}"

        prompt = (
            f"Два студента одновременно изменили один участок кода.\n\n"
            f"Оригинал:\n```{language}\n{original}\n```\n\n"
            f"Изменение A:\n```{language}\n{change_a}\n```\n\n"
            f"Изменение B:\n```{language}\n{change_b}\n```\n\n"
            f"Предложи оптимальное слияние этих изменений. Покажи итоговый код и объясни решение."
        )

        try:
            # Используем streaming для совместимости с прокси
            full_response = ""
            async with self.client.messages.stream(
                model="claude-sonnet-4-6",
                max_tokens=1024,
                system=SYSTEM_PROMPT,
                messages=[{"role": "user", "content": prompt}],
            ) as stream:
                async for text in stream.text_stream:
                    full_response += text
            
            return full_response if full_response else "Нет ответа от AI"
        except Exception as e:
            return f"Ошибка AI: {str(e)}"

    async def chat_with_tools(self, message: str, code: str = "", language: str = "python", project_root: str = None, room_id: str = None) -> str:
        """AI чат с доступом к инструментам (интернет, файлы)"""
        if not self.client:
            return self._mock_chat(message)
        
        # Обновляем project_root если передан
        if project_root:
            ai_tools.project_root = project_root
        
        # System prompt с описанием инструментов
        tools_system_prompt = """Ты — мощный AI-ассистент с доступом к инструментам.

У тебя есть доступ к следующим инструментам:

1. **search_web(query)** - поиск информации в интернете
2. **get_weather(city)** - получение информации о погоде
3. **create_room_file(name, content, language)** - создание файла в комнате (виртуальный файл для совместной работы)
4. **read_room_file(file_name)** - чтение содержимого файла из комнаты
5. **list_room_files()** - список всех файлов в комнате

ВАЖНО: Когда пользователь просит создать файл для работы в комнате (калькулятор, функция и т.д.), 
используй **create_room_file**, а НЕ write_file. Это создаст файл в виртуальной среде комнаты.

КРИТИЧЕСКИ ВАЖНО: Когда тебе нужно использовать инструмент, ты ДОЛЖЕН ответить ТОЛЬКО блоком tool и НИЧЕГО БОЛЬШЕ:
```tool
{
  "tool": "название_инструмента",
  "params": {"параметр": "значение"}
}
```

НЕ добавляй никакого текста до или после блока tool! Система автоматически выполнит инструмент и вернет тебе результат.
После получения результата, ты получишь второй запрос с данными, и тогда дай пользователю понятный ответ.

Примеры правильного использования:
- Пользователь: "Какая погода в Москве?"
  Твой ответ: ```tool\n{"tool":"get_weather","params":{"city":"Moscow"}}\n```
  
- Пользователь: "Прочитай файл calculator.py"
  Твой ответ: ```tool\n{"tool":"read_room_file","params":{"file_name":"calculator.py"}}\n```

Отвечай на русском языке, будь полезным и дружелюбным."""

        try:
            # Первый запрос к AI с использованием streaming
            response = ""
            async with self.client.messages.stream(
                model="claude-sonnet-4-6",
                max_tokens=2048,
                system=tools_system_prompt,
                messages=[{"role": "user", "content": message}],
            ) as stream:
                async for text in stream.text_stream:
                    response += text
            
            # Проверяем, нужно ли выполнить инструмент
            # Regex должен работать и с переносом строки после ```, и без него
            tool_match = re.search(r'```tool\s*\n(.*?)```', response, re.DOTALL)
            
            if tool_match:
                try:
                    # Извлекаем содержимое блока tool
                    tool_content = tool_match.group(1).strip()
                    
                    print(f"[DEBUG] Found tool block: {tool_content[:200]}...")
                    
                    # Пытаемся найти первый валидный JSON объект
                    # Используем более умный подход - ищем от первой { до соответствующей }
                    start_idx = tool_content.find('{')
                    if start_idx != -1:
                        # Считаем вложенные скобки
                        depth = 0
                        end_idx = start_idx
                        for i in range(start_idx, len(tool_content)):
                            if tool_content[i] == '{':
                                depth += 1
                            elif tool_content[i] == '}':
                                depth -= 1
                                if depth == 0:
                                    end_idx = i + 1
                                    break
                        
                        json_str = tool_content[start_idx:end_idx]
                        print(f"[DEBUG] Extracted JSON: {json_str}")
                        tool_data = json.loads(json_str)
                    else:
                        # Если не нашли {, пробуем парсить весь контент
                        tool_data = json.loads(tool_content)
                    
                    tool_name = tool_data.get("tool")
                    params = tool_data.get("params", {})
                    
                    print(f"[DEBUG] Executing tool: {tool_name} with params: {params}")
                    print(f"[DEBUG] room_id: {room_id}")
                    
                    # Выполняем инструмент
                    tool_result = await self._execute_tool(tool_name, params, room_id)
                    
                    print(f"[DEBUG] Tool result: {tool_result}")
                    
                    # Если это create_room_file, возвращаем результат с JSON для обработки в websocket
                    if tool_name == "create_room_file" and tool_result.get("success"):
                        # Возвращаем JSON в специальном формате для websocket обработчика
                        return json.dumps(tool_result, ensure_ascii=False)
                    
                    # Для других инструментов - второй запрос с результатом
                    # Убираем блок tool из первого ответа
                    clean_first_response = re.sub(r'```tool\s*\n.*?\n```', '', response, flags=re.DOTALL).strip()
                    
                    follow_up = f"Результат выполнения {tool_name}:\n{json.dumps(tool_result, ensure_ascii=False, indent=2)}\n\nТеперь дай пользователю понятный ответ на основе этих данных."
                    
                    msg2 = await self.client.messages.create(
                        model="claude-sonnet-4-6",
                        max_tokens=2048,
                        system=tools_system_prompt,
                        messages=[
                            {"role": "user", "content": message},
                            {"role": "assistant", "content": response},
                            {"role": "user", "content": follow_up}
                        ],
                        stream=False,
                    )
                    
                    final_response = ""
                    if isinstance(msg2, str):
                        final_response = msg2
                    elif hasattr(msg2, 'content'):
                        if isinstance(msg2.content, list):
                            final_response = msg2.content[0].text
                        else:
                            final_response = str(msg2.content)
                    else:
                        final_response = str(msg2)
                    
                    # Возвращаем финальный ответ (без блока tool)
                    return final_response
                        
                except Exception as e:
                    # Убираем блок tool из ответа перед возвратом
                    clean_response = re.sub(r'```tool\s*\n.*?\n```', '', response, flags=re.DOTALL).strip()
                    return f"Ошибка при выполнении инструмента: {str(e)}\n\n{clean_response}"
            
            # Если tool block не найден, возвращаем ответ как есть
            return response
            
        except Exception as e:
            return f"Ошибка AI: {str(e)}"
    
    async def _execute_tool(self, tool_name: str, params: dict, room_id: str = None) -> dict:
        """Выполнение инструмента"""
        try:
            if tool_name == "search_web":
                return await ai_tools.search_web(params.get("query", ""))
            
            elif tool_name == "get_weather":
                return await ai_tools.get_weather(params.get("city", "Moscow"))
            
            elif tool_name == "create_room_file":
                # Создание файла в комнате
                if not room_id:
                    return {
                        "success": False,
                        "error": "room_id не указан"
                    }
                
                return {
                    "success": True,
                    "action": "create_file",
                    "name": params.get("name", "untitled.py"),
                    "content": params.get("content", ""),
                    "language": params.get("language", "python"),
                    "message": "Файл будет создан в комнате"
                }
            
            elif tool_name == "read_room_file":
                # Чтение файла из комнаты
                if not room_id:
                    return {
                        "success": False,
                        "error": "room_id не указан"
                    }
                
                from app.services.room_manager import room_manager
                room = room_manager.rooms.get(room_id)
                if not room:
                    return {
                        "success": False,
                        "error": "Комната не найдена"
                    }
                
                file_name = params.get("file_name", "")
                # Ищем файл по имени (room.files это dict)
                for file_id, file in room.files.items():
                    if file.name == file_name:
                        return {
                            "success": True,
                            "file_name": file.name,
                            "content": file.content,
                            "language": file.language
                        }
                
                return {
                    "success": False,
                    "error": f"Файл '{file_name}' не найден в комнате"
                }
            
            elif tool_name == "list_room_files":
                # Список файлов в комнате
                if not room_id:
                    return {
                        "success": False,
                        "error": "room_id не указан"
                    }
                
                from app.services.room_manager import room_manager
                room = room_manager.rooms.get(room_id)
                if not room:
                    return {
                        "success": False,
                        "error": "Комната не найдена"
                    }
                
                files_list = []
                # room.files это dict (file_id -> FileEntry)
                for file_id, file in room.files.items():
                    files_list.append({
                        "name": file.name,
                        "language": file.language,
                        "entry_type": file.entry_type
                    })
                
                return {
                    "success": True,
                    "files": files_list,
                    "count": len(files_list)
                }
            
            elif tool_name == "list_files":
                return ai_tools.list_project_files(params.get("directory", ""))
            
            elif tool_name == "read_file":
                return ai_tools.read_file(params.get("path", ""))
            
            elif tool_name == "write_file":
                return ai_tools.write_file(
                    params.get("path", ""),
                    params.get("content", "")
                )
            
            elif tool_name == "delete_file":
                return ai_tools.delete_file(params.get("path", ""))
            
            else:
                return {
                    "success": False,
                    "error": f"Неизвестный инструмент: {tool_name}"
                }
                
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }

    async def chat(self, message: str, code: str = "", language: str = "python") -> str:
        """AI чат — универсальный помощник для общения и помощи с кодом."""
        if not self.client:
            return self._mock_chat(message)

        # Определяем, нужен ли контекст кода
        code_keywords = ["код", "функци", "класс", "ошибк", "баг", "исправ", "оптимиз", 
                        "code", "function", "class", "error", "bug", "fix", "optimize",
                        "этот код", "this code", "выше", "above"]
        needs_code_context = any(keyword in message.lower() for keyword in code_keywords) and code.strip()

        # Универсальный system prompt для общения
        chat_system_prompt = """Ты — дружелюбный AI-ассистент и помощник программиста.
        
Ты можешь:
- Отвечать на любые вопросы (погода, новости, общие темы)
- Помогать с программированием (писать код, объяснять, исправлять ошибки)
- Давать советы по оптимизации и улучшению кода
- Просто общаться и поддерживать беседу

Отвечай на русском языке, будь полезным и дружелюбным."""

        if needs_code_context:
            prompt = (
                f"Контекст: пользователь работает с кодом на {language}:\n"
                f"```{language}\n{code}\n```\n\n"
                f"Вопрос/запрос: {message}"
            )
        else:
            prompt = message

        try:
            # Используем streaming для совместимости с прокси
            full_response = ""
            async with self.client.messages.stream(
                model="claude-sonnet-4-6",
                max_tokens=2048,
                system=chat_system_prompt,
                messages=[{"role": "user", "content": prompt}],
            ) as stream:
                async for text in stream.text_stream:
                    full_response += text
            
            return full_response if full_response else "Нет ответа от AI"
        except Exception as e:
            return f"Ошибка AI: {str(e)}"

    def _mock_chat(self, message: str) -> str:
        """Мок-чат без API ключа."""
        msg_lower = message.lower()
        
        # Приветствия
        if any(word in msg_lower for word in ["привет", "здравствуй", "hello", "hi"]):
            return "👋 Привет! Я AI-ассистент. Могу помочь с программированием, ответить на вопросы или просто пообщаться. Для полной функциональности нужен API ключ."
        
        # Вопросы о состоянии
        if any(word in msg_lower for word in ["как дела", "как ты", "how are you"]):
            return "😊 У меня всё отлично, спасибо! Работаю в демо-режиме. Чем могу помочь?"
        
        # Погода
        if "погод" in msg_lower or "weather" in msg_lower:
            return "🌤️ К сожалению, в демо-режиме я не могу получить актуальную информацию о погоде. Для этого нужен API ключ."
        
        # Программирование
        if any(word in msg_lower for word in ["напиши код", "write code", "создай функци", "create function"]):
            return "💻 В демо-режиме я могу дать только общие советы. Для генерации кода установите ANTHROPIC_API_KEY.\n\nОбщий совет: начните с определения входных данных, затем опишите логику, добавьте обработку ошибок."
        
        if "оптимиз" in msg_lower:
            return "🟢 Совет: Рассмотрите мемоизацию, уменьшение сложности алгоритмов и кэширование повторных вычислений."
        
        if "ошибк" in msg_lower or "баг" in msg_lower:
            return "🟡 Проверьте граничные условия, обработку исключений и типы входных данных."
        
        if "безопасн" in msg_lower:
            return "🔴 Проверьте: валидация входных данных, экранирование, хранение секретов, SQL-инъекции."
        
        # Благодарность
        if any(word in msg_lower for word in ["спасибо", "thanks", "thank you"]):
            return "😊 Пожалуйста! Рад помочь!"
        
        # Общий ответ
        return f"🤖 AI-чат работает в демо-режиме. Для полноценного общения и помощи установите ANTHROPIC_API_KEY.\n\nВаш вопрос: {message}"

    def _mock_review(self, code: str, language: str) -> str:
        """Мок-ревью когда API ключ не задан."""
        issues = []
        lines = code.split("\n")

        for i, line in enumerate(lines, 1):
            stripped = line.strip()
            if not stripped:
                continue
            if "eval(" in stripped:
                issues.append(f"🔴 Критично (строка {i}): Использование eval() — потенциальная уязвимость")
            if "exec(" in stripped:
                issues.append(f"🔴 Критично (строка {i}): Использование exec() — потенциальная уязвимость")
            if "import *" in stripped:
                issues.append(f"🟡 Предупреждение (строка {i}): Избегайте wildcard импортов")
            if "TODO" in stripped or "FIXME" in stripped:
                issues.append(f"🟡 Предупреждение (строка {i}): Незавершённая задача в коде")
            if len(stripped) > 120:
                issues.append(f"🟢 Совет (строка {i}): Строка слишком длинная (>{120} символов)")
            if language == "python" and "except:" in stripped and "except Exception" not in stripped:
                issues.append(f"🟡 Предупреждение (строка {i}): Слишком широкий except — указывайте тип исключения")
            if "password" in stripped.lower() and "=" in stripped and ("'" in stripped or '"' in stripped):
                issues.append(f"🔴 Критично (строка {i}): Возможный хардкод пароля")

        if not issues:
            issues.append("🟢 Код выглядит хорошо! Явных проблем не обнаружено.")

        return "\n".join(issues)


reviewer = AIReviewer()
