"""Conservative comparisons of explicit source cues, never a translation score."""

import re

NEGATIONS = {
    "ta-IN": r"வேண்டா|இல்லை|வில்லை|கூடா|முடியா|மாட்ட|தேவையில்லை|ாதீ|ாமல்|க்காத|யாத",
    "hi-IN": r"नहीं|नही|बिना|(?:^|\s)(?:मत|न|ना)(?:\s|$)",
}

# Keep each family in order. The time may move before the noun in Tamil, but a
# photocopy must not replace an original, or a morning window become evening.
_DOCUMENT = re.compile(
    r"(?P<original>\boriginals?\b|அசல்|அசல[ைுா]|ஒரிஜினல்|மூலப்|असली|मूल(?!्य)|ओरिजिनल)"
    r"|(?P<copy>\b(?:photo)?cop(?:y|ies)\b|\bxerox\b|நகல்|நகல[ைுாி]|ஜெராக்ஸ்|"
    r"(?:छाया|प्रति)लिपि|छायाप्रति|फोटो\s*कॉपी|कॉपी|प्रति(?=\s|।|[.,]|$))"
    r"|(?P<signature>\bsign(?:ed|atures?)?\b|கையெழுத்|கையொப்ப|சைன்|हस्ताक्षर|साइन|दस्तख)",
    re.IGNORECASE,
)
_PERIOD = re.compile(
    r"(?P<morning>(?<![a-z])a\.?m\b|காலை|முற்பகல்|முன்பகல்|सुबह|पूर्वाह्न)"
    r"|(?P<evening>(?<![a-z])p\.?m\b|மாலை|மதியம்|பிற்பகல்|இரவு|दोपहर|शाम|रात|अपराह्न)",
    re.IGNORECASE,
)
# Ignore ordinary English "I am" and abbreviations without a clock value.
_TIME_PREFIX = re.compile(r"\d\s*$")


def document_cues(text):
    return tuple(m.lastgroup for m in _DOCUMENT.finditer(text))


# Compare the actors that are actually named. "Student ID" describes a
# document and can translate to "identity card" with no actor in the line.
# छात्रावास (hostel) and छात्रवृत्ति (scholarship) share the beginning
# of छात्र (student). Neither adds an actor to a translated instruction.
_ACTORS = re.compile(
    r"(?P<student>\bstudents?\b(?! (?:id|identity)\b)|மாணவ(?!ர்? அடையாள)|"
    r"छात्र(?!ावास|वृत्ति| पहचान)|विद्यार्थी(?! पहचान))"
    r"|(?P<office>\boffice\b|அலுவலக|कार्यालय|दफ़्तर|दफ्तर)",
    re.IGNORECASE,
)
_RELATIVES = re.compile(
    r"(?<![\u0900-\u097f\u0b80-\u0bff])(?:"
    r"(?P<sister>\bsisters?\b|அக்கா|தங்கை|சகோதரி|बहन|बहिन)"
    r"|(?P<brother>\bbrothers?\b|அண்ணன|தம்பி|சகோதரன்|சகோதரர்|भाई)"
    # माँ and मां name a parent. A verb such as माँगें (ask for) does not.
    r"|(?P<mother>\b(?:mother|mom|mum)\b|அம்மா|தாயார்|मा[ँं](?:जी)?(?![\u0900-\u0963])|माता)"
    r"|(?P<father>\b(?:father|dad)\b|அப்பா|தந்தை|पिता))",
    re.IGNORECASE,
)
_EN_ROUTE = re.compile(r"\b(from|to) (?:the |a |your )?$", re.IGNORECASE)
_FROM_ACTOR = re.compile(
    r"ரிடமிருந்து|த்திடமிருந்து|த்திலிருந்து|ியிடமிருந்து|(?:ों)?\s*से(?=\s|$)"
)
_TO_ACTOR = re.compile(
    r"ருக்கு|த்துக்கு|த்திற்கு|ிக்கு|ரிடம்|த்திடம்|ியிடம்|(?:ों)?\s*को(?=\s|$)"
)
_DUTY = re.compile(
    r"\s+(?:must|shall|should|needs? to|ha(?:s|ve) to|(?:is|are) required to)\b",
    re.IGNORECASE,
)
_DATIVE_DUTY = re.compile(
    r"(?:ना|नी|ने)\s+(?:है|हैं|होग[ाीे]|होंग[ेी]|चाहिए|पड़ेग[ाीे])|வேண்டும்"
)
_ASK_PARTY = re.compile(r"\bask\s+(?:(?:the|your|a)\s+)?$", re.IGNORECASE)


