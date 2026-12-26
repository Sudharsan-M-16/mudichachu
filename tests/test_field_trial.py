"""Only fictional responses. These tests are not usability evidence."""

import io
import json

import pytest

from eval.field_trial import HEADER, summarize


def records(*rows):
    return io.StringIO(HEADER + "\n" + "\n".join(rows))


def test_no_students_and_small_cohorts_stay_unreported():
    assert summarize(records()) == {"consenting_trials": 0, "report": "pending"}
    sparse = summarize(records("P01,yes,yes,yes,yes,9,51,0,4,na,yes,none"))
    assert sparse == {"consenting_trials": 1, "report": "pending"}


def test_status_keeps_failure_assistance_and_missing_translation_ratings_separate():
    data = summarize(
        records(
            "P01,yes,yes,yes,yes,9,51,0,4,na,yes,none",
            "P02,yes,no,no,no,15,303,2,1,1,no,review",
            "P03,yes,unsure,yes,yes,18,85,1,2,3,unsure,office",
        )
    )
    assert data["consenting_trials"] == 3
    assert data["completed"] == 2 and data["unassisted_completions"] == 1
    assert data["noticed_wrong_date"] == 2
    assert data["completed_seconds_median"] == 68
    assert data["explanation"]["rated"] == 2 and data["explanation"]["median"] == 2
    assert data["reuse"]["no"] == 1 and data["reuse"]["unsure"] == 1
    assert "P0" not in json.dumps(data)


def test_refuse_unconsented_duplicate_or_identifying_rows_without_echoing_data():
    row = "P01,yes,yes,no,no,12,80,1,4,2,no,office"
    for args in [
        (row, row),
        (row.replace("P01", "personal"),),
        (row.replace(",yes,", ",no,", 1),),
        (row.replace("office", "personal"),),
        (row.replace("80", "-1"),),
        (row.replace(",4,", ",6,"),),
    ]:
        with pytest.raises(ValueError) as error:
            summarize(records(*args))
        assert "personal" not in str(error.value)
