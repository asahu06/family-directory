# Family Directory

A local full-stack practice app for searching fictional family members and exploring their relationships.

## Stack

- React, TypeScript and Vite
- FastAPI, SQLAlchemy and Alembic
- PostgreSQL and Docker Compose

## Run locally

Install and start Docker Desktop. From the project directory run

```powershell
docker compose up --build -d
```

Open [the directory](http://localhost:5173) or [the API documentation](http://localhost:8001/docs).

```powershell
docker compose ps
docker compose logs -f
docker compose down
```

The database volume persists after stopping the services. The API runs migrations at startup. Rebuild after changing source files.

## Using the directory

Sign in, then search by name or use the filters. Under **Manage family**, choose a reference person to calculate relationships. The demo defaults to Daniel Vale when that person exists.

Relationship labels depend on recorded parent and spouse links. Maternal and paternal labels use the recorded gender of the reference person's parents. Unknown branches remain unclassified.

The prototype currently expects one family directory. Database-backed account-to-family assignment remains unfinished.

## Project layout

```text
backend/
  app/                 API and database models
  alembic/             Database migrations
  tests/               Database model tests
  seed_demo.py         Initial fictional records
  seed_kinship.py      Extended fictional relationships
frontend/
  src/                 Directory interface and kinship calculations
compose.yml            Local services
```

## Tests

With the services running, run

```powershell
docker compose exec api sh -c "pip install -r requirements-dev.txt && python -m pytest -v tests"
docker compose exec web npm run build
```

The Python tests use an in-memory SQLite database. HTTP and browser integration tests are still needed.

## Demo data

The seed scripts are intended for the local practice database. The extended seed expects the Testy family and the initial Vale records. Review the target family before running either script.

```powershell
docker compose exec api python seed_demo.py
docker compose exec api python seed_kinship.py
```

## Development notes

Alembic tracks schema changes. SQLAlchemy handles member records. Use fictional data for practice.
