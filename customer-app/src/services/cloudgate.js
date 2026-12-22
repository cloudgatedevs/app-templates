import { createCloudgatePlatform, createWebPushRegistration } from '@cloudgatedevs/cloudgate-app';
const env = import.meta.env;
const supplied = value => !!value && !value.includes('{{');
export const configured = supplied(env.VITE_IDP_BASE_URL) && supplied(env.VITE_IDP_API_URL) && supplied(env.VITE_IDP_TENANCY_NAME);
export const registerWorker = import.meta.env.PROD ? createWebPushRegistration() : null;
export const cloudgate = createCloudgatePlatform({
  webPush: { getWorker: registerWorker },
  idpBaseUrl: env.VITE_IDP_BASE_URL, apiUrl: env.VITE_IDP_API_URL, tenancyName: env.VITE_IDP_TENANCY_NAME,
  gatewayUrl: env.VITE_CLOUDGATE_API_URL, webAppId: env.VITE_CLOUDGATE_WEB_APP_ID,
  environment: env.VITE_CLOUDGATE_API_ENV || 'sbx', projectPath: env.VITE_CLOUDGATE_API_PROJECT,
});
