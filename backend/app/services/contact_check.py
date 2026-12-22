"""Free-text check: contact details are not allowed in public text or messages.

Admin review stays the backup. This check catches the common patterns early.
"""

import re

from app.core.errors import AppError

_DIGITS_TRANSLATION = str.maketrans(
    "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹",
    "01234567890123456789",
)

_PHONE_MOBILE = re.compile(r"01[0125]\d{8}")
_PHONE_LONG = re.compile(r"\d{10,}")
_EMAIL = re.compile(r"[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+")
_LINK_WORDS = ("http://", "https://", "www.", "t.me/", "wa.me/", "bit.ly/")
_LINK_DOMAIN = re.compile(r"\b[a-z0-9-]+\.(?:com|net|org|eg|io|info|co)\b")
_CHAT_WORDS = ("whatsapp", "telegram", "whats", "وا تساب", "واتساب", "واتس اب", "وتساب")
_LATIN_DIGITS = re.compile(r"[0-9]")


def normalize_text(text: str) -> str:
    return text.translate(_DIGITS_TRANSLATION).lower()


def _compact_digits(text: str) -> str:
    """Join digits that are split by spaces or symbols: '0100 123-4567' -> '01001234567'."""
    normalized = normalize_text(text)
    return re.sub(r"[^0-9a-z]", "", normalized)


def contains_contact_details(text: str) -> bool:
    normalized = normalize_text(text)
    compact = _compact_digits(text)

    if _PHONE_MOBILE.search(compact) or _PHONE_LONG.search(compact):
        return True
    if _EMAIL.search(normalized):
        return True
    if "@" in normalized:
        return True
    if any(word in normalized for word in _LINK_WORDS):
        return True
    if _LINK_DOMAIN.search(normalized):
        return True
    if any(word in compact for word in ("whatsapp", "telegram", "whats", "bitly")):
        return True
    for word in _CHAT_WORDS:
        if word in normalized or word.replace(" ", "") in compact:
            return True
    # A lone run of digits inside a word like "call01001234567now" is already covered
    # by the compact check above.
    if _LATIN_DIGITS.search(normalized) and _PHONE_LONG.search(compact):
        return True
    return False


def assert_no_contact_details(text: str, field: str) -> None:
    if contains_contact_details(text):
        raise AppError(
            "CONTACT_PATTERN",
            "Contact details are not allowed in text",
            422,
            details=[
                {
                    "field": field,
                    "message": "Remove phone numbers, emails, WhatsApp or links",
                    "type": "contact_pattern",
                }
            ],
        )
