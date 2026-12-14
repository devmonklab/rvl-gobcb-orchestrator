// SANDBOX-ONLY. No real service, key or account: every /sandbox/... call is answered in the browser.
export const environment = {
  production: false,
  headerkey: 'sandbox',
  googleAnalyticsId: '',
  services: {
    events: '/sandbox/events',
    bookings: '/sandbox/bookings',
    tickets: '/sandbox/tickets',
    identity: '/sandbox/identity',
    userissue: '/sandbox/issues',
    userissuehub: '/sandbox/issues',
  },
  aws: {
    region: 'ap-southeast-1',
    userPoolId: 'sandbox',
    userPoolWebClientId: 'sandbox',
    oauth: { domain: 'localhost', redirectSignIn: '/en/auth/login', redirectSignOut: '/en', responseType: 'code', scope: ['openid'] },
    oneIdLogoutUrl: '',
    oneIdRegisterUrl: '/sandbox-oneid-register.html',
  },
  homePageSettings: {
    eventContentImage: 'assets/sandbox/venue-1.svg',
    fourImage: 4,
    homeTotalEvents: 8,
  },
};
