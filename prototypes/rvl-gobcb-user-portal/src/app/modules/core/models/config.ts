import { AuthConfig } from "./auth-config";

export interface AppConfig {
    authentication: AuthConfig;
    services: ServicesConfig;
}

export interface ServicesConfig {
    identity: string;
}