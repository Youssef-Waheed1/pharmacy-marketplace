import pytest

from app.services.contact_check import contains_contact_details

FLAGGED_TEXTS = [
    "Call me on 01001234567",
    "Call me on 0100 123 4567",
    "Call me on 0100-123-4567",
    "Call me on 0100.123.4567",
    "Call me on (0100) 123/4567",
    "Call me on ٠١٠٠١٢٣٤٥٦٧",
    "Call me on ٠١٠٠ ١٢٣ ٤٥٦٧",
    "Call me on ٠١٠٠-١٢٣-٤٥٦٧",
    "Call me on +20 100 123 4567",
    "Call me on 02 23456789",
    "Email me at seller@example.com",
    "Email me at seller at example dot com @",
    "See https://example.com/listing",
    "Visit www.example.com",
    "Visit example.com",
    "Message me on WhatsApp",
    "Chat on wa.me/12345",
    "Talk on واتساب",
    "Join t.me/somechannel",
    "Use 1500000000 pounds of sales",
]


@pytest.mark.parametrize("text", FLAGGED_TEXTS)
def test_contact_patterns_are_detected(text: str) -> None:
    assert contains_contact_details(text) is True


SAFE_TEXTS = [
    "Community pharmacy in Nasr City with steady sales and a long lease.",
    "Price is 15000000 EGP for the whole business.",
    "The pharmacy is near the main square in Giza.",
    "Sales report for the last 12 months is ready for review.",
    "أبحث عن صيدلية في مدينة نصر، مساحة ١٢٠ متر.",
]


@pytest.mark.parametrize("text", SAFE_TEXTS)
def test_normal_text_is_not_flagged(text: str) -> None:
    assert contains_contact_details(text) is False
