"""Sample data for a small B2B software seller (R46 to R48).

Everything is fixed, and every date is worked out from today(), so a reset always shows
the past 12 months, deals closing soon and follow-ups due soon and overdue.

Run `python -m backend.seed` (or `npm run seed`) to wipe the database and reseed it.
"""

from __future__ import annotations

import calendar
import os
import sys
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, delete, insert, table

from . import config
from .db import activities, contacts, deals, make_engine, migrate, organizations
from .rules import OPEN_STAGES, USUAL_PROBABILITY, stage_change_text

# --- Organizations: name, website, industry, notes ---------------------------------------

ORGANIZATIONS = [
    (
        "Northwind Logistics",
        "https://northwindlogistics.com",
        "Logistics",
        "Regional 3PL with six warehouses. Long-standing customer since the first analytics release.",
    ),
    (
        "Brightline Health",
        "https://brightlinehealth.com",
        "Healthcare",
        "Network of 40 outpatient clinics. Buying committee includes IT, finance and clinical ops.",
    ),
    (
        "Kestrel Manufacturing",
        "https://kestrelmfg.com",
        "Manufacturing",
        "Precision parts maker with two plants. Very hands-on plant managers.",
    ),
    (
        "Harbor & Finch Capital",
        "https://harborfinch.com",
        "Financial services",
        "Mid-sized asset manager. Security reviews take about six weeks.",
    ),
    (
        "Lumen Retail Group",
        "https://lumenretail.com",
        "Retail",
        "Home goods retailer, 120 stores. Merchandising team is the main user.",
    ),
    (
        "Cobalt Ridge Energy",
        "https://cobaltridge.energy",
        "Energy",
        "Solar and storage installer with a large field service team.",
    ),
    (
        "Meridian Learning",
        "https://meridianlearning.org",
        "Education",
        "Online learning provider for community colleges.",
    ),
    (
        "Arcadia Software",
        "https://arcadiasoft.io",
        "Software",
        "Vertical SaaS company embedding our analytics in their product.",
    ),
    (
        "Pinecrest Medical Partners",
        "https://pinecrestmedical.com",
        "Healthcare",
        "Physician group with eight locations. Cautious buyers, but loyal.",
    ),
    (
        "Tidewater Freight",
        "https://tidewaterfreight.com",
        "Logistics",
        "Trucking company, 300 vehicles. Prefers short contracts.",
    ),
    (
        "Oakhurst Advisory",
        "https://oakhurstadvisory.com",
        "Professional services",
        "Consulting firm. Partners decide budgets at a monthly meeting.",
    ),
    ("Silverline Media", "https://silverlinemedia.co", "Media", "Digital publisher with a growing ad sales team."),
    (
        "Granite State Credit Union",
        "https://granitestatecu.org",
        "Financial services",
        "Credit union with 22 branches. Board approves anything over $50,000.",
    ),
    ("Fieldstone Foods", "https://fieldstonefoods.com", "Retail", "Regional grocery chain, 40 stores."),
    ("Vantage Hotels", "https://vantagehotels.com", "Hospitality", "Boutique hotel group, 14 properties."),
    (
        "Redwood County Services",
        "https://redwoodcountyservices.org",
        "Public sector",
        "County government. Buys through an annual tender.",
    ),
    (
        "Quarry Lane Engineering",
        "https://quarrylane.com",
        "Manufacturing",
        "Engineering and fabrication firm. Procurement asks for references.",
    ),
    (
        "Bluebird Analytics",
        "https://bluebirdanalytics.io",
        "Software",
        "Analytics consultancy that resells our platform.",
    ),
    ("Summit Ridge Academy", "https://summitridge.edu", "Education", "Private school group with three campuses."),
    (
        "Copperleaf Insurance",
        "https://copperleafinsurance.com",
        "Financial services",
        "Specialty insurer. Underwriting and claims teams both interested.",
    ),
]

# --- Contacts: three per organization, in the same order ---------------------------------
# first name, last name, job title, status

