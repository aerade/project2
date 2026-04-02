"""
AI Tools - инструменты для расширенных возможностей AI
"""
import httpx
import os
import json
from pathlib import Path
from typing import Dict, List, Any, Optional


class AITools:
    """Набор инструментов для AI ассистента"""
    
    def __init__(self, project_root: str = None):
        self.project_root = project_root or os.getcwd()
        self.http_client = httpx.AsyncClient(timeout=30.0)
    
    async def search_web(self, query: str) -> Dict[str, Any]:
        """
        Поиск информации в интернете через DuckDuckGo API
        """
        try:
            url = "https://api.duckduckgo.com/"
            params = {
                "q": query,
                "format": "json",
                "no_html": 1,
                "skip_disambig": 1
            }
            
            response = await self.http_client.get(url, params=params)
            data = response.json()
            
            # Формируем читаемый результат
            result = {
                "success": True,
                "query": query,
                "abstract": data.get("Abstract", ""),
                "abstract_url": data.get("AbstractURL", ""),
                "related_topics": []
            }
            
            # Добавляем связанные темы
            for topic in data.get("RelatedTopics", [])[:5]:
                if isinstance(topic, dict) and "Text" in topic:
                    result["related_topics"].append({
                        "text": topic.get("Text", ""),
                        "url": topic.get("FirstURL", "")
                    })
            
            return result
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "message": "Не удалось выполнить поиск в интернете"
            }
    
    async def get_weather(self, city: str = "Moscow") -> Dict[str, Any]:
        """
        Получение информации о погоде через wttr.in API
        """
        try:
            url = f"https://wttr.in/{city}?format=j1"
            response = await self.http_client.get(url)
            data = response.json()
            
            current = data["current_condition"][0]
            
            return {
                "success": True,
                "city": city,
                "temperature": current["temp_C"],
                "feels_like": current["FeelsLikeC"],
                "description": current["weatherDesc"][0]["value"],
                "humidity": current["humidity"],
                "wind_speed": current["windspeedKmph"],
                "pressure": current["pressure"]
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "message": f"Не удалось получить погоду для города {city}"
            }
    
    def list_project_files(self, directory: str = "") -> Dict[str, Any]:
        """
        Список файлов в проекте
        """
        try:
            target_dir = Path(self.project_root) / directory
            
            if not target_dir.exists():
                return {
                    "success": False,
                    "error": f"Директория не существует: {directory}"
                }
            
            files = []
            dirs = []
            
            for item in target_dir.iterdir():
                if item.is_file():
                    files.append({
                        "name": item.name,
                        "path": str(item.relative_to(self.project_root)),
                        "size": item.stat().st_size
                    })
                elif item.is_dir() and item.name not in ['.git', '__pycache__', 'node_modules', '.venv']:
                    dirs.append({
                        "name": item.name,
                        "path": str(item.relative_to(self.project_root))
                    })
            
            return {
                "success": True,
                "directory": directory or ".",
                "files": files,
                "directories": dirs
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    def read_file(self, file_path: str) -> Dict[str, Any]:
        """
        Чтение содержимого файла
        """
        try:
            full_path = Path(self.project_root) / file_path
            
            if not full_path.exists():
                return {
                    "success": False,
                    "error": f"Файл не существует: {file_path}"
                }
            
            # Проверка на безопасность - файл должен быть внутри проекта
            if not str(full_path.resolve()).startswith(str(Path(self.project_root).resolve())):
                return {
                    "success": False,
                    "error": "Доступ запрещен: файл вне проекта"
                }
            
            with open(full_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            return {
                "success": True,
                "file_path": file_path,
                "content": content,
                "size": len(content)
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    def write_file(self, file_path: str, content: str) -> Dict[str, Any]:
        """
        Создание или изменение файла
        """
        try:
            full_path = Path(self.project_root) / file_path
            
            # Проверка на безопасность
            if not str(full_path.resolve()).startswith(str(Path(self.project_root).resolve())):
                return {
                    "success": False,
                    "error": "Доступ запрещен: файл вне проекта"
                }
            
            # Создаем директории если нужно
            full_path.parent.mkdir(parents=True, exist_ok=True)
            
            # Записываем файл
            with open(full_path, 'w', encoding='utf-8') as f:
                f.write(content)
            
            return {
                "success": True,
                "file_path": file_path,
                "message": "Файл успешно создан/изменен",
                "size": len(content)
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    def delete_file(self, file_path: str) -> Dict[str, Any]:
        """
        Удаление файла
        """
        try:
            full_path = Path(self.project_root) / file_path
            
            if not full_path.exists():
                return {
                    "success": False,
                    "error": f"Файл не существует: {file_path}"
                }
            
            # Проверка на безопасность
            if not str(full_path.resolve()).startswith(str(Path(self.project_root).resolve())):
                return {
                    "success": False,
                    "error": "Доступ запрещен: файл вне проекта"
                }
            
            full_path.unlink()
            
            return {
                "success": True,
                "file_path": file_path,
                "message": "Файл успешно удален"
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    async def close(self):
        """Закрытие HTTP клиента"""
        await self.http_client.aclose()


# Глобальный экземпляр
ai_tools = AITools()
