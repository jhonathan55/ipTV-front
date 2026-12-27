# IpTVFront

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.9.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## IPTV catalog UI

The main screen uses Angular Material to render the IPTV catalog from:

- `http://127.0.0.1:8000/api/v1/catalog`

Development requests use Angular's `/api` proxy configured in `proxy.conf.json`,
so browser calls remain same-origin and do not trigger CORS errors.

It requests paginated data using `offset` and `limit` query params and shows:

- catalog metadata (provider, total, cache, fetched date)
- channel cards with logo, category, language, and stream link
- Material paginator for navigation
- advanced search and filters (`query`, `provider`, `category`, `language`, `country`, `sort`) using:
  - `GET /api/v1/catalog`
  - `GET /api/v1/catalog/options`
  - `GET /api/v1/providers`

### Availability and stream checks

- Catalog filter by availability:
  - `availability=all`
  - `availability=working`
  - `availability=unknown`
  - `availability=failed`
- The UI can validate the current visible page (up to 24 channels) with:
  - `POST /api/v1/streams/probe/batch`

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

For fast modular development tests (only root app spec):

```bash
npm run test:app
```

Watch mode for the same modular scope:

```bash
npm run test:app:watch
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