CONTACTS = [
    # Northwind Logistics
    ("Maya", "Okafor", "VP Operations", "customer"),
    ("Daniel", "Brooks", "Warehouse Systems Manager", "customer"),
    ("Priya", "Raman", "Finance Director", "qualified"),
    # Brightline Health
    ("Elena", "Vasquez", "Chief Information Officer", "customer"),
    ("Marcus", "Hale", "Director of Clinical Operations", "customer"),
    ("Sophie", "Lindqvist", "Procurement Lead", "qualified"),
    # Kestrel Manufacturing
    ("Tom", "Gallagher", "Plant Manager", "qualified"),
    ("Aisha", "Bello", "Supply Chain Director", "customer"),
    ("Ryan", "Mercer", "Energy Manager", "lead"),
    # Harbor & Finch Capital
    ("Catherine", "Doyle", "Chief Compliance Officer", "customer"),
    ("James", "Whitaker", "Head of Risk", "qualified"),
    ("Nina", "Patel", "IT Security Manager", "lead"),
    # Lumen Retail Group
    ("Oliver", "Grant", "VP Merchandising", "qualified"),
    ("Hannah", "Cho", "Director of Planning", "customer"),
    ("Luis", "Ortega", "Store Operations Manager", "lead"),
    # Cobalt Ridge Energy
    ("Grace", "Adeyemi", "Head of Sustainability", "lead"),
    ("Peter", "Novak", "CFO", "lead"),
    ("Isabel", "Moreno", "Field Service Director", "qualified"),
    # Meridian Learning
    ("Kevin", "Osei", "Director of Analytics", "lead"),
    ("Laura", "Fischer", "Admissions Manager", "lead"),
    ("Samuel", "Reyes", "CTO", "lead"),
    # Arcadia Software
    ("Rachel", "Kim", "CTO", "customer"),
    ("Ben", "Archer", "Product Manager", "customer"),
    ("Zoe", "Hamilton", "VP Engineering", "qualified"),
    # Pinecrest Medical Partners
    ("Robert", "Chen", "Practice Administrator", "customer"),
    ("Fatima", "Haddad", "Director of Patient Services", "qualified"),
    ("Greg", "Sullivan", "IT Manager", "lead"),
    # Tidewater Freight
    ("Anna", "Kowalski", "Fleet Operations Manager", "customer"),
    ("Chris", "Dunn", "Customs Manager", "lead"),
    ("Tariq", "Hussein", "General Manager", "qualified"),
    # Oakhurst Advisory
    ("Megan", "Price", "Managing Partner", "lead"),
    ("David", "Lowe", "Operations Director", "lead"),
    ("Julia", "Santos", "Partner", "qualified"),
    # Silverline Media
    ("Ethan", "Wright", "VP Ad Sales", "lead"),
    ("Chloe", "Martin", "Head of Content Operations", "lead"),
    ("Victor", "Ivanov", "Finance Manager", "lead"),
    # Granite State Credit Union
    ("Linda", "Murphy", "SVP Member Experience", "qualified"),
    ("Paul", "Bennett", "Branch Network Director", "customer"),
    ("Kara", "Nguyen", "Lending Manager", "lead"),
    # Fieldstone Foods
    ("Sean", "O'Brien", "Director of IT", "customer"),
    ("Olivia", "Park", "VP Store Operations", "qualified"),
    ("Mark", "Jensen", "Supply Chain Manager", "lead"),
    # Vantage Hotels
    ("Amelia", "Ross", "Revenue Director", "customer"),
    ("Hugo", "Laurent", "Guest Experience Manager", "qualified"),
    ("Ines", "Duarte", "Spa Operations Lead", "lead"),
    # Redwood County Services
    ("Michael", "Torres", "Chief Digital Officer", "lead"),
    ("Janet", "Fowler", "Budget Office Manager", "lead"),
    ("Andre", "Williams", "Permits Program Lead", "lead"),
    # Quarry Lane Engineering
    ("Steven", "Clarke", "Maintenance Manager", "lead"),
    ("Rosa", "Delgado", "Quality Director", "qualified"),
    ("Neil", "Foster", "Procurement Manager", "lead"),
    # Bluebird Analytics
    ("Lena", "Hoffman", "Founder and CEO", "qualified"),
    ("Jordan", "Blake", "Partnerships Manager", "customer"),
    ("Omar", "Saleh", "Lead Engineer", "lead"),
    # Summit Ridge Academy
    ("Claire", "Bishop", "Head of Academics", "qualified"),
    ("Simon", "Turner", "Librarian", "lead"),
    ("Erin", "Walsh", "Business Manager", "lead"),
    # Copperleaf Insurance
    ("Natalie", "Rhodes", "VP Underwriting", "qualified"),
    ("Harry", "Coleman", "Director of Agency Sales", "customer"),
    ("Mei", "Tanaka", "Claims Operations Manager", "customer"),
]

