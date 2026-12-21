from datetime import date
from sqlalchemy import select
from app.db import Session, Family, Person, Relationship

with Session.begin() as db:
    family = db.scalar(select(Family).where(Family.name=="Testy"))
    if not family:
        raise SystemExit("Demo family Testy not found; no changes made.")
    members = {p.name:p for p in db.scalars(select(Person).where(Person.family_id==family.id))}
    if "Daniel Vale" not in members or "Maya Vale" not in members:
        raise SystemExit("Original Vale demo records missing; no changes made.")
    additions = [("Iris Vale","female","1985-05-14"),("Leo Vale","male","1982-08-20"),
                 ("Amelia Vale","female","2010-04-02"),("Noah Vale","male","2011-09-15"),
                 ("Rose Vale","female","1962-01-09"),("Victor Vale","male","1956-03-18"),
                 ("Alice Vale","female","1980-06-03"),("Peter Vale","male","1981-11-12"),("Leah Vale","female","1963-04-06"),("Ben Vale","male","1961-12-08"),
                 ("Ada Vale","female","1935-07-12"),("Samuel Vale","male","1933-02-04")]
    for name,gender,birth in additions:
        if name not in members:
            members[name]=Person(family_id=family.id,name=name,gender=gender,birth_date=date.fromisoformat(birth))
            db.add(members[name])
    db.flush()
    pairs = [("Ada Vale","Arthur Vale"),("Samuel Vale","Arthur Vale"),
             ("Ada Vale","Rose Vale"),("Samuel Vale","Rose Vale"),
             ("Ada Vale","Victor Vale"),("Samuel Vale","Victor Vale"),
             ("Rose Vale","Leo Vale"),("Leo Vale","Amelia Vale"),
             ("Rose Vale","Amelia Vale"),("Victor Vale","Iris Vale"),
             ("Iris Vale","Noah Vale"),("Victor Vale","Noah Vale")]
    # Rose and Victor are Arthur's siblings, so Iris and Leo are cousins of Daniel.
    pairs += [("Rose Vale","Iris Vale")]
    pairs += [("Leah Vale","Eleanor Vale"),("Ben Vale","Eleanor Vale"),("Leah Vale","Alice Vale"),("Ben Vale","Alice Vale"),("Leah Vale","Peter Vale"),("Ben Vale","Peter Vale")]
    for a,b in pairs:
        source,target=members[a].id,members[b].id
        exists=db.scalar(select(Relationship).where(Relationship.source_id==source,
                     Relationship.target_id==target,Relationship.kind=="parent"))
        if not exists:
            db.add(Relationship(source_id=source,target_id=target,kind="parent"))
    print("Extended fictional family tree prepared.")