def _participants(text):
    # Word order alone doesn't identify the sender. Preserve explicit
    # 'from'/'to' and the corresponding case markers.
    roles = []
    for actor in _ACTORS.finditer(text):
        before = _EN_ROUTE.search(text[max(0, actor.start() - 18):actor.start()])
        suffix = text[actor.end():actor.end() + 24]
        direction = ""
        if before:
            direction = before[1].lower()
        elif _FROM_ACTOR.match(suffix):
            direction = "from"
        elif _TO_ACTOR.match(suffix):
            direction = "to"
        roles.append((actor.lastgroup, direction))
    if len(roles) == 2 and any(direction for _, direction in roles):
        return sorted(roles)
    return roles


def _same_participants(source, reading):
    original, proposed = _participants(source), _participants(reading)
    if original == proposed:
        return True
    if len(original) != 1 or len(proposed) != 1 or original[0][1]:
        return False
    if original[0][0] != proposed[0][0]:
        return False
    actor = _ACTORS.search(source)
    direction = proposed[0][1]
    if _DUTY.match(source, actor.end()):
        # Hindi को can mark either a recipient or the person obliged to act.
        return direction == "to" and bool(_DATIVE_DUTY.search(reading))
    if _ASK_PARTY.search(source[:actor.start()]) and re.match(
        r"\s+for\b", source[actor.end():], re.IGNORECASE
    ):
        # In Tamil a request addressed to the office can use அலுவலகத்திடம்.
        return direction == "from" or bool(re.search(r"கேட்க|கோர|पूछ|मा[ँं]ग", reading))
    return True


_AUTHORIZATION = re.compile(
    r"\bauthori[sz]ation\b|அனுமதி|அங்கீகார|அதிகாரமளி|अनुमति|प्राधिकरण|अधिकार पत्र",
    re.IGNORECASE,
)
_NUMBER = r"(?:__M\d+__|\d+)"
_PLACE = re.compile(
    rf"(?:(?P<window>\b(?:counter|window)\b|சாளரம்|கவுண்டர்|கவுன்டர்|काउंटर|खिड़की)"
    rf"|(?P<room>\broom\b|அறை|कमरा|कक्ष))\s*(?P<number>{_NUMBER})",
    re.IGNORECASE,
)
_MOVE = re.compile(
    rf"\bfrom (?:window|counter) ({_NUMBER}) to (?:window|counter) ({_NUMBER})",
    re.IGNORECASE,
)
_FROM = re.compile(r"^\s*[-–]?\s*(?:இலிருந்து|லிருந்து|இருந்து|से(?=\s|$))")
_TO = re.compile(r"^\s*[-–]?\s*(?:க்கு|ற்கு|இற்கு|(?:पर|को|में)(?=\s|।|[.,]|$))")

