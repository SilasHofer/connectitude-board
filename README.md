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
Make sure to stand in the root folder before starting this.
### Step 1: Ensure .env file contains Environment Variables
Environment file must contain environment variables, otherwise database won't start.<br>
Do this by copying the .env.example.
```bash
  cp .env.example .env
```
Fill the following environment variables:
- DB_NAME - name for the database
- DB_USER - user for the database
- DB_PASSWORD - password for the database
  - At least 8 characters, 1+ capital letter, 1+ small letter, 1+ number, 1+ special character
- API_KEY - API Key created in the Connectitude Portal
- API_SECRET - API Secret created in the Connectitude Portal
### Step 2: Running Docker
```bash
  docker compose up --build
```
If you want it to run in the background (detached):
```bash
  docker compose up -d --build
```
Note: Older setups might use 'docker-compose' instead of 'docker compose'.


## Deployment
To be decided

## Conventions

### Commit Message Conventions

Our commit message format follows a structured style (feat/fix/chore + optional body & footer).

See the full template with examples and explanations in:
`COMMIT_TEMPLATE.md`

To automatically load this template every time you run `git commit` (without `-m`) in this repository:

```bash
  git config commit.template COMMIT_TEMPLATE.md
```

### Branch Name Conventions

Our branch names follow a defined format for easy tracking and collaboration (example: feature/dashboard-ui, bugfix/fix-footer-bug etc).

See the full guidelines and examples in: `BRANCH_NAMING.md`