# --- Deals --------------------------------------------------------------------------------
# Open deals: name, org index, contact slot (0 to 2) or None, stage, value, days from today
# to the expected close date (negative means late), days ago the deal moved to its stage.

OPEN_DEALS = [
    ("Campus analytics pilot", 6, 0, "new", 18000, 60, 0),
    ("Content ops platform", 11, 1, "new", 42000, 75, 0),
    ("Permits portal", 15, 2, "new", 96000, 88, 0),
    ("Store analytics, 40 sites", 13, 1, "new", 64000, 45, 0),
    ("Student success suite", 18, 0, "new", 22500, -6, 0),
    ("Shop floor reporting", 2, 0, "qualified", 85000, 30, 12),
    ("Guest feedback analytics", 14, 1, "qualified", 37000, 52, 6),
    ("Claims dashboard", 19, 0, "qualified", 120000, 40, 21),
    ("Partner portal", 10, 2, "qualified", 15000, -12, 34),
    ("Embedded reporting OEM", 17, 0, "qualified", 210000, 80, 9),
    ("200-seat Analytics renewal", 0, 0, "proposal", 148000, 21, 8),
    ("Patient intake automation", 8, 1, "proposal", 76000, 35, 15),
    ("Member insights", 12, 0, "proposal", 54000, -4, 27),
    ("Fleet visibility add-on", 9, 2, "proposal", 28500, 14, 4),
    ("Loyalty analytics", 4, 0, "proposal", 99000, 60, 18),
    ("Enterprise license, 3 years", 1, 0, "negotiation", 245000, 10, 5),
    ("Risk reporting suite", 3, 1, "negotiation", 132000, 18, 11),
    ("Data platform migration", 7, 0, "negotiation", 68000, -19, 31),
    ("Field service analytics", 5, 2, "negotiation", 47500, -9, 26),
    ("Quality dashboards", 16, 1, "negotiation", 33000, 7, 3),
]

# Closed deals: name, org index, contact slot, stage, value, months ago, day of month,
# stage it was in before closing.

CLOSED_DEALS = [
    ("Warehouse dashboards", 0, 1, "won", 56000, 0, 3, "negotiation"),
    ("Clinic rollout, phase 1", 1, 1, "won", 88000, 1, 14, "negotiation"),
    ("POS reporting connector", 13, 0, "won", 12000, 1, 27, "proposal"),
    ("Compliance reports", 3, 0, "won", 72000, 2, 9, "negotiation"),
    ("Scheduling analytics", 8, 0, "won", 41000, 3, 21, "negotiation"),
    ("Branch performance", 12, 1, "won", 36000, 4, 5, "proposal"),
    ("Usage analytics SDK", 7, 1, "won", 150000, 5, 18, "negotiation"),
    ("Route reporting", 9, 0, "won", 27000, 6, 11, "negotiation"),
    ("Supplier scorecards", 2, 1, "won", 64000, 7, 24, "negotiation"),
    ("Merchandising insights", 4, 1, "won", 118000, 8, 7, "negotiation"),
    ("Agent dashboards", 19, 1, "won", 45000, 9, 16, "proposal"),
    ("Revenue management reports", 14, 0, "won", 82000, 10, 2, "negotiation"),
    ("Analytics reseller agreement", 17, 1, "won", 9500, 11, 20, "negotiation"),
    ("Ad sales reporting", 11, 0, "lost", 38000, 0, 6, "proposal"),
    ("Admissions CRM add-on", 6, 1, "lost", 16000, 1, 8, "qualified"),
    ("Budget transparency site", 15, 1, "lost", 58000, 2, 19, "negotiation"),
    ("Library analytics", 18, 1, "lost", 7500, 3, 4, "new"),
    ("Client reporting", 10, 0, "lost", 24000, 4, 23, "proposal"),
    ("Emissions tracking", 5, 0, "lost", 175000, 5, 12, "negotiation"),
    ("Maintenance planning", 16, 0, "lost", 31000, 6, 28, "qualified"),
    ("Supply chain visibility", 13, 2, "lost", 52000, 7, 15, "proposal"),
    ("Spa booking integration", 14, 2, "lost", 6000, 8, 3, "new"),
    ("Loan pipeline reports", 12, 2, "lost", 44000, 9, 25, "negotiation"),
    ("Customs document tracking", 9, 1, "lost", 19000, 10, 13, "qualified"),
    ("Plant energy monitoring", 2, 2, "lost", 66000, 11, 9, "proposal"),
]

