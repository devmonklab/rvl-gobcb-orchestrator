# RVL ETP Admin Portal

An Angular-based administrative portal for the EVL-ETP system, providing comprehensive management capabilities for administrators.

## Technology Stack

- **Frontend Framework:** Angular 18.2.0
- **UI Components:** Angular Material, PrimeNG 17.2.0
- **Styling:** SCSS, PrimeFlex 3.3.1
- **Charts:** Chart.js 3.3.2 with data labels plugin
- **Authentication:** AWS Amplify 5.3.26
- **Calendar:** FullCalendar 6.0.3
- **Testing:** Jasmine, Karma
- **Code Quality:** ESLint, Prettier
- **Build Tool:** Angular CLI 18.2.11
- **Containerization:** Docker with NGINX

## Prerequisites

### Required Software
- **Node.js:** Version 18.x or higher
- **npm:** Version 8.x or higher (comes with Node.js)
- **Angular CLI:** Version 18.x (`npm install -g @angular/cli`)
- **Git:** Latest version

### Optional Tools
- **Docker:** For containerized deployment
- **VS Code:** Recommended IDE with Angular extensions

### Environment Setup
1. Verify Node.js installation:
   ```bash
   node --version
   npm --version
   ```

2. Install Angular CLI globally:
   ```bash
   npm install -g @angular/cli
   ```

## Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/sbu-europe/rvl-etp-admin-portal.git
   cd rvl-etp-admin-portal
   ```

2. **Install dependencies:**
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Environment configuration:**
   - Configure environment files in `src/environments/`
   - Set up AWS Amplify configuration
   - Update API endpoints and authentication settings

## Development Commands

### Start Development Server
```bash
npm start
# or
ng serve
```
Access the application at `http://localhost:4200`

### Build Commands
```bash
# Development build
npm run build
ng build

# Production build
npm run prod-build
ng build --configuration=production

# Watch mode for development
npm run watch
ng build --watch --configuration development
```

### Testing
```bash
# Run unit tests
npm test
ng test
```

### Code Quality
```bash
# ESLint (if configured)
npm run lint

# Prettier formatting
npx prettier --write .
```

## Project Structure

```
src/
├── app/
│   ├── config/                 # Application configuration
│   ├── core/                   # Core services and guards
│   ├── features/               # Feature modules
│   ├── interceptors/           # HTTP interceptors
│   ├── layout/                 # Layout components
│   ├── modules/                # Shared modules
│   ├── shared/                 # Shared components and services
│   ├── app-routing.module.ts   # Main routing configuration
│   ├── app.component.*         # Root component
│   └── app.module.ts           # Root module
├── assets/                     # Static assets
├── environments/               # Environment configurations
├── styles.scss                 # Global styles
└── index.html                 # Main HTML file
```