# An otherwise plausible translation can change what a fee covers, or
# attach a signature to the wrong document. Compare narrow, explicit terms.
_SERVICE = re.compile(
    r"(?P<library>\blibrary\b|நூலக|पुस्तकालय|लाइब्रेरी)"
    r"|(?P<exam>\bexam(?:ination)?s?\b|தேர்வ|பரீட்சை|परीक्षा)"
    r"|(?P<hostel>\bhostel\b|விடுதி|छात्रावास|हॉस्टल|होस्टल)"
    r"|(?P<lab>\b(?:lab|laboratory)\b|ஆய்வக|प्रयोगशाला|लैब)"
    r"|(?P<bus>\bbus\b|பேருந்த|பஸ்|(?<!\S)बस(?=$|\s|[।.,]))"
    r"|(?P<sports>\bsports?\b|விளையாட்ட|खेल)"
    r"|(?P<scholarship>\bscholarships?\b|உதவித்தொகை|छात्रवृत्ति)",
    re.IGNORECASE,
)
_PAPER = re.compile(
    r"(?P<form>\b(?:application )?forms?\b|\bapplications?\b|படிவ|விண்ணப்ப(?:ப்? படிவ)?|आवेदन(?: पत्र)?|फ़?ॉर्म)"
    r"|(?P<id>\b(?:id|identity)\b|அடையாள|आईडी|पहचान(?: पत्र)?)"
    r"|(?P<certificate>\bcertificates?\b|சான்றி|प्रमाण\s*पत्र)"
    r"|(?P<letter>\bletters?\b|கடித|(?<!\S)पत्र)"
    r"|(?P<receipt>\breceipts?\b|ரசீ|रसीद)"
    r"|(?P<invoice>\b(?:bills?|invoices?)\b|விலைப்பட்டிய|பில்|बिल|चालान)",
    re.IGNORECASE,
)
_OR = r"(?:or|या|अथवा|அல்லது)"
_JOIN = re.compile(
    rf"\s+(?:and|और|व|மற்றும்|{_OR})\s+|(?<=யும்)\s+|[,;&\n]",
    re.IGNORECASE,
)
_ALTERNATIVE = re.compile(rf"(?<!\S){_OR}(?=\s)", re.IGNORECASE)


def _sequence(pattern, text):
    return tuple(m.lastgroup for m in pattern.finditer(text))


def _requirements(text):
    """Bind modifiers within an explicit list. Copy can precede or follow its noun."""
    parts = _JOIN.split(text)
    named = [
        (name[0], document_cues(part))
        for part in parts
        if len(name := _sequence(_PAPER, part)) == 1
    ]
    return named if len(named) > 1 else []


def _alternatives(text):
    """Keep the document groups on each side of a choice, including mixed lists."""
    parts = _ALTERNATIVE.split(text)
    if len(parts) < 2:
        return ()
    groups = tuple(_sequence(_PAPER, part) or document_cues(part) for part in parts)
    return groups if sum(bool(group) for group in groups) > 1 else ()


def role_review(source, reading):
    """Visible cues only. Surviving digits alone do not preserve direction."""
    issues = []
    if _sequence(_SERVICE, source) != _sequence(_SERVICE, reading):
        issues.append("Service or fee type")
    papers = _sequence(_PAPER, source)
    reading_papers = _sequence(_PAPER, reading)
    # Complete omissions already get a separate warning per missing term.
    if len(papers) > 1 and document_cues(source) and reading_papers:
        left, right = _requirements(source), _requirements(reading)
        # If a clear list becomes ambiguous, matching document names alone
        # cannot show which one must be signed. Ask for a manual comparison.
        if papers != reading_papers or left != right:
            issues.append("Which document needs an original, copy or signature")
    if _alternatives(source) != _alternatives(reading):
        issues.append("Which documents are alternatives")
    if not _same_participants(source, reading):
        issues.append("Student or office")
    if [m.lastgroup for m in _RELATIVES.finditer(source)] != [
        m.lastgroup for m in _RELATIVES.finditer(reading)
    ]:
        issues.append("Family member")
    if bool(_AUTHORIZATION.search(source)) != bool(_AUTHORIZATION.search(reading)):
        issues.append("Authorization")

    def places(text):
        return [(bool(m["window"]), m["number"]) for m in _PLACE.finditer(text)]

    if places(source) != places(reading):
        issues.append("Counter or room")
    # A recognized English transfer requires explicit, adjacent from/to
    # markers on the same numbers. Unfamiliar constructions go to review.
    for move in _MOVE.finditer(source):
        stops = [m for m in _PLACE.finditer(reading) if m["window"]]
        if (
            [m["number"] for m in stops] != [move[1], move[2]]
            or not _FROM.match(reading[stops[0].end():])
            or not _TO.match(reading[stops[1].end():])
        ):
            issues.append("Direction of counter change")
            break
    return issues


def time_cues(text):
    return tuple(
        m.lastgroup
        for m in _PERIOD.finditer(text)
        if not m[0].isascii() or _TIME_PREFIX.search(text[: m.start()])
    )
