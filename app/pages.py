"""A narrow upload boundary. Browser exports a single, reviewed page as a PNG."""

import re
import struct
import zlib

from .domain import require

PNG = b"\x89PNG\r\n\x1a\n"
MAX_PAGE = 1_000_000
MAX_PIXELS = 4_000_000


def normalize_page(raw):
    """Accept non-interlaced 8-bit RGB(A) only, strip metadata, reject other data.

    No general image or document interpreter is needed on the API host.
    """
    require(0 < len(raw) <= MAX_PAGE and raw.startswith(PNG))
    data = bytearray()
    out = bytearray(PNG)
    cursor = len(PNG)
    while cursor + 12 <= len(raw):
        length, kind = struct.unpack(">I4s", raw[cursor : cursor + 8])
        end = cursor + 12 + length
        require(end <= len(raw))
        body = raw[cursor + 8 : end - 4]
        require(zlib.crc32(kind + body) == int.from_bytes(raw[end - 4 : end], "big"))
        if cursor == len(PNG):
            require(kind == b"IHDR" and len(body) == 13)
            w, h, bits, color, comp, flt, interlace = struct.unpack(">IIBBBBB", body)
            require(0 < w <= 4096 and 0 < h <= 4096 and w * h <= MAX_PIXELS)
            require(bits == 8 and color in (2, 6) and not (comp or flt or interlace))
            stride = 1 + w * (3 if color == 2 else 4)
            out.extend(raw[cursor:end])
        elif kind == b"IDAT":
            data.extend(body)
            out.extend(raw[cursor:end])
        elif kind == b"IEND":
            require(end == len(raw) and not body and data)
            inflater = zlib.decompressobj()
            try:
                decoded = inflater.decompress(data, h * stride + 1)
            except zlib.error:
                raise ValueError("Unreadable page") from None
            require(
                inflater.eof
                and not inflater.unused_data
                and not inflater.unconsumed_tail
            )
            require(
                len(decoded) == h * stride
                and all(step < 5 for step in decoded[::stride])
            )
            out.extend(raw[cursor:end])
            return bytes(out)
        else:
            require(
                kind
                in (
                    b"gAMA",
                    b"cHRM",
                    b"sRGB",
                    b"pHYs",
                    b"tEXt",
                    b"iTXt",
                    b"eXIf",
                    b"iCCP",
                    b"zTXt",
                    b"sBIT",
                )
            )
        cursor = end
    raise ValueError("Incomplete page")


FIELDS = {
    "title": "Exact title of this notice, if present.",
    "deadlines": "Copy complete source lines that give submission or application deadlines, including what each date is for and the year. One per line.",
    "amounts": "Exact fee or claim lines including currency, amount, purpose and conditions. One per line.",
    "requirements": "Copy every complete instruction listing required documents, preserving conditions, exceptions and negative instructions. One line per instruction.",
    "procedure": "Exact lines telling the reader where or how to submit, including any conditions. Skip repeated instructions.",
}
SCHEMA = {
    "type": "object",
    "properties": {k: {"type": "string", "description": d} for k, d in FIELDS.items()},
}


def cited_lines(payload):
    """Source annotations support visual inspection. They cannot establish OCR accuracy."""
    require(payload["status"] == "completed" and payload.get("type") == "extract")
    usage = payload["usage"]
    # Require the single submitted page to be accounted for. Some responses
    # omit success/failure subtotals. Reject inconsistent or boolean counts.
    for key in ("pages_total", "pages_processed"):
        require(type(usage.get(key)) is int and usage[key] == 1)
    for key, expected in (("pages_succeeded", 1), ("pages_failed", 0)):
        if key in usage:
            require(type(usage[key]) is int and usage[key] == expected)
    fields = payload["result"]
    require(fields.keys() <= FIELDS.keys())
    citations = []
    lines = []
    for field in FIELDS:
        value = fields.get(field)
        if value is None or value == "":
            continue
        require(isinstance(value, str) and len(value) <= 1500 and value.strip())
        require(
            not re.search(
                r"[\x00-\x09\x0b-\x1f\x7f\u200b\u2028-\u202e\u2066-\u2069]|<\s*(?:script|iframe|svg|html)\b",
                value,
                re.IGNORECASE,
            )
        )
        annotation = payload["annotations"].get(field)
        require(isinstance(annotation, dict))
        confidence = annotation.get("confidence")
        require(type(confidence) in (float, int) and 0 < confidence <= 1)
        sources = annotation.get("sources")
        require(isinstance(sources, list) and 1 <= len(sources) <= 32)
        for ref in sources:
            require(
                isinstance(ref, dict)
                and type(ref.get("page_num")) is int
                and ref["page_num"] == 1
            )
        citations.append(
            {
                "field": field,
                "page": 1,
                "confidence": round(confidence, 3),
                "text": value.strip(),
            }
        )
        lines.extend(line.strip() for line in value.splitlines() if line.strip())
    require(any(c["field"] != "title" for c in citations))
    return "\n".join(dict.fromkeys(lines)), citations
