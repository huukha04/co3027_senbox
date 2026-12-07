# Chạy dự án SenBox

## Development

### 1. Tạo môi trường Python

Chạy từ thư mục gốc dự án, chỉ cần tạo `.venv` một lần.

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**Linux**

```bash
python3.12 -m venv .venv
source .venv/bin/activate
```

### 2. Cài dependencies

Từ thư mục gốc, khi `.venv` đã được kích hoạt:

```bash
python -m pip install -r backend/requirements.txt
cd frontend
npm ci
```

### 3. Cấu hình môi trường

Tạo file cấu hình nếu chưa có:

```powershell
if (!(Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }
if (!(Test-Path frontend\.env)) { Copy-Item frontend\.env.example frontend\.env }
```

Trong `backend/.env`, cấu hình PostgreSQL development. Trong `frontend/.env`,
đặt:

```env
VITE_API_URL=http://127.0.0.1:8000
```

### 4. Chạy ứng dụng

Mở hai terminal tại thư mục gốc dự án.

**Terminal 1 — backend**

```bash
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — frontend**

```bash
cd frontend
npm run dev
```

Website: <http://localhost:5173> · API docs: <http://127.0.0.1:8000/docs>

> Chỉ dùng database development; không kết nối database production khi phát triển.

## Production

Điền URL API vào `.env` ở thư mục gốc và thông tin database, secret, CORS vào
`backend/.env`. Sau đó chạy từ thư mục gốc trên host:

```bash
docker compose config -q
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

## Lệnh thường dùng

```bash
# Dừng ứng dụng
docker compose down

# Xem log
docker compose logs -f
```

Không dùng `docker compose down -v` nếu muốn giữ dữ liệu trong Docker volumes.
