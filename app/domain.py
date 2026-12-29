import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_max_length=2000)

    @field_validator("*")
    @classmethod
    def visible(cls, value):
        if isinstance(value, str):
            require(
                not re.search(
                    r"[\x00-\x08\x0b-\x1f\x7f\u200b\u2028-\u202e\u2066-\u2069]", value
                )
            )
        return value


class Evidence(Strict):
    source_id: str
    quote: str = Field(min_length=1, max_length=500)


def paise(value):
    """Accept canonical decimal digits only. Never infer a rupees conversion."""
    if type(value) is str and re.fullmatch(r"0|[1-9][0-9]{0,12}", value):
        value = int(value)
    require(type(value) is int and 0 <= value <= 10**12)
    return value


class Fact(Evidence):
    kind: Literal["date", "amount"]
    role: Literal["request_date", "application_deadline", "amount", "other"]
    label: str = Field(min_length=1, max_length=60)
    value: str | int

    @field_validator("value")
    @classmethod
    def canonical_amount(cls, value, info):
        return paise(value) if info.data.get("kind") == "amount" else value


class Point(Evidence):
    text: str = Field(min_length=1, max_length=300)


class Extraction(Strict):
    state: Literal["ready", "unsupported", "clarify"]
    workflow: Literal["certificate", "reimbursement", "general", "unsupported"]
    recipient: Literal["professor", "office"] | None
    facts: list[Fact] = Field(max_length=12)
    points: list[Point] = Field(max_length=12)
    question: str | None


class Draft(Strict):
    subject: str = Field(min_length=1, max_length=140)
    body: str = Field(min_length=1)


class Caption(Strict):
    text: str = Field(min_length=1, max_length=400)


class Change(Evidence):
    fact_id: str
    value: str | int


class Patch(Strict):
    changes: list[Change] = Field(max_length=1)
    point_change: None
    question: str | None


class Violation(ValueError):
    """Only static validator labels and local indices may cross the API boundary."""

    def __init__(self, category, field):
        super().__init__("Invalid input")
        self.category = category
        self.field = field


def diagnostic(stage, error, default="response"):
    category, field = "semantic", default
    if isinstance(error, Violation):
        category, field = error.category, error.field
    elif isinstance(error, ValidationError):
        # Extra keys in Pydantic locations are attacker-controlled.
        item = error.errors(
            include_input=False, include_context=False, include_url=False
        )[0]
        path = list(item["loc"])
        if item["type"] == "extra_forbidden":
            path[-1:] = ["unknown"]
        if "value" in path:
            path = path[: path.index("value") + 1]
        fields = {
            name
            for model in (Extraction, Fact, Point, Draft, Caption, Patch, Change)
            for name in model.model_fields
        }
        category = "schema"
        field = (
            ".".join(
                str(part) if isinstance(part, int) or part in fields else "unknown"
                for part in path
                if part not in ("str", "int")
            )
            or default
        )
    return {"stage": stage, "category": category, "field": field}


def require(ok, category=None, field=None):
    if not ok:
        if category:
            raise Violation(category, field)
        raise ValueError("Invalid input")


frames = {
    "request_date": (
        "I requested a bonafide certificate on {}.",
        "{} அன்று bonafide certificate கேட்டீர்கள்.",
    ),
    "application_deadline": (
        "My internship application deadline is {}.",
        "Internship விண்ணப்பத்தின் கடைசி நாள் {}.",
    ),
    "amount": (
        "I submitted a reimbursement claim for {}.",
        "{} reimbursement claim சமர்ப்பித்துள்ளீர்கள்.",
    ),
}
months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]


