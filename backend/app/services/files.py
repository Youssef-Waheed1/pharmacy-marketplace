"""File rules: type check from magic bytes, size limit, metadata stripping for photos."""

from app.core.errors import AppError

MAX_FILE_BYTES = 5 * 1024 * 1024

PDF = "application/pdf"
JPEG = "image/jpeg"
PNG = "image/png"

PDF_EXT = ".pdf"
JPEG_EXT = ".jpg"
PNG_EXT = ".png"

DOCUMENT_TYPES = {PDF: PDF_EXT, JPEG: JPEG_EXT, PNG: PNG_EXT}
PHOTO_TYPES = {JPEG: JPEG_EXT, PNG: PNG_EXT}


def detect_content_type(data: bytes) -> str | None:
    if data.startswith(b"%PDF-"):
        return PDF
    if data.startswith(b"\xff\xd8\xff"):
        return JPEG
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return PNG
    return None


def validate_file(
    data: bytes,
    allowed_types: dict[str, str],
    max_bytes: int = MAX_FILE_BYTES,
) -> tuple[str, str]:
    """Return (content_type, extension) or raise an AppError. The client's file name is ignored."""
    if not data:
        raise AppError("INVALID_FILE", "File is empty", 400)
    if len(data) > max_bytes:
        raise AppError("FILE_TOO_LARGE", "File is larger than 5 MB", 413)
    content_type = detect_content_type(data)
    if content_type is None or content_type not in allowed_types:
        raise AppError("INVALID_FILE_TYPE", "File type is not allowed", 400)
    return content_type, allowed_types[content_type]


def strip_photo_metadata(data: bytes, content_type: str) -> bytes:
    """Remove metadata (GPS, camera info, text) from JPEG and PNG files."""
    if content_type == JPEG:
        return _strip_jpeg_metadata(data)
    if content_type == PNG:
        return _strip_png_metadata(data)
    raise AppError("INVALID_FILE_TYPE", "File type is not allowed", 400)


def _strip_jpeg_metadata(data: bytes) -> bytes:
    if not data.startswith(b"\xff\xd8"):
        raise AppError("INVALID_FILE", "Invalid JPEG file", 400)
    out = bytearray(b"\xff\xd8")
    index = 2
    length = len(data)
    while index < length:
        if data[index] != 0xFF:
            raise AppError("INVALID_FILE", "Invalid JPEG file", 400)
        # Skip fill bytes (0xFF) before the marker.
        while index < length and data[index] == 0xFF:
            index += 1
        if index >= length:
            raise AppError("INVALID_FILE", "Invalid JPEG file", 400)
        marker = data[index]
        index += 1
        if marker == 0xD9:  # End of image
            out.extend(b"\xff\xd9")
            return bytes(out)
        if marker == 0xDA:  # Start of scan: copy the rest as-is
            out.extend(b"\xff")
            out.append(marker)
            out.extend(data[index:])
            return bytes(out)
        if marker == 0x01 or 0xD0 <= marker <= 0xD7:  # No length field
            out.extend(b"\xff")
            out.append(marker)
            continue
        if index + 2 > length:
            raise AppError("INVALID_FILE", "Invalid JPEG file", 400)
        segment_length = int.from_bytes(data[index : index + 2], "big")
        if segment_length < 2 or index + segment_length > length:
            raise AppError("INVALID_FILE", "Invalid JPEG file", 400)
        segment = data[index : index + segment_length]
        index += segment_length
        is_app_or_comment = (0xE1 <= marker <= 0xEF) or marker == 0xFE or marker == 0xE0
        if not is_app_or_comment:
            out.extend(b"\xff")
            out.append(marker)
            out.extend(segment)
    raise AppError("INVALID_FILE", "Invalid JPEG file", 400)


_PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
_PNG_DROP_CHUNKS = {b"tEXt", b"iTXt", b"zTXt", b"eXIf", b"tIME"}


def _strip_png_metadata(data: bytes) -> bytes:
    if not data.startswith(_PNG_SIGNATURE):
        raise AppError("INVALID_FILE", "Invalid PNG file", 400)
    out = bytearray(_PNG_SIGNATURE)
    index = len(_PNG_SIGNATURE)
    length = len(data)
    while index < length:
        if index + 8 > length:
            raise AppError("INVALID_FILE", "Invalid PNG file", 400)
        chunk_length = int.from_bytes(data[index : index + 4], "big")
        chunk_type = data[index + 4 : index + 8]
        chunk_end = index + 12 + chunk_length
        if chunk_end > length:
            raise AppError("INVALID_FILE", "Invalid PNG file", 400)
        if chunk_type not in _PNG_DROP_CHUNKS:
            out.extend(data[index:chunk_end])
        index = chunk_end
        if chunk_type == b"IEND":
            return bytes(out)
    raise AppError("INVALID_FILE", "Invalid PNG file", 400)