# --- Activities with follow-ups ------------------------------------------------------------
# type, org index, contact slot, deal name or None, description, days ago it happened,
# follow-up date in days from today.

FOLLOW_UPS = [
    # Overdue
    (
        "call",
        19,
        0,
        "Claims dashboard",
        "Walked through the claims dashboard demo with the underwriting leads. They want pricing for 60 seats.",
        9,
        -2,
    ),
    ("email", 12, 0, "Member insights", "Sent the revised proposal with the two-year option.", 12, -5),
    (
        "call",
        7,
        0,
        "Data platform migration",
        "Their CTO is worried about the cutover weekend. Agreed to send a migration plan.",
        15,
        -8,
    ),
    ("note", 10, 2, "Partner portal", "Budget sign-off moved to the next partner meeting.", 20, -11),
    ("email", 18, 0, "Student success suite", "Shared case studies from two other academies.", 18, -3),
    (
        "call",
        5,
        2,
        "Field service analytics",
        "Discussed the field team's offline needs. Need to confirm mobile support.",
        25,
        -14,
    ),
    # Upcoming
    ("email", 9, 2, "Fleet visibility add-on", "Followed up on the fleet add-on quote.", 1, 0),
    (
        "call",
        1,
        0,
        "Enterprise license, 3 years",
        "Legal has the master agreement. Final redlines expected this week.",
        2,
        1,
    ),
    ("email", 3, 1, "Risk reporting suite", "Sent the security questionnaire answers.", 1, 3),
    ("note", 0, 0, "200-seat Analytics renewal", "Renewal call went well. They may add the forecasting module.", 3, 5),
    ("call", 2, 0, "Shop floor reporting", "Plant manager wants a site visit before moving forward.", 4, 8),
    (
        "call",
        17,
        0,
        "Embedded reporting OEM",
        "Scoping call on embedded reporting. Need a technical deep dive with their engineers.",
        5,
        11,
    ),
    ("note", 16, 1, "Quality dashboards", "Procurement asked for references in manufacturing.", 2, 13),
]

# --- Everyday activities, generated in a fixed pattern from these templates ---------------

TEMPLATES = [
    ("call", "Intro call with {first}. They run reporting out of spreadsheets today and want a demo."),
    ("email", "Sent {first} the product overview and pricing sheet."),
    ("note", "Met {first} at the {industry} conference. Interested in dashboards for their ops team."),
    ("call", "Checked in with {first} on adoption. Usage is up across the team."),
    ("email", "Shared the onboarding checklist with {first}."),
    ("note", "{org} is reorganising its finance team. Wait a month before following up."),
    ("call", "Call with {first} about next quarter's budget."),
    ("email", "Emailed {first} a recap of the demo and next steps."),
    ("note", "{first} prefers email to calls."),
    ("call", "Discussed renewal timing with {first}. No concerns raised."),
    ("email", "Sent {first} the case study from a similar {industry} company."),
    ("note", "Support ticket resolved quickly. {first} was happy with the response."),
    ("call", "{first} asked about single sign-on and audit logs."),
    ("email", "Replied to {first}'s questions about data retention."),
    ("note", "{org} is hiring a new head of data. That could change the buying process."),
    ("call", "Quarterly review with {first}. They want more training for new hires."),
    ("email", "Sent the quarterly usage report to {first}."),
    ("note", "Lunch with {first}. Good relationship, open to a reference call."),
    ("call", "Talked pricing with {first}. They are comparing us with two other vendors."),
    ("email", "Invited {first} to the customer webinar."),
    ("call", "Left a voicemail for {first}."),
]

# Templates that read as a first contact (by index in TEMPLATES).
INTRO_TEMPLATES = {0, 1, 2, 18}

TOTAL_ACTIVITIES = 150

# Phone numbers use the 555-01xx range, which is set aside for fiction.
AREA_CODES = ["212", "312", "415", "617", "720", "206", "512", "404", "303", "619"]


# --- Building the rows ---------------------------------------------------------------------


def _month_date(today: date, months_ago: int, day: int) -> date:
    """A day in the month `months_ago` before today's, never after today."""
    year, month = today.year, today.month - months_ago
    while month < 1:
        month += 12
        year -= 1
    last = calendar.monthrange(year, month)[1]
    day = min(day, last)
    if months_ago == 0:
        day = min(day, today.day)
    return date(year, month, day)


def _at(day: date, hour: int, minute: int, now: datetime) -> datetime:
    return min(datetime.combine(day, time(hour, minute)), now)


