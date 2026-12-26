# Accountable MVP: sajeev1003

My Week 1 Day 3 documents for the Accountable MVP, a sales CRM for one person running on their own computer: dashboard, organizations, contacts, deals and a drag-and-drop pipeline, on React + Vite and FastAPI + SQLite.

- `intent.md`: the intent, with ten success criteria
- `spec.md`: the requirements, the technical design and the visual design
- `plan.md`: eight build phases, the risks, and the tests that prove each requirement
- `REVIEW.md`: the review policy

The design is mockup 3, led by the pipeline flow, with mockup 2's follow-up line.

The first review found no Important issues, but fixing its findings and widening the tests turned up real problems: the backend's DNS rebinding check was bypassed through the frontend's proxy, failed changes didn't reload the screen, and search depended on the computer's language. Three review rounds took the tests from 741 to 817.

The full build is in my fork: https://github.com/sajeev1003/accountable