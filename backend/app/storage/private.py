import uuid
from pathlib import Path

import httpx

from app.core.config import get_settings
from app.core.errors import AppError


class PrivateStorage:
    def __init__(self) -> None:
        settings = get_settings()
        self.storage_dir = Path(settings.storage_dir)
        self.supabase_url = settings.supabase_url.rstrip("/")
        self.supabase_service_key = settings.supabase_service_key
        self.supabase_bucket = settings.supabase_bucket
        self.use_supabase = bool(self.supabase_url and self.supabase_service_key)

    def save(self, namespace: str, data: bytes, extension: str) -> str:
        safe_namespace = namespace.strip("/").replace("..", "")
        filename = f"{uuid.uuid4().hex}{extension}"
        relative_path = f"{safe_namespace}/{filename}"
        if self.use_supabase:
            self._supabase_upload(relative_path, data)
        else:
            directory = self.storage_dir / safe_namespace
            directory.mkdir(parents=True, exist_ok=True)
            (directory / filename).write_bytes(data)
        return relative_path

    def read(self, relative_path: str) -> bytes:
        if self.use_supabase:
            return self._supabase_download(relative_path)
        path = self.storage_dir / relative_path
        if not path.is_file():
            raise AppError("FILE_NOT_FOUND", "File not found", 404)
        return path.read_bytes()

    def _supabase_upload(self, relative_path: str, data: bytes) -> None:
        # Best-effort content type from extension; Supabase stores whatever we send.
        content_type = _content_type_for(relative_path)
        url = f"{self.supabase_url}/storage/v1/object/{self.supabase_bucket}/{_encode_path(relative_path)}"
        headers = {
            "apikey": self.supabase_service_key,
            "Authorization": f"Bearer {self.supabase_service_key}",
            "Content-Type": content_type,
            "x-upsert": "false",
        }
        try:
            response = httpx.post(url, content=data, headers=headers, timeout=60.0)
        except httpx.HTTPError as exc:
            raise AppError("STORAGE_ERROR", "Storage upload failed", 502) from exc
        if response.status_code >= 400:
            raise AppError("STORAGE_ERROR", f"Storage upload failed: {response.text}", 502)

    def _supabase_download(self, relative_path: str) -> bytes:
        url = f"{self.supabase_url}/storage/v1/object/authenticated/{self.supabase_bucket}/{_encode_path(relative_path)}"
        headers = {
            "apikey": self.supabase_service_key,
            "Authorization": f"Bearer {self.supabase_service_key}",
        }
        try:
            response = httpx.get(url, headers=headers, timeout=60.0)
        except httpx.HTTPError as exc:
            raise AppError("STORAGE_ERROR", "Storage download failed", 502) from exc
        if response.status_code == 404:
            raise AppError("FILE_NOT_FOUND", "File not found", 404)
        if response.status_code >= 400:
            raise AppError("STORAGE_ERROR", f"Storage download failed: {response.text}", 502)
        return response.content


def get_storage() -> PrivateStorage:
    return PrivateStorage()


def _content_type_for(relative_path: str) -> str:
    lower = relative_path.lower()
    if lower.endswith(".pdf"):
        return "application/pdf"
    if lower.endswith(".jpg") or lower.endswith(".jpeg"):
        return "image/jpeg"
    if lower.endswith(".png"):
        return "image/png"
    return "application/octet-stream"


def _encode_path(relative_path: str) -> str:
    # Encode each path segment, keep slashes.
    return "/".join(_quote(segment) for segment in relative_path.split("/"))


def _quote(segment: str) -> str:
    from urllib.parse import quote

    return quote(segment, safe="")