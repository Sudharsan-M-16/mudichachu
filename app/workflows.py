"""Shared academic and focused enterprise workflow templates (single-owner demo model)."""

WORKFLOW_CATALOG = [
    {
        "id": "academic-certificate",
        "category": "academic",
        "title": "Bonafide certificate follow-up",
        "recipient_label": "College office",
        "actor_role": "student",
        "approval_policy": "Explicit user review and manual send",
        "sample_request": "I requested a bonafide certificate on December 12, 2026. My internship application deadline is January 10, 2027. Please ask the office for an update.",
        "sample_notice": "Internship deadline: 12 January 2027\nBring original student ID to the Academic Office before 4 PM.",
        "sample_reply": "Bring your original student ID.\nSubmit the application form before 4 PM on 9 January 2027.",
    },
    {
        "id": "academic-recommendation",
        "category": "academic",
        "title": "Recommendation letter request",
        "recipient_label": "Professor",
        "actor_role": "student",
        "approval_policy": "Explicit user review; manual check of personal claims",
        "sample_request": "Ask my professor for a recommendation letter.",
        "sample_notice": "",
        "sample_reply": "Please share your course list and statement of purpose.",
    },
    {
        "id": "hr-leave-policy",
        "category": "hr",
        "title": "Leave policy clarification",
        "recipient_label": "HR desk",
        "actor_role": "employee",
        "approval_policy": "Demonstrated single-owner approval (no multi-tenant SSO/IAM)",
        "sample_request": "Ask HR to clarify whether I need a medical certificate for planned leave.",
        "sample_notice": "HR Circular: Submit leave form by 18 April 2032. Attach medical certificate for sick leave.",
        "sample_reply": "Submit the signed leave form before 18 April 2032.",
    },
    {
        "id": "finance-reimbursement",
        "category": "finance",
        "title": "Expense reimbursement follow-up",
        "recipient_label": "Finance team",
        "actor_role": "employee",
        "approval_policy": "Amount locked to confirmed INR evidence; user approves send",
        "sample_request": "Please follow up with the office about my submitted reimbursement claim for ₹2,450.",
        "sample_notice": "Finance Notice: Submit original travel receipt and invoice before 30 April 2032. Reimbursement cap ₹2,450.",
        "sample_reply": "Share the original travel receipt and voucher before we process the claim.",
    },
    {
        "id": "operations-approval",
        "category": "operations",
        "title": "Internal approval follow-up",
        "recipient_label": "Operations lead",
        "actor_role": "coordinator",
        "approval_policy": "No automatic escalation; user reviews every status request",
        "sample_request": "Ask the operations office for an update on our vendor onboarding approval.",
        "sample_notice": "Ops Checklist: Upload address proof and signed letter. Approval deadline: 22 May 2032.",
        "sample_reply": "Upload the signed letter before 22 May 2032 so we can review the request.",
    },
    {
        "id": "customer-unresolved",
        "category": "customer",
        "title": "Unresolved request reply-to-action",
        "recipient_label": "Support desk",
        "actor_role": "agent",
        "approval_policy": "Reply classified as advisory proposal; user accepts checklist",
        "sample_request": "Ask the support desk for a status update on the pending account correction.",
        "sample_notice": "",
        "sample_reply": "We need the signed letter and fee receipt before resolving the ticket.",
    },
    {
        "id": "project-dependency",
        "category": "project",
        "title": "Action dependency check-in",
        "recipient_label": "Project coordinator",
        "actor_role": "contributor",
        "approval_policy": "Explicit review before external communication",
        "sample_request": "Ask the coordinator whether the attendance sheet is required before the review meeting.",
        "sample_notice": "Review Brief: Submit attendance sheet before 5 June 2032.",
        "sample_reply": "Please send the updated attendance sheet before 5 June 2032.",
    },
]


def workflow_catalog(category: str = "") -> list[dict]:
    if not category:
        return WORKFLOW_CATALOG
    return [entry for entry in WORKFLOW_CATALOG if entry["category"] == category]
