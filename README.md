# Connectitude Boards
Connectitude Boards is an open-source project.

Connectitude Boards is a digital visual management system for industrial teams for use on large touch displays and TVs.

---

## Features

- Configurable board layout and widgets
- LEAN widgets
- Production data widgets
- User presence and responsibility management
- Use of Connectitude API

## Technology Stack

- Angular, HTML, SCSS, TypeScript
- C#, .NET Web API, SQL Database with Entity Framework
- Azure

## Running Using Docker

### Prerequisites

- Docker Desktop installed and running
- Create a `.env` file in the root folder

```powershell
cp .env.example .env
```
### Development
To create two container(one for the backend and frontend, and the second one for database).
```powershell
docker compose -f docker-compose.dev.yml up --build
```
If you want it to run in the background (detached):
```powershell
  docker compose  -f docker-compose.dev.yml up -d --build
```
To stop:
```powershell
docker compose -f docker-compose.dev.yml down
```
To cleanup(removes database data and cache):
```powershell
docker compose -f docker-compose.dev.yml down -v
docker builder -f docker-compose.dev.yml prune -af
```

### Production

To stop:
```powershell
docker compose down
```
If you want it to run in the background (detached):
```powershell
  docker compose up -d --build
```
To cleanup(removes database data and cache):
```powershell
docker compose down -v
docker builder prune -af
```
Note: Older setups might use 'docker-compose' instead of 'docker compose'.

## Development locally

You can read this [README.md](/api/README.md) file in **api** directory to setup the Backend and this [README.md](/app/README.md) file in **app** directory to setup the Frontend.


## Conventions

### Commit Message Conventions

Our commit message format follows a structured style (feat/fix/chore + optional body & footer).

See the full template with examples and explanations in:
[COMMIT_TEMPLATE.md](COMMIT_TEMPLATE.md)

To automatically load this template every time you run `git commit` (without `-m`) in this repository:

```powershell
  git config commit.template COMMIT_TEMPLATE.md
```

### Branch Name Conventions

Our branch names follow a defined format for easy tracking and collaboration (example: feature/dashboard-ui, bugfix/fix-footer-bug etc).

See the full guidelines and examples in: [BRANCH_NAMING.md](BRANCH_NAMING.md)
