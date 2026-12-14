import { environment } from 'environments/environment';

const awsConfig = {
  Auth: {
    region: environment.aws.region,
    userPoolId: environment.aws.userPoolId,
    userPoolWebClientId: environment.aws.userPoolWebClientId,
    oauth: environment.aws.oauth,
    storage: window.localStorage,
  },
  oneIdRegisterUrl: environment.aws.oneIdRegisterUrl,
  oneIdLogoutUrl: environment.aws.oneIdLogoutUrl,
};

export default awsConfig;
