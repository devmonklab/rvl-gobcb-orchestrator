// GOBCB sandbox — the settings both environment files are built from.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// No service URLs and no AWS ids: every API call is answered in the browser by the sandbox
// interceptor (src/app/sandbox), so a build of the prototype cannot reach a real backend.

export const sandboxConfig = {
  sandbox: true,
  services: { admin: '', booking: '', ticketing: '', userissue: '', userissuehub: '/sandbox-hub' },
  aws: { region: 'local', userPoolId: 'local', userPoolWebClientId: 'local' },
  serverless: { baseUrl: '/sandbox-auth', authorization: 'sandbox' },
  cloudFront: { cloudFrontUrl: '/sandbox-files', mainDomain: globalThis.location?.hostname ?? 'localhost' }
};