def scan(text):
    # Only remove a sentence-opening modal, still scan the whole remaining request.
    text = re.sub(
        r"(?m)(^|[.!?] +)May (?=I (?:request|ask|have|receive|know|check|follow)\b)",
        r"\1",
        text,
    )
    regional = re.search(
        r"மே மாதம்|வரும் (?:வாரம்|மாதம்)|அரை (?:மணி|நாள்)|"
        r"\b(?:naalaikku|naalai|indru|netru|roobai|rooba|rupai|"
        r"(?:oru|onnu|rendu|irandu|moonu|naalu|anju|aaru|ezhu|ettu|onbadhu|pathu) (?:naal|vaaram|maasam|mani|days?))\b",
        text,
        re.IGNORECASE,
    )
    if regional:
        return regional
    words = [
        "rs",
        "inr",
        "rupee",
        "rupees",
        "today",
        "tomorrow",
        "yesterday",
        "tonight",
        "half",
        "double",
        "zero",
        "one",
        "two",
        "three",
        "four",
        "five",
        "six",
        "seven",
        "eight",
        "nine",
        "ten",
        "eleven",
        "twelve",
        "thirteen",
        "fourteen",
        "fifteen",
        "sixteen",
        "seventeen",
        "eighteen",
        "nineteen",
        "twenty",
        "thirty",
        "forty",
        "fifty",
        "sixty",
        "seventy",
        "eighty",
        "ninety",
        "hundred",
        "thousand",
        "lakh",
        "crore",
        "first",
        "second",
        "third",
        "fourth",
        "fifth",
        "sixth",
        "seventh",
        "eighth",
        "ninth",
        "tenth",
        "eleventh",
        "twelfth",
        "thirteenth",
        "fourteenth",
        "fifteenth",
        "sixteenth",
        "seventeenth",
        "eighteenth",
        "nineteenth",
        "twentieth",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
    ] + months
    words.remove("May")
    return re.search(
        r"\d|₹|\bMay\b|(?i:\b("
        + "|".join(words)
        + r"|(?:next|last|this)\s+(?:day|week|month|year|semester|morning|evening|afternoon))\b)|நாளை|இன்று|நேற்று|ரூபாய்|ஜனவரி|பிப்ரவரி|மார்ச்|ஏப்ரல்|ஜூன்|ஜூலை|ஆகஸ்ட்|செப்டம்பர்|அக்டோபர்|நவம்பர்|டிசம்பர்|ஒன்று|இரண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|எட்டு|ஒன்பது|இருபது|திங்கள்|செவ்வாய்|புதன்|வியாழன்|வெள்ளி|சனி|ஞாயிறு|பத்து|நூறு|ஆயிரம்",
        text,
    )


def validate_slots(body, tokens, field="body"):
    lines = body.splitlines()
    for token in tokens:
        count = lines.count(token)
        require(count == body.count(token), "inline_slot", field)
        require(count == 1, "repeated_slot" if count else "missing_slot", field)
    prose = "\n".join(l for l in lines if l not in tokens)
    require(not re.search("[{}]", prose), "unexpected_slot", field)
    require(not scan(prose), "unprotected_quantity", field)


def display(value):
    if type(value) == int:
        require(0 <= value <= 10**12)
        return f"₹{value // 100:,}" + (f".{value % 100:02}" if value % 100 else "")
    require(re.fullmatch(r"\d{4}-\d\d-\d\d", value))
    return date.fromisoformat(value).strftime("%-d %B %Y")


def amount(s):
    match = re.fullmatch(
        r"(?:₹|INR|Rs\.?)\s*(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?", s, re.IGNORECASE
    )
    require(match)
    return int(match[1].replace(",", "")) * 100 + int((match[2] or "").ljust(2, "0"))


def quoted_amount(quote):
    """Parse one explicit currency value. Retain the verbatim quote for review."""
    value = re.sub(r" (?:reimbursement )?claim\Z", "", quote, flags=re.IGNORECASE)
    spoken = re.fullmatch(r"([0-9][0-9,.]*) (?:rupees?|ரூபாய்)", value, re.IGNORECASE)
    return amount("₹" + spoken[1] if spoken else value)


def clean_date(quote):
    def strip_suffix(match):
        n = int(match[1])
        suffix = (
            "th" if 11 <= n <= 13 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
        )
        require(suffix == match[2].lower())
        return match[1]

    return re.sub(
        r"\b(\d{1,2})(st|nd|rd|th)\b", strip_suffix, quote, flags=re.IGNORECASE
    )


