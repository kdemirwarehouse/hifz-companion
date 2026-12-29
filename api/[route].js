import { createApp } from '../server/app.js';
import { dailyFrom, servicesFrom } from '../server/services.js';

export default { fetch: createApp(servicesFrom(process.env), dailyFrom(process.env)) };
