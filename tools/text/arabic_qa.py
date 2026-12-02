"""Normalize searchable text while retaining visual-verification signals."""
import re
import unicodedata

HYBRID_NATIVE_CHAR_LIMIT = 500


def inspect_page(text, has_large_image=False):
    normalized = unicodedata.normalize("NFKC", text).replace("\u0640", "")
    reasons = []
    non_ws = len(re.sub(r"\s+", "", normalized))
    if non_ws < 35:
        reasons.append("sparse")
    elif has_large_image and non_ws < HYBRID_NATIVE_CHAR_LIMIT:
        reasons.append("hybrid-image")
    if re.search(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0c80-\u0cff\U00017000-\U00018aff\ufffd]", normalized):
        reasons.append("unexpected-script")
    if len(re.findall(r"\b(?:يف|نم|ىلع)\b", normalized)) >= 2:
        reasons.append("reversed-words")
    if re.search(r"ل\s+ا\S*\s+ل\s+ا", normalized):
        reasons.append("split-lam-alef")
    quality = "failed" if not normalized.strip() else "check" if reasons else "ok"
    return normalized.strip(), quality, reasons
