"""
Тестовый скрипт для проверки AI с инструментами
"""
import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from app.services.ai_reviewer import reviewer


async def test_ai_with_tools():
    print("=" * 60)
    print("Тест AI с инструментами (интернет + файлы)")
    print("=" * 60)
    
    # Устанавливаем project_root
    project_root = os.path.dirname(__file__)
    
    test_questions = [
        ("Какая погода в Москве?", "Погода"),
        ("Найди информацию о Python", "Поиск в интернете"),
        ("Покажи файлы в директории backend", "Список файлов"),
        ("Создай файл test_example.txt с текстом 'Hello from AI!'", "Создание файла"),
        ("Прочитай файл test_example.txt", "Чтение файла"),
    ]
    
    for question, description in test_questions:
        print(f"\n{'=' * 60}")
        print(f"Тест: {description}")
        print(f"{'=' * 60}")
        print(f"Вопрос: {question}")
        print(f"\nОтвет:")
        
        try:
            result = await reviewer.chat_with_tools(
                question, 
                code="", 
                language="python",
                project_root=project_root
            )
            print(result)
            
        except Exception as e:
            print(f"\n✗ Ошибка: {e}")
            import traceback
            traceback.print_exc()
        
        # Небольшая пауза между запросами
        await asyncio.sleep(1)
    
    print("\n" + "=" * 60)
    print("Тесты завершены")
    print("=" * 60)
    
    # Очистка - удаляем тестовый файл
    test_file = os.path.join(project_root, "test_example.txt")
    if os.path.exists(test_file):
        os.remove(test_file)
        print("\n✓ Тестовый файл удален")


if __name__ == "__main__":
    asyncio.run(test_ai_with_tools())
