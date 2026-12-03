// Choose the modules this product needs. Permissions still govern access to enabled modules.
// Set VITE_WORKSPACE_MODULES to a comma-separated list to opt into additional modules.
const enabled = new Set((import.meta.env.VITE_WORKSPACE_MODULES || 'people,media,branding,notifications').split(',').map(value => value.trim()));
export const features = Object.fromEntries(['analytics', 'logs', 'payments', 'people', 'messaging', 'media', 'branding', 'settings', 'notifications', 'wallet'].map(key => [key, enabled.has(key)]));
