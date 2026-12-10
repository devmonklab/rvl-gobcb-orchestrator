# RVL GOB-CB Orchestrator

Umbrella repository for the GOB-CB Event Ticketing Platform (ETP). It holds no application code of its own. It pins each component repo as a Git submodule so the whole system can be cloned, checked out and versioned together.

## Components

| Submodule | Stack | Role |
|---|---|---|
| [`rvl-gobcb-backend`](https://github.com/devmonklab/rvl-gobcb-backend) | .NET 8 microservices, EF Core, Docker | Booking, events, ticketing and admin APIs |
| [`rvl-gobcb-admin-portal`](https://github.com/devmonklab/rvl-gobcb-admin-portal) | Angular 18, PrimeNG, AWS Amplify | Administrator web portal |
| [`rvl-gobcb-user-portal`](https://github.com/devmonklab/rvl-gobcb-user-portal) | Web SPA (ETP-Web) | End-user web portal |
| [`rvl-gobcb-user-app`](https://github.com/devmonklab/rvl-gobcb-user-app) | Flutter | End-user mobile app |
| [`rvl-gobcb-checker-app`](https://github.com/devmonklab/rvl-gobcb-checker-app) | Flutter | Ticket checker / scanner app |

All clients talk to the backend. See `rvl-gobcb-backend/ETP-Architecture-Diagram.md` for the architecture.

## Getting started

```bash
# fresh clone with all components
git clone --recurse-submodules <this-repo-url>

# or, in an existing clone
git submodule update --init --recursive
```

Each component has its own README with setup, build and run instructions. Start there.

## Working with submodules

```bash
# pull the latest main of every component
git submodule update --remote --merge

# record the new pointers in this repo
git add -A && git commit -m "chore: bump submodules"
```

- Commit and push changes inside a submodule first, then commit the updated pointer here.
- This repo records exact commits. A bump commit is what makes a combination of component versions reproducible.
- All submodules track `main` (see `.gitmodules`).

## Status

First draft. To be added: local full-stack run (docker-compose), environment matrix (dev/test/staging/prod), release process.