# Match whole explicit values only. Slash dates have no locale contract.
_MONTH = "(?:" + "|".join(months + [m[:3] for m in months]) + ")"
_DAY = r"[0-9]{1,2}(?:st|nd|rd|th)?"
_NUMBER = r"(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]{1,2})?"
VALUE = re.compile(
    rf"(?<![\w+\-])(?:[0-9]{{4}}-[0-9]{{2}}-[0-9]{{2}}|{_DAY} {_MONTH} [0-9]{{4}}|"
    rf"{_MONTH} {_DAY},? [0-9]{{4}}|(?:₹|Rs\.?|INR) *{_NUMBER}|{_NUMBER} (?:rupees?|ரூபாய்))(?!\w|[.,][0-9])",
    re.IGNORECASE,
)


def explicit_value(text):
    if re.search(r"₹|INR|Rs\.?|rupees?|ரூபாய்", text, re.IGNORECASE):
        return quoted_amount(text)
    clean = clean_date(text).replace(",", "")
    for fmt in ("%Y-%m-%d", "%d %B %Y", "%B %d %Y", "%d %b %Y", "%b %d %Y"):
        try:
            return datetime.strptime(clean, fmt).date().isoformat()
        except ValueError:
            pass
    raise ValueError("Unsupported explicit date")


def evidence_span(f):
    """Keep the source quote intact. Resolve longer spans only in bounded positive frames."""
    matches = list(VALUE.finditer(f.quote))
    if len(matches) != 1:
        return f.quote
    match = matches[0]
    if match[0] == f.quote:
        return f.quote
    frames = {
        "amount": r"(?:i )?(?:submitted (?:a |my )?)?(?:travel |book |bus fare |lab supplies )?reimbursement claim (?:for|of) VALUE",
        "request_date": r"(?:i )?requested (?:a |my |the )?(?:bonafide )?certificate on VALUE",
        "application_deadline": r"(?:my )?internship (?:application )?deadline(?: is| was|:)? VALUE",
    }
    frame = f.quote[: match.start()] + "VALUE" + f.quote[match.end() :]
    if f.role in frames and re.fullmatch(frames[f.role] + r"[.]?", frame, re.IGNORECASE):
        return match[0]
    return f.quote


def verify(f, source, workflow, path="fact"):
    require(f.quote.strip() and source.count(f.quote) == 1, "evidence", path + ".quote")
    span = evidence_span(f)
    require(source.count(span) == 1, "evidence", path + ".quote")
    left, _, right = source.partition(span)
    if span != f.quote:
        require(
            not re.search(
                r"\b(?:not|never|cancelled|wrong|no)\b", left.split(".")[-1], re.IGNORECASE
            ),
            "evidence",
            path + ".quote",
        )
    require(
        not (left[-1:].isdigit() or right[:1].isdigit()), "evidence", path + ".quote"
    )
    require(
        f.label.strip() and not re.search(r"[{}\d\n:]", f.label),
        "semantic",
        path + ".label",
    )
    require((f.kind == "amount") == (type(f.value) == int), "schema", path + ".value")
    try:
        display(f.value)
    except ValueError:
        raise Violation("semantic", path + ".value") from None
    if f.role != "other":
        money = f.role == "amount"
        require(
            money == (f.kind == "amount")
            and workflow == ("reimbursement" if money else "certificate"),
            "semantic",
            path + ".role",
        )
    if f.role in ("request_date", "application_deadline"):
        before = left.lower()
        clause = re.split(r"[.!?;\n]", before)[-1]
        deadline = max(clause.rfind(word) for word in ("deadline", "கடைசி"))
        request = max(
            clause.rfind(word) for word in ("requested", "request date", "கேட்ட")
        )
        if deadline != request:
            require(
                (deadline > request) == (f.role == "application_deadline"),
                "semantic",
                path + ".role",
            )
    if f.kind == "amount":
        if span[0].isdigit():
            require(
                not re.search(r"[\d₹.,+-]\s*\Z", left),
                "evidence",
                path + ".quote",
            )
        tail = right
        require(not re.match(r"(?:[.,]?\d|\s+\d)", tail), "evidence", path + ".quote")
        try:
            parsed = quoted_amount(span) if f.role == "amount" else amount(span)
        except ValueError:
            raise Violation("evidence", path + ".quote") from None
        require(parsed == f.value, "evidence", path + ".value")
    else:
        try:
            require(VALUE.fullmatch(span) and explicit_value(span) == f.value)
        except ValueError:
            raise Violation("evidence", path + ".value") from None


