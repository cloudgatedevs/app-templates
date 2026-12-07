// Module selection is product scope, not authorization. Backend permissions still apply.
const enabled = new Set((import.meta.env.VITE_BUSINESS_MODULES || 'people,media,notifications').split(',').map(value => value.trim()));
export const features = Object.fromEntries(['analytics', 'logs', 'payments', 'people', 'messaging', 'media', 'branding', 'settings', 'notifications', 'wallet'].map(key => [key, enabled.has(key)]));
