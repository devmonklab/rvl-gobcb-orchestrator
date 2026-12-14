# ETP Web - Event Ticket Portal

A modern web application for event management and ticket booking built with Angular 19, featuring biometric authentication, payment processing, and real-time event management.

## Technology Stack

- **Frontend Framework**: Angular 19
- **State Management**: NgRx (Store, Effects, Router Store)
- **UI Components**: Angular Material
- **Styling**: TailwindCSS + SCSS
- **Authentication**: AWS Amplify
- **Biometric Capture**: Innovatrics DOT SDK
- **Internationalization**: ngx-translate
- **Analytics**: ngx-google-analytics
- **Build Tool**: Angular CLI
- **Testing**: Jasmine + Karma
- **Containerization**: Docker + Nginx

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js**: Version 18.x or higher
- **npm**: Version 8.x or higher (comes with Node.js)
- **Angular CLI**: Version 19.x
  ```bash
  npm install -g @angular/cli@19
  ```
- **Git**: Latest version

## Installation & Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/sbu-europe/rvl-etp-user-portal.git
   cd ETP-Web
   ```

2. **Install dependencies**
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Environment Configuration**
   - Configure AWS Amplify settings in `src/app/modules/core/config/awsConfig.ts`
   - Set up environment variables in `src/environments/`

4. **Start development server**
   ```bash
   npm start
   # or
   ng serve
   ```
   Navigate to `http://localhost:4200/`

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start development server |
| `npm run build` | Build for production |
| `npm run build:dev` | Build for development |
| `npm run watch` | Build with watch mode |
| `npm test` | Run unit tests |
| `ng serve` | Development server |
| `ng build` | Build the project |
| `ng test` | Execute unit tests |

## Project Structure

```
src/
├── app/
│   ├── modules/
│   │   ├── core/                    # Core functionality
│   │   │   ├── config/             # Configuration files
│   │   │   ├── guards/             # Route guards
│   │   │   ├── interceptors/       # HTTP interceptors
│   │   │   ├── interfaces/         # TypeScript interfaces
│   │   │   ├── models/             # Data models
│   │   │   ├── services/           # Core services
│   │   │   └── modules/identity/   # Identity management with NgRx
│   │   ├── featured/               # Feature modules
│   │   │   ├── auth/              # Authentication module
│   │   │   ├── events/            # Event management
│   │   │   ├── tickets/           # Ticket booking
│   │   │   ├── profile/           # User profile
│   │   │   └── Issues/            # Issue reporting
│   │   ├── layout/                # Layout components
│   │   └── shared/                # Shared components
│   ├── assets/                    # Static assets
│   ├── environments/              # Environment configurations
│   └── styles/                    # Global styles
├── public/                        # Public assets
└── Docker configurations
```

## Coding Standards & Guidelines

### File Organization
- Use feature modules to organize related functionality
- Separate components, services, models, and interfaces into dedicated folders
- Follow Angular's style guide for naming conventions

### TypeScript Standards
- Use strict TypeScript configuration
- Implement proper typing for all variables and functions
- Use interfaces for data contracts
- Enable `strictNullChecks` and handle null/undefined cases

### Component Guidelines
- Keep components focused and single-responsibility
- Use Angular Material components consistently
- Implement proper lifecycle hooks
- Use OnPush change detection strategy where appropriate

### State Management (NgRx)
- Use NgRx for complex state management
- Implement actions, reducers, effects, and selectors properly
- Keep state normalized and immutable
- Use strong typing for state interfaces

### Styling Conventions
- Use TailwindCSS for utility-first styling
- SCSS for component-specific styles
- Follow BEM methodology for custom CSS classes
- Maintain responsive design principles

### Authentication & Security
- Use AWS Amplify for authentication
- Implement proper route guards
- Handle JWT tokens securely
- Validate user inputs and sanitize data

