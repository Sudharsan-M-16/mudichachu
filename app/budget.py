"""Optional additional reservation for a single visitor. No default prices or grant."""

import hashlib
import time
from dataclasses import dataclass

from .provider import Unavailable

LIMITS = {
    "stt": 2,
    "llm": 5,
    "tts": 2,
    "page": 1,
    "prism": 2,
    "translate": 2,
    "dictate": 1,
}


@dataclass(frozen=True)
class Budget:
    client: object
    table: str
    visitor_id: str
    maximum_cost: dict[str, int]

    def reserve(self, kind):
        """Use integer credit subunits. Only an existing, unblocked global row can pay."""
        # The visitor ceiling charges the full job at submission. The operator
        # ledger still limits every status/result read to submitted pages.
        document_read = kind in {"poll", "result"}
        if document_read:
            kind = "page"
        cost = self.maximum_cost.get(kind)
        if (
            kind not in LIMITS
            or type(cost) is not int
            or cost <= 0
            or not self.visitor_id
        ):
            raise Unavailable("No allowance. Use a sample.")
        if document_read:
            return
        visitor = hashlib.sha256(self.visitor_id.encode()).hexdigest()
        total = {
            "TableName": self.table,
            "Key": {"id": {"S": "global"}},
            "ConditionExpression": "#remaining >= :cost AND #blocked = :no",
            "UpdateExpression": "SET #remaining = #remaining - :cost",
            "ExpressionAttributeNames": {
                "#remaining": "remaining",
                "#blocked": "blocked",
            },
            "ExpressionAttributeValues": {
                ":cost": {"N": str(cost)},
                ":no": {"BOOL": False},
            },
        }
        counter = {
            "TableName": self.table,
            "Key": {"id": {"S": f"{visitor}/{kind}"}},
            "ConditionExpression": "attribute_not_exists(#calls) OR #calls < :cap",
            "UpdateExpression": "SET #expiry = :expiry ADD #calls :one",
            "ExpressionAttributeNames": {"#calls": "attempts", "#expiry": "expires"},
            "ExpressionAttributeValues": {
                ":cap": {"N": str(LIMITS[kind])},
                ":one": {"N": "1"},
                ":expiry": {"N": str(int(time.time()) + 3600)},
            },
        }
        try:
            self.client.transact_write_items(
                TransactItems=[{"Update": total}, {"Update": counter}]
            )
        except Exception:  # noqa: BLE001 - fail closed without leaking account data
            # A lost acknowledgement can mean a committed debit. Never retry or refund.
            raise Unavailable("Allowance unavailable. Use a sample.") from None
