import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from app.db import Base, Family, Person, Relationship

@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()

def test_member_create_edit_delete(db):
    family = Family(name="Example")
    db.add(family)
    db.flush()
    person = Person(family_id=family.id, name="Alex")
    db.add(person)
    db.commit()
    person_id = person.id
    person.name = "Alex Morgan"
    db.commit()
    assert db.get(Person, person_id).name == "Alex Morgan"
    db.delete(person)
    db.commit()
    assert db.get(Person, person_id) is None

def test_members_are_scoped_to_family(db):
    first, second = Family(name="One"), Family(name="Two")
    db.add_all([first, second])
    db.flush()
    db.add_all([Person(family_id=first.id, name="Alex"),
                Person(family_id=second.id, name="Sam")])
    db.commit()
    names = list(db.scalars(select(Person.name).where(Person.family_id == first.id)))
    assert names == ["Alex"]

def test_relationship_links_people(db):
    family = Family(name="Example")
    db.add(family)
    db.flush()
    parent, child = Person(family_id=family.id, name="Parent"), Person(family_id=family.id, name="Child")
    db.add_all([parent, child])
    db.flush()
    db.add(Relationship(source_id=parent.id, target_id=child.id, kind="parent"))
    db.commit()
    link = db.scalars(select(Relationship)).one()
    assert (link.source_id, link.target_id, link.kind) == (parent.id, child.id, "parent")