### API Integration
- Use Angular HTTP client with proper typing
- Implement error handling for all API calls
- Use interceptors for common functionality (auth, logging)
- Follow RESTful API conventions

## Code Review Checklist

### Before Submitting PR
- [ ] All TypeScript errors resolved
- [ ] Unit tests written and passing
- [ ] Code follows established patterns
- [ ] No console.log statements in production code
- [ ] Proper error handling implemented
- [ ] Responsive design tested
- [ ] Accessibility guidelines followed
- [ ] Performance optimizations applied

### Security Checklist
- [ ] No hardcoded secrets or API keys
- [ ] Input validation implemented
- [ ] Authentication guards in place
- [ ] HTTPS enforced for production
- [ ] Proper CORS configuration
- [ ] XSS protection measures

### Code Quality
- [ ] Functions are pure and testable
- [ ] Single Responsibility Principle followed
- [ ] DRY principle applied
- [ ] Proper documentation/comments
- [ ] Consistent naming conventions
- [ ] Memory leaks prevented (unsubscribe observables)

### Angular Specific
- [ ] Change detection optimized
- [ ] Lazy loading implemented for routes
- [ ] Services properly injected
- [ ] Component lifecycle properly managed
- [ ] NgRx state updates are immutable
- [ ] Reactive forms used appropriately

## Docker Deployment

Build and run with Docker:

```bash
# Build the image
docker build -t etp-web .

# Run the container
docker run -p 8080:8080 etp-web
```

## Contributing

1. Create a feature branch from `main`
2. Follow the coding standards outlined above
3. Ensure all tests pass
4. Submit a pull request with detailed description
5. Address code review feedback

## Git Flow & Branch Strategy

### Branch Naming Convention

Use the following naming patterns for branches:

- **Task branches**: `tasks/etp-[card-number]-short-title`
- **Feature branches**: `feat/etp-[card-number]-short-title`
- **Fix branches**: `fix/etp-[card-number]-short-title`
- **Documentation branches**: `docs/etp-[card-number]-short-title`
- **Refactor branches**: `refactor/etp-[card-number]-short-title`
- **Test branches**: `test/etp-[card-number]-short-title`
- **CI branches**: `ci/etp-[card-number]-short-title`
- **Revert branches**: `revert/etp-[card-number]-short-title`

### Core Branches

- **`main`** - Production-ready releases only
- **`development`** - Features currently in development and integration testing
- **`release/*`** - Release preparation branches (temporary)
- **`test`** - Quality assurance testing (optional)
- **`hotfix/*`** - Critical production fixes

### Merge Strategy

Features and fixes merge directly to appropriate target branches:
- **→ develop**: Features needing integration testing
- **→ qa**: Features ready for quality assurance (optional)
- **→ uat**: Features ready for user acceptance testing (optional)
- **→ release/***: Production-ready features
- **→ main**: Only from release branches

**Key Principle**: Only `release/*` branches merge to `main` - no direct merges from `develop`, `qa`, or `uat` branches.

### Commit Convention

Follow conventional commits format:

```
[etp-<card-number>]: <subject>
```

**Examples:**
```
[etp-1234]: Add user authentication module
[etp-5678]: Fix payment processing bug
[etp-9012]: Update API documentation
```

**Types:**
- `feat` - New features
- `fix` - Bug fixes
- `docs` - Documentation changes
- `refactor` - Code refactoring
- `test` - Adding or updating tests
- `ci` - CI/CD related changes
- `revert` - Reverting previous commits

## Environment Variables

Required environment configurations:
- AWS Amplify authentication settings
- API endpoints
- Google Analytics tracking ID
- Feature flags

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Additional Resources

- [Angular Documentation](https://angular.dev)
- [NgRx Documentation](https://ngrx.io)
- [Angular Material](https://material.angular.io)
- [TailwindCSS](https://tailwindcss.com)
- [AWS Amplify](https://docs.amplify.aws)