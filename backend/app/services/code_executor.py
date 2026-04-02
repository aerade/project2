import asyncio
import subprocess
import tempfile
import os
import sys


LANGUAGE_CONFIG = {
    "python": {"ext": ".py", "cmd": [sys.executable, "{file}"], "timeout": 10},
    "javascript": {"ext": ".js", "cmd": ["node", "{file}"], "timeout": 10},
    "typescript": {"ext": ".ts", "cmd": ["npx", "ts-node", "{file}"], "timeout": 15},
}


class CodeExecutor:
    """Выполняет код в изолированном subprocess с таймаутом."""

    async def execute(self, code: str, language: str = "python") -> dict:
        config = LANGUAGE_CONFIG.get(language)
        if not config:
            return {"stdout": "", "stderr": f"Язык '{language}' не поддерживается", "exit_code": 1}

        # Создаем временный файл с правильной кодировкой
        try:
            with tempfile.NamedTemporaryFile(
                mode="w", suffix=config["ext"], delete=False, encoding="utf-8"
            ) as f:
                f.write(code)
                temp_path = f.name
            
            # Конвертируем короткое имя в полное для Windows
            if sys.platform == "win32":
                import ctypes
                buffer = ctypes.create_unicode_buffer(512)
                get_long_path = ctypes.windll.kernel32.GetLongPathNameW
                if get_long_path(temp_path, buffer, 512):
                    temp_path = buffer.value
                    
        except Exception as e:
            print(f"[Executor] Ошибка создания файла: {e}")
            import traceback
            traceback.print_exc()
            return {"stdout": "", "stderr": f"Ошибка создания временного файла: {str(e)}", "exit_code": 1}

        try:
            cmd = [part.replace("{file}", temp_path) for part in config["cmd"]]
            
            # Улучшенная настройка окружения для Windows
            env = os.environ.copy()
            env.update({
                "PYTHONDONTWRITEBYTECODE": "1",
                "PYTHONIOENCODING": "utf-8",
                "PYTHONUTF8": "1",
                "PYTHONUNBUFFERED": "1",
            })
            
            print(f"[Executor] Запуск команды: {' '.join(cmd)}")
            print(f"[Executor] Временный файл: {temp_path}")
            
            # Создаем процесс без creationflags для asyncio (это вызывает проблемы)
            try:
                process = await asyncio.create_subprocess_exec(
                    *cmd,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    env=env,
                )
                print(f"[Executor] Процесс создан успешно, PID: {process.pid}")
            except Exception as e:
                print(f"[Executor] Ошибка создания процесса: {e}")
                import traceback
                traceback.print_exc()
                raise

            try:
                print(f"[Executor] Ожидание завершения процесса...")
                stdout, stderr = await asyncio.wait_for(
                    process.communicate(), timeout=config["timeout"]
                )
                print(f"[Executor] Процесс завершен")
                
                # Пробуем разные кодировки для декодирования
                stdout_text = ""
                stderr_text = ""
                
                for encoding in ["utf-8", "cp1251", "cp866"]:
                    try:
                        stdout_text = stdout.decode(encoding)
                        break
                    except UnicodeDecodeError:
                        continue
                else:
                    stdout_text = stdout.decode("utf-8", errors="replace")
                
                for encoding in ["utf-8", "cp1251", "cp866"]:
                    try:
                        stderr_text = stderr.decode(encoding)
                        break
                    except UnicodeDecodeError:
                        continue
                else:
                    stderr_text = stderr.decode("utf-8", errors="replace")
                
                print(f"[Executor] Exit code: {process.returncode}")
                print(f"[Executor] STDOUT length: {len(stdout_text)}")
                print(f"[Executor] STDERR length: {len(stderr_text)}")
                if stdout_text:
                    print(f"[Executor] STDOUT: {stdout_text[:200]}")
                if stderr_text:
                    print(f"[Executor] STDERR: {stderr_text[:200]}")
                
                # Если код завершился с ошибкой, но stderr пустой, добавляем информативное сообщение
                if process.returncode != 0 and not stderr_text.strip():
                    stderr_text = f"Программа завершилась с кодом ошибки {process.returncode}, но не вернула сообщение об ошибке."
                
                result = {
                    "stdout": stdout_text[:10000],
                    "stderr": stderr_text[:5000],
                    "exit_code": process.returncode,
                }
                print(f"[Executor] Возвращаем результат: exit_code={result['exit_code']}")
                return result
                
            except asyncio.TimeoutError:
                print(f"[Executor] Timeout!")
                process.kill()
                await process.communicate()
                return {
                    "stdout": "",
                    "stderr": f"Превышено время выполнения ({config['timeout']}с)",
                    "exit_code": -1,
                }
            except Exception as e:
                print(f"[Executor] Ошибка в communicate: {e}")
                import traceback
                traceback.print_exc()
                return {
                    "stdout": "",
                    "stderr": f"Ошибка при выполнении: {str(e)}",
                    "exit_code": 1,
                }
        except FileNotFoundError:
            return {
                "stdout": "",
                "stderr": f"Интерпретатор {config['cmd'][0]} не найден. Убедитесь, что он установлен.",
                "exit_code": 1,
            }
        except Exception as e:
            return {
                "stdout": "",
                "stderr": f"Ошибка выполнения: {str(e)}",
                "exit_code": 1,
            }
        finally:
            try:
                os.unlink(temp_path)
            except OSError:
                pass


executor = CodeExecutor()
