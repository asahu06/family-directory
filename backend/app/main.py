from datetime import date
from fastapi import FastAPI, Depends, HTTPException, Query, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select, delete
from sqlalchemy.orm import Session as DBSession
from .auth import create_access_token, get_current_user, hash_password, verify_password
from .db import Family, Person, Relationship, Session, User

app = FastAPI(title="Family Directory", version="1.0")

def database():
    with Session() as db:
        yield db


class RegisterInput(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=72)


class TokenView(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str


@app.post("/api/v1/auth/register", response_model=UserView, status_code=201)
def register(body: RegisterInput, db: DBSession = Depends(database)):
    email = body.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email is already registered")
    user = User(email=email, hashed_password=hash_password(body.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/api/v1/auth/login", response_model=TokenView)
def login(form: OAuth2PasswordRequestForm = Depends(), db: DBSession = Depends(database)):
    email = form.username.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(form.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return TokenView(access_token=create_access_token({"sub": str(user.id)}))


@app.get("/api/v1/auth/me", response_model=UserView)
def me(user: User = Depends(get_current_user)):
    return user

class FamilyInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)

class PersonInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    birth_date: date | None = None
    gender: str | None = Field(default=None, max_length=40)

    @field_validator("birth_date")
    @classmethod
    def past_date(cls, value):
        if value and value > date.today():
            raise ValueError("Birth date cannot be in the future")
        return value

class PersonView(PersonInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    family_id: int

def find_person(db, id):
    person = db.get(Person, id)
    if not person:
        raise HTTPException(404, "Person not found")
    return person

@app.get("/api/v1/families")
def families(db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    return [{"id": f.id, "name": f.name} for f in db.scalars(select(Family))]

@app.post("/api/v1/families", status_code=201)
def create_family(body: FamilyInput, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    family = Family(name=body.name)
    db.add(family)
    db.commit()
    return {"id": family.id, "name": family.name}

@app.get("/api/v1/families/{id}/people", response_model=list[PersonView])
def search(id: int, name: str = Query(default=""), db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    if not db.get(Family, id):
        raise HTTPException(404, "Family not found")
    return list(db.scalars(select(Person).where(Person.family_id == id, Person.name.icontains(name, autoescape=True)).order_by(Person.name)))

@app.post("/api/v1/families/{id}/people", response_model=PersonView, status_code=201)
def add_person(id: int, body: PersonInput, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    if not db.get(Family, id):
        raise HTTPException(404, "Family not found")
    person = Person(family_id=id, **body.model_dump())
    db.add(person)
    db.commit()
    return person

@app.get("/api/v1/people/{id}", response_model=PersonView)
def get_person(id: int, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    return find_person(db, id)

@app.put("/api/v1/people/{id}", response_model=PersonView)
def update_person(id: int, body: PersonInput, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    person = find_person(db, id)
    for key, value in body.model_dump().items():
        setattr(person, key, value)
    db.commit()
    return person

@app.delete("/api/v1/people/{id}", status_code=204)
def remove_person(id: int, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    person = find_person(db, id)
    db.execute(delete(Relationship).where((Relationship.source_id == id) | (Relationship.target_id == id)))
    db.delete(person)
    db.commit()
class LinkInput(BaseModel):
    source_id: int
    target_id: int
    kind: str = Field(pattern="^(parent|spouse)$")

@app.get("/api/v1/people/{id}/relationships")
def links(id: int, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    find_person(db, id)
    return [{"id": r.id, "source_id": r.source_id, "target_id": r.target_id, "kind": r.kind}
            for r in db.scalars(select(Relationship).where((Relationship.source_id == id) | (Relationship.target_id == id)))]

@app.post("/api/v1/relationships", status_code=201)
def add_link(body: LinkInput, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    source = find_person(db, body.source_id)
    target = find_person(db, body.target_id)
    if source.id == target.id or source.family_id != target.family_id:
        raise HTTPException(409, "People must be distinct and in the same family")
    link = Relationship(**body.model_dump())
    db.add(link)
    db.commit()
    return {"id": link.id}

@app.delete("/api/v1/relationships/{id}", status_code=204)
def remove_link(id: int, db: DBSession = Depends(database), _user: User = Depends(get_current_user)):
    link = db.get(Relationship, id)
    if not link:
        raise HTTPException(404, "Relationship not found")
    db.delete(link)
    db.commit()
