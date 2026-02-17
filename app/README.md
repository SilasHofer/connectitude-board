<!-- This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 20.3.1. -->

# Frontend

Instructions about running and developing the frontend.

## Running the App

### Development Mode

#### Docker

Build Docker images
```bash
docker compose build
```

Run app in development mode
```bash
docker compose up frontend-dev
```

#### NPM

Install required packages
```bash
npm install
```

Run app via NPM script
```bash
npm start
```

#### Angular

**Don't** run directly via Angular (`ng server`).
Use `NPM` instead (to get NODE_ENVs via NPM scripts etc)

### Production Mode

#### Docker

Build Docker images
```bash
docker compose build
```

Run app in production mode (serves website via **Nginx**)
```bash
docker compose up frontend-prod
```

## Running Tests

### Docker

Build Docker images
```bash
docker compose build
```

Run testing image
```bash
docker compose up frontend-test
```

- might need to set `CHROME_BIN` env variable?

### NPM

Install required packages
```bash
npm install
```

Run tests
```bash
npm run test
```

## Angular Component Generation

```bash
ng generate component {component-name}
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

**Command above (`ng generate --help`) is good to take a look at! :>**

<!--
## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.
-->

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