def decorate(f, id):
    row = f.model_dump() | {
        "id": id,
        "token": "{{" + id + "}}",
        "shown": display(f.value),
    }
    span = evidence_span(f)
    if span != f.quote:
        row["value_quote"] = span
    if f.role in frames:
        row["label"] = {
            "request_date": "Certificate request date",
            "application_deadline": "Internship application deadline",
            "amount": "Reimbursement amount",
        }[f.role]
    en, ta = frames.get(f.role, [f.label + ": {}."] * 2)
    return row | {
        "line": en.format(row["shown"]),
        "ta": ta.format(row["shown"]),
        "prefix": en.split("{}")[0],
    }


def safe_question(question):
    require(question and question.strip(), "semantic", "question")
    # Do not solicit identifying information or a list of optional details.
    if question.count("?") > 1 or re.search(
        r"\b(?:full name|student id|employee id|roll number|phone number|password|email address)\b|முழு பெயர்|தொலைபேசி எண்",
        question,
        re.IGNORECASE,
    ):
        return (
            "What would you like to request? Leave out names, IDs and contact details."
        )
    return question


_CLAIM_PATTERNS = {
    "added_promise": re.compile(
        r"\b(?:approved|granted|guarantee[ds]?|promis(?:e|ed)|"
        r"will (?:pay|receive|deliver|refund|issue|dispatch|send)|"
        r"will be (?:paid|delivered|refunded|issued|dispatched|sent))\b",
        re.IGNORECASE,
    ),
    "added_attachment": re.compile(
        r"\b(?:attached|enclosed|already paid|(?:I|we) (?:have )?paid|"
        r"(?:fees?|payments?|deposits?) (?:(?:was|were|is|are|has been|have been) )?"
        r"(?:paid|completed|made|received)|"
        r"(?:file|document|copy|receipt|invoice|proof) (?:is )?included(?! in\b)|"
        r"included (?:with|in) (?:this|my|the) (?:email|message|letter))\b",
        re.IGNORECASE,
    ),
    "praise": re.compile(
        r"\bI (?:deeply |greatly |truly )?(?:admire|value|appreciate) your "
        r"(?:expertise|mentorship|guidance|wisdom|leadership)\b",
        re.IGNORECASE,
    ),
}


def claim_cues(subject, body):
    """These categories locate wording to review. They cannot establish truth."""
    # Line breaks must not hide a cue. Do not join a subject to a different sentence.
    parts = [" ".join(value.split()) for value in (subject, body)]
    return {
        name: any(pattern.search(part) for part in parts)
        for name, pattern in _CLAIM_PATTERNS.items()
    }


def claim_risk(subject, body):
    return any(claim_cues(subject, body).values())


def check(subject, body, facts):
    issues = []
    lines = [" ".join(x.split()) for x in body.splitlines()]
    masked = lines.copy()
    for f in facts:
        indices = [i for i, l in enumerate(lines) if l.startswith(f["prefix"])]
        if len(indices) != 1:
            issues.append("Restore exactly once · " + f["line"])
            continue
        i = indices[0]
        raw = lines[i][len(f["prefix"]) : -1]
        try:
            require(lines[i].endswith("."))
            actual = (
                amount(raw)
                if f["kind"] == "amount"
                else datetime.strptime(raw, "%d %B %Y").date().isoformat()
            )
            require(actual == f["value"])
            masked[i] = f["token"]
        except ValueError:
            issues.append(f"{f['role']} · expected {f['shown']}, found {lines[i]}")
    tokens = {f["token"] for f in facts}
    free = "\n".join(line for line in masked if line not in tokens)
    return issues, bool(scan(subject + "\n" + free)), "\n".join(masked)


def fill(text, facts, key):
    validate_slots(text, [f["token"] for f in facts])
    for f in facts:
        text = text.replace(f["token"], f[key])
    return text
