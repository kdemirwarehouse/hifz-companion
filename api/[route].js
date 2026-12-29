import { createApp } from '../server/app.js';
import { servicesFrom } from '../server/services.js';

export default { fetch: createApp(servicesFrom(process.env)) };
