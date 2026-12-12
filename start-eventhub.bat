@echo off
setlocal EnableExtensions

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"
set "BACKEND_PYTHON=%BACKEND_DIR%\.venv\Scripts\python.exe"

if not exist "%BACKEND_PYTHON%" (
    echo [ERROR] Backend virtual environment not found at:
    echo         "%BACKEND_PYTHON%"
    echo Please complete the backend setup instructions in README.md first.
    pause
    exit /b 1
)

if not exist "%BACKEND_DIR%\.env" (
    echo [ERROR] Missing "%BACKEND_DIR%\.env".
    echo Copy backend\.env.example to backend\.env and configure a strong JWT_SECRET_KEY (min 32 bytes^).
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\node_modules" (
    echo [ERROR] Frontend dependencies not found in:
    echo         "%FRONTEND_DIR%\node_modules"
    echo Run "npm install" inside "%FRONTEND_DIR%" first.
    pause
    exit /b 1
)

echo Starting EventHub Backend (http://127.0.0.1:8000)...
start "EventHub Backend" /D "%BACKEND_DIR%" cmd /k .\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --reload --host 127.0.0.1 --port 8000

echo Starting EventHub Frontend (http://127.0.0.1:5173)...
start "EventHub Frontend" /D "%FRONTEND_DIR%" cmd /k npm run dev

echo.
echo Both EventHub servers have been launched in separate windows:
echo   Frontend UI : http://127.0.0.1:5173
echo   Backend API : http://127.0.0.1:8000
echo   API Docs    : http://127.0.0.1:8000/docs
echo.
endlocal
