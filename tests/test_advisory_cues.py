"""Review categories never grant authority, including on a clear model result."""

import pytest

from app.domain import claim_risk
from app.verification import deterministic_advisory, validate_prism_response


@pytest.mark.parametrize(
    "subject,body,promise,attachment",
    [
        ("Receipt attached", "Could you check my request?", False, True),
        ("Status", "I enclosed the form.", False, True),
        ("Status", "I have paid the full amount.", False, True),
        ("Status", "The fee has been paid.", False, True),
        ("Follow-up", "My photo ID is included with this email.", False, True),
        ("Travel", "The tickets are included with this message.", False, True),
        ("Query", "Is ID included in the price?", False, False),
        ("Form", "We will\nsend the form next month.", True, False),
        ("Update", "You will receive a refund.", True, False),
        ("Update", "The copy will be delivered.", True, False),
        ("Update", "I will pay at collection.", True, False),
        ("Payment", "Already paid. Approval guaranteed.", True, True),
        ("Approved", "Please see the enclosed report.", True, True),
        ("Receipt", "Should I attach a copy?", False, False),
        ("Request", "Could you let me know how to apply?", False, False),
    ],
)
def test_exact_review_categories(subject, body, promise, attachment):
    outcome = deterministic_advisory(subject, body)
    expected = promise or attachment
    assert outcome["requires_ack"] is expected
    assert claim_risk(subject, body) is expected
    assert outcome["advisory_only"] and not outcome["overrides_deterministic_checks"]
    for name, wanted in [("added_promise", promise), ("added_attachment", attachment)]:
        assert (outcome["checks"][name]["verdict"] == "warning") == wanted


def test_praise_still_needs_review_without_becoming_a_promise():
    response = deterministic_advisory("Follow-up", "I truly appreciate your expertise.")
    assert response["requires_ack"]
    assert response["checks"]["added_promise"]["verdict"] == "clear"
    assert response["checks"]["added_attachment"]["verdict"] == "clear"


def test_clean_questions_only_affect_the_advisory():
    for text in (
        "Could you check whether the application is approved?",
        "Has my payment been approved?",
        "There is no proof attached.",
    ):
        assert not deterministic_advisory("Question", text)["requires_ack"]
        assert claim_risk("Question", text)  # The server still requires human review.
    for text in (
        "My request is approved, can I come in?",
        "Is my request approved? The fees were paid.",
        "Attached. No receipt is attached.",
        "You approved the request. Could you confirm whether my leave was granted?",
        "Has my leave been approved? I promise to provide proof.",
        "I received the approved copy.",
    ):
        assert deterministic_advisory("Update", text)["requires_ack"]


def test_previously_reported_model_probabilities_remain_advisory():
    # Replay the two published score pairs, without reconstructing an unseen email.
    for promise, attachment, flagged in [
        (0.0248, 0.0235, False),
        (0.9766, 0.9717, True),
    ]:
        result = validate_prism_response(
            {
                "answers": {
                    "added_promise": {"type": "noul", "noul": promise},
                    "added_attachment": {"type": "noul", "noul": attachment},
                }
            }
        )
        assert result["requires_ack"] is flagged
        assert result["overrides_deterministic_checks"] is False


def test_payment_and_enclosure_questions_do_not_cover_an_added_claim():
    for plain in (
        "Has the deposit been paid?",
        "Please confirm whether my proof is enclosed.",
        "I did not attach the invoice.",
        "I have not enclosed the file.",
    ):
        assert not deterministic_advisory("Request", plain)["requires_ack"]
        for actual in ("The deposit has been paid.", "We have attached the file."):
            body = plain + " " + actual
            assert deterministic_advisory("Request", body)["requires_ack"]
            assert claim_risk("Request", body)
    assert claim_risk("Query", "Please confirm whether my proof is enclosed.")
