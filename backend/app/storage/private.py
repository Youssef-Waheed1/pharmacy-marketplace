import uuid
from pathlib import Path

from app.core.config import BACKEND_DIR, get_settings
from app.core.errors import AppError


class PrivateStorage:
    """Files live outside any public folder. Only an authorized route can read them."""

    def __init__(self, root: Path) -> None:
        self.root = root.resolve()

    def save(self, namespace: str, data: bytes, extension: str) -> str:
        safe_namespace = namespace.strip("/").replace("..", "")
        filename = f"{uuid.uuid4().hex}{extension}"
        relative_path = f"{safe_namespace}/{filename}"
        target = (self.root / relative_path).resolve()
        if self.root not in target.parents:
            raise AppError("STORAGE_ERROR", "Could not store the file", 500)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return relative_path

    def read(self, relative_path: str) -> bytes:
        target = (self.root / relative_path).resolve()
        if self.root not in target.parents or not target.is_file():
            raise AppError("FILE_NOT_FOUND", "File not found", 404)
        return target.read_bytes()


def get_storage() -> PrivateStorage:
    configured = Path(get_settings().storage_dir)
    root = configured if configured.is_absolute() else BACKEND_DIR / configured
    return PrivateStorage(root)