def _domain(website: str) -> str:
    return website.split("//", 1)[-1]


def _contact_id(org_index: int, slot: int | None) -> int | None:
    return None if slot is None else org_index * 3 + slot + 1


def _organization_rows() -> list[dict]:
    return [
        {"id": i + 1, "name": name, "website": website, "industry": industry, "notes": notes}
        for i, (name, website, industry, notes) in enumerate(ORGANIZATIONS)
    ]


def _contact_rows(org_rows: list[dict]) -> list[dict]:
    rows = []
    for i, (first, last, title, status) in enumerate(CONTACTS):
        org = org_rows[i // 3]
        email_name = f"{first}.{last}".lower().replace("'", "")
        rows.append(
            {
                "id": i + 1,
                "first_name": first,
                "last_name": last,
                "email": f"{email_name}@{_domain(org['website'])}",
                "phone": f"+1 ({AREA_CODES[(i // 3) % len(AREA_CODES)]}) 555-01{i:02d}",
                "job_title": title,
                "organization_id": org["id"],
                "status": status,
            }
        )
    return rows


class _DealBuilder:
    """Collects deal rows, giving each its id and a place at the bottom of its column."""

    def __init__(self) -> None:
        self.rows: list[dict] = []
        self.stage_changes: list[dict] = []
        self._column_counts: dict[str, int] = {}

    def add(self, name: str, org_index: int, slot: int | None, stage: str, value: int, close_date: date) -> int:
        self._column_counts[stage] = self._column_counts.get(stage, 0) + 1
        deal_id = len(self.rows) + 1
        self.rows.append(
            {
                "id": deal_id,
                "name": name,
                "organization_id": org_index + 1,
                "contact_id": _contact_id(org_index, slot),
                "stage": stage,
                "value": value,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": close_date,
                "position": self._column_counts[stage] * 1000.0,
            }
        )
        return deal_id

    def moved(self, deal_id: int, from_stage: str, occurred_at: datetime) -> None:
        deal = self.rows[deal_id - 1]
        self.stage_changes.append(
            {
                "deal_id": deal_id,
                "contact_id": deal["contact_id"],
                "deal_name": deal["name"],
                "from_stage": from_stage,
                "to_stage": deal["stage"],
                "occurred_at": occurred_at,
            }
        )


def _deal_rows(today: date, now: datetime) -> _DealBuilder:
    built = _DealBuilder()
    for name, org_index, slot, stage, value, close_in, moved_ago in OPEN_DEALS:
        deal_id = built.add(name, org_index, slot, stage, value, today + timedelta(days=close_in))
        if stage != "new":
            previous = OPEN_STAGES[OPEN_STAGES.index(stage) - 1]
            built.moved(deal_id, previous, _at(today - timedelta(days=moved_ago), 11, 15, now))
    for name, org_index, slot, stage, value, months_ago, day, previous in CLOSED_DEALS:
        closed_on = _month_date(today, months_ago, day)
        deal_id = built.add(name, org_index, slot, stage, value, closed_on)
        built.moved(deal_id, previous, _at(closed_on, 16, 5, now))
    return built


def _activity(kind: str, description: str, occurred_at: datetime, contact_id: int | None, deal_id: int | None) -> dict:
    return {
        "type": kind,
        "description": description,
        "occurred_at": occurred_at,
        "contact_id": contact_id,
        "deal_id": deal_id,
        "deal_name": None,
        "from_stage": None,
        "to_stage": None,
        "follow_up_date": None,
        "follow_up_done": False,
    }


def _stage_change_activities(stage_changes: list[dict]) -> list[dict]:
    return [
        {
            **_activity(
                "stage_change",
                stage_change_text(change["from_stage"], change["to_stage"]),
                change["occurred_at"],
                change["contact_id"],
                change["deal_id"],
            ),
            "deal_name": change["deal_name"],
            "from_stage": change["from_stage"],
            "to_stage": change["to_stage"],
        }
        for change in stage_changes
    ]


def _follow_up_activities(deal_rows: list[dict], today: date, now: datetime) -> list[dict]:
    deals_by_name = {d["name"]: d for d in deal_rows}
    return [
        {
            **_activity(
                kind,
                text,
                _at(today - timedelta(days=days_ago), 10, 30 + days_ago, now),
                _contact_id(org_index, slot),
                deals_by_name[deal_name]["id"] if deal_name else None,
            ),
            "follow_up_date": today + timedelta(days=follow_in),
        }
        for kind, org_index, slot, deal_name, text, days_ago, follow_in in FOLLOW_UPS
    ]


def _template_for(i: int, contact: dict) -> tuple[str, str]:
    t = (i * 5) % len(TEMPLATES)
    # Introductions only make sense for people who aren't customers yet.
    while contact["status"] == "customer" and t in INTRO_TEMPLATES:
        t = (t + 1) % len(TEMPLATES)
    return TEMPLATES[t]


def _deal_in_play(contact_deals: list[dict], happened: date) -> int | None:
    """One of the contact's deals that was still in play on that day."""
    for d in contact_deals:
        if d["stage"] in OPEN_STAGES or d["close_date"] >= happened:
            return d["id"]
    return None


def _everyday_activities(
    count: int, org_rows: list[dict], contact_rows: list[dict], deal_rows: list[dict], today: date, now: datetime
) -> list[dict]:
    deals_by_contact: dict[int, list[dict]] = {}
    for d in deal_rows:
        if d["contact_id"] is not None:
            deals_by_contact.setdefault(d["contact_id"], []).append(d)

    rows = []
    for i in range(count):
        contact = contact_rows[(i * 13) % len(contact_rows)]
        org = org_rows[contact["organization_id"] - 1]
        kind, template = _template_for(i, contact)
        days_ago = 1 + (i * 113) % 360
        happened = today - timedelta(days=days_ago)
        row = _activity(
            kind,
            template.format(first=contact["first_name"], org=org["name"], industry=org["industry"].lower()),
            _at(happened, 9 + (i * 3) % 8, (i * 17) % 60, now),
            contact["id"],
            _deal_in_play(deals_by_contact.get(contact["id"], []), happened),
        )
        if i % 6 == 0 and days_ago > 10:
            row["follow_up_date"] = happened + timedelta(days=7)
            row["follow_up_done"] = True
        rows.append(row)
    return rows


def build(today: date, now: datetime) -> dict[str, list[dict]]:
    """Every sample row, with ids, for the given day."""
    org_rows = _organization_rows()
    contact_rows = _contact_rows(org_rows)
    deals = _deal_rows(today, now)

    activity_rows = _stage_change_activities(deals.stage_changes)
    activity_rows += _follow_up_activities(deals.rows, today, now)
    activity_rows += _everyday_activities(
        TOTAL_ACTIVITIES - len(activity_rows), org_rows, contact_rows, deals.rows, today, now
    )
    activity_rows.sort(key=lambda a: a["occurred_at"])
    for index, row in enumerate(activity_rows):
        row["id"] = index + 1

    return {
        "organizations": org_rows,
        "contacts": contact_rows,
        "deals": deals.rows,
        "activities": activity_rows,
    }


def wipe(conn: Connection) -> None:
    for t in (activities, deals, contacts, organizations):
        conn.execute(delete(t))
    # Start ids from 1 again after a full reset.
    if conn.dialect.name == "sqlite":
        conn.execute(delete(table("sqlite_sequence")))


def _continue_ids_after_the_sample_data(conn: Connection) -> None:
    """Postgres hands out ids from a counter the explicit ids above didn't move."""
    if conn.dialect.name != "postgresql":
        return
    for t in (organizations, contacts, deals, activities):
        conn.exec_driver_sql(f"SELECT setval(pg_get_serial_sequence('{t.name}', 'id'), (SELECT max(id) FROM {t.name}))")


def seed(engine: Engine) -> dict[str, int]:
    """Replace every row with the sample data. Returns the counts."""
    rows = build(config.today(), config.now())
    stamp = config.now()
    with engine.begin() as conn:
        wipe(conn)
        for t in (organizations, contacts, deals, activities):
            batch = [{**r, "created_at": stamp, "updated_at": stamp} for r in rows[t.name]]
            conn.execute(insert(t), batch)
        _continue_ids_after_the_sample_data(conn)
    return {name: len(batch) for name, batch in rows.items()}


def main() -> None:
    if os.environ.get("DATABASE_URL"):
        sys.exit(
            "Refusing to reseed: DATABASE_URL is set, and seeding wipes every record. It only resets the local file."
        )
    engine = make_engine()
    migrate(engine)
    counts = seed(engine)
    engine.dispose()
    summary = ", ".join(f"{n} {name}" for name, n in counts.items())
    print(f"Sample data loaded into {config.db_path()}: {summary}.")


if __name__ == "__main__":
    main()
