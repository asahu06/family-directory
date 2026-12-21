"""Seed fictional members into the only existing family for local practice."""
from datetime import date
from sqlalchemy import select
from app.db import Session, Family, Person, Relationship

samples = [
    ("Arthur Vale", "male", "1958-04-12"),
    ("Eleanor Vale", "female", "1960-09-23"),
    ("Daniel Vale", "male", "1983-02-16"),
    ("Maya Vale", "female", "1986-07-08"),
    ("Oliver Vale", "male", "2009-03-11"),
    ("Clara Vale", "female", "2012-11-05"),
    ("Henry Vale", "male", "1988-06-19"),
    ("Nora Vale", "female", "1991-01-30"),
]
with Session.begin() as db:
    families = list(db.scalars(select(Family)))
    if len(families) > 1:
        raise SystemExit("Multiple families exist; no records changed.")
    family = families[0] if families else Family(name="Vale Demo")
    if not families:
        db.add(family)
        db.flush()
    existing = {p.name: p for p in db.scalars(select(Person).where(Person.family_id == family.id))}
    people = {}
    for name, gender, birthday in samples:
        p = existing.get(name)
        if p is None:
            p = Person(family_id=family.id, name=name, gender=gender, birth_date=date.fromisoformat(birthday))
            db.add(p)
        people[name.split()[0]] = p
    db.flush()
    links = [("Arthur","Eleanor","spouse"), ("Arthur","Daniel","parent"),
             ("Eleanor","Daniel","parent"), ("Arthur","Henry","parent"),
             ("Eleanor","Henry","parent"), ("Daniel","Maya","spouse"),
             ("Daniel","Oliver","parent"), ("Maya","Oliver","parent"),
             ("Daniel","Clara","parent"), ("Maya","Clara","parent"),
             ("Henry","Nora","spouse")]
    for a,b,kind in links:
        source,target = people[a].id,people[b].id
        found = db.scalar(select(Relationship).where(Relationship.source_id==source,
                          Relationship.target_id==target, Relationship.kind==kind))
        if not found:
            db.add(Relationship(source_id=source,target_id=target,kind=kind))
    print(f"Demo records prepared in family {family.id}: {family.name}")