### Key Directories
- **features/**: Contains business logic and feature-specific components
- **shared/**: Reusable components, services, and utilities
- **core/**: Singleton services, guards, and core functionality
- **layout/**: Application shell and navigation components

## Coding Standards & Guidelines

### TypeScript/Angular Standards
- Use **TypeScript strict mode**
- Follow **Angular Style Guide** (https://angular.io/guide/styleguide)
- Use **reactive forms** over template-driven forms
- Implement **OnPush change detection** for performance
- Use **async pipe** for observables in templates

### Code Style (Prettier Configuration)
- **Single quotes** for strings
- **Semicolons** required
- **2 spaces** indentation
- **150 character** line width
- **ES5 trailing commas**
- **Bracket spacing** enabled

### Component Structure
```typescript
@Component({
  selector: 'app-example',
  templateUrl: './example.component.html',
  styleUrls: ['./example.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExampleComponent implements OnInit, OnDestroy {
  // Properties first
  // Constructor
  // Lifecycle methods
  // Public methods
  // Private methods
}
```

### File Naming Conventions
- **Components:** `feature-name.component.ts`
- **Services:** `feature-name.service.ts`
- **Modules:** `feature-name.module.ts`
- **Guards:** `feature-name.guard.ts`
- **Interfaces:** `feature-name.interface.ts`

### Import Organization
1. Angular core imports
2. Angular feature imports
3. Third-party library imports
4. Application imports (alphabetical)

## Code Review Checklist

### Before Submitting PR
- [ ] **Build passes** without errors or warnings
- [ ] **All tests pass** (unit tests)
- [ ] **ESLint** shows no errors
- [ ] **Prettier** formatting applied
- [ ] **No console.log** statements in production code
- [ ] **Environment variables** properly configured
- [ ] **TypeScript errors** resolved
- [ ] **Accessibility** considerations addressed

### Code Quality
- [ ] **Single responsibility** principle followed
- [ ] **Proper error handling** implemented
- [ ] **Observable subscriptions** properly unsubscribed
- [ ] **OnPush change detection** used where appropriate
- [ ] **Lazy loading** implemented for feature modules
- [ ] **Type safety** maintained throughout
- [ ] **Performance optimizations** considered

### Angular-Specific
- [ ] **Reactive forms** used for complex forms
- [ ] **Track by functions** used in ngFor loops
- [ ] **Async pipe** used for observables in templates
- [ ] **OnDestroy** implemented for cleanup
- [ ] **Proper lifecycle hooks** usage
- [ ] **Services injected** at appropriate level
- [ ] **Route guards** implemented where needed

### UI/UX
- [ ] **Responsive design** implemented
- [ ] **Loading states** handled
- [ ] **Error states** handled gracefully
- [ ] **Accessibility attributes** added
- [ ] **Consistent styling** with design system
- [ ] **PrimeNG components** used consistently
- [ ] **Material Design** principles followed

### Security
- [ ] **Input validation** implemented
- [ ] **XSS prevention** measures in place
- [ ] **Authentication** properly handled
- [ ] **Authorization** checks implemented
- [ ] **Sensitive data** not exposed in console/network
- [ ] **Environment secrets** not committed


### Documentation
- [ ] **Code comments** added where necessary
- [ ] **README** updated if needed
- [ ] **Component documentation** updated
- [ ] **API changes** documented

## Docker Deployment

### Build Docker Image
```bash
docker build -t rvl-etp-admin-portal .
```

### Run Container
```bash
docker run -p 8080:8080 rvl-etp-admin-portal
```

### Docker Compose
```bash
docker-compose up -d
```

## Deployment Environments

The project includes build specifications for multiple environments:
- **Development:** `buildspec-dev.yml`
- **Testing:** `buildspec-test.yml`
- **Staging:** `buildspec-staging.yaml`
- **Production:** `buildspec-prod.yaml`

## Git Workflow & Branch Strategy

### Branch Naming Convention

Use the following patterns for branch names:

- **Tasks/Features:** `tasks/etp-[card number]-short-title`
- **Features:** `feat/etp-[card number]-short-title`

**Types:** feat, fix, docs, refactor, test, ci, revert

### Core Branches

- **main** - Production-ready releases only
- **development** - Features currently in development and integration testing
- **release/**** - Release preparation branches (temporary)
- **test** - Quality assurance testing (optional)
- **hotfix/**** - Critical production fixes

### Merge Strategy

Features and fixes merge directly to appropriate target branches:
- **→ develop:** Features needing integration testing
- **→ qa:** Features ready for quality assurance (optional)
- **→ uat:** Features ready for user acceptance testing (optional)
- **→ release/*:** Production-ready features
- **→ main:** Only from release branches

**Key Principle:** Only release/* branches merge to main - no direct merges from develop, qa, or uat branches.

### Commit Convention

Follow conventional commits format:

```
[etp-<card number>]: <subject>
```

**Example:**
```
[etp-1234]: Add user authentication module
[etp-5678]: Fix dashboard loading issue
```

## Contributing

1. Create a feature branch following the naming convention: `tasks/etp-[card number]-short-title` or `feat/etp-[card number]-short-title`
2. Make your changes following the coding standards
3. Use the proper commit message format: `[etp-<card number>]: <subject>`
4. Ensure all tests pass and code quality checks pass
5. Submit a pull request with a clear description
6. Address any review feedback

## Support

For issues and questions:
- Create an issue in the project repository
- Contact the development team
- Refer to Angular documentation: https://angular.io/docs