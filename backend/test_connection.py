"""
Тест подключения к AI API с детальной диагностикой
"""
import asyncio
import sys
import os
import httpx

sys.path.insert(0, os.path.dirname(__file__))

from app.config import ANTHROPIC_API_KEY, ANTHROPIC_BASE_URL
import anthropic

async def test_connection():
    print("=" * 60)
    print("Диагностика подключения к AI API")
    print("=" * 60)
    
    print(f"\n1. Конфигурация:")
    print(f"   API Key: {ANTHROPIC_API_KEY[:20]}..." if ANTHROPIC_API_KEY else "   API Key: НЕ УСТАНОВЛЕН")
    print(f"   Base URL: {ANTHROPIC_BASE_URL}")
    
    # Тест 1: Проверка доступности сервера
    print(f"\n2. Проверка доступности сервера...")
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(ANTHROPIC_BASE_URL)
            print(f"   ✓ Сервер доступен (статус: {response.status_code})")
    except httpx.ConnectError as e:
        print(f"   ✗ Ошибка подключения: {e}")
        print(f"   Возможные причины:")
        print(f"   - Сервер недоступен")
        print(f"   - Проблемы с сетью")
        print(f"   - Неверный URL")
        return
    except Exception as e:
        print(f"   ✗ Неожиданная ошибка: {e}")
        return
    
    # Тест 2: Проверка API endpoint
    print(f"\n3. Проверка API endpoint...")
    try:
        kwargs = {"api_key": ANTHROPIC_API_KEY}
        if ANTHROPIC_BASE_URL:
            kwargs["base_url"] = ANTHROPIC_BASE_URL
        
        client = anthropic.AsyncAnthropic(**kwargs)
        
        print(f"   Отправка тестового запроса...")
        message = await client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=100,
            messages=[{"role": "user", "content": "Привет! Ответь одним словом: работает?"}]
        )
        
        # Обработка ответа
        if isinstance(message, str):
            response_text = message
        elif hasattr(message, 'content'):
            if isinstance(message.content, list):
                response_text = message.content[0].text
            else:
                response_text = str(message.content)
        else:
            response_text = str(message)
        
        print(f"   ✓ API работает!")
        print(f"   Ответ: {response_text}")
        
    except anthropic.APIConnectionError as e:
        print(f"   ✗ Ошибка подключения к API: {e}")
        print(f"   Детали: {e.__cause__}")
    except anthropic.APIStatusError as e:
        print(f"   ✗ Ошибка API (статус {e.status_code}): {e.message}")
    except Exception as e:
        print(f"   ✗ Неожиданная ошибка: {type(e).__name__}: {e}")
        import traceback
        traceback.print_exc()
    
    print("\n" + "=" * 60)
    print("Диагностика завершена")
    print("=" * 60)

if __name__ == "__main__":
    asyncio.run(test_connection())
