import 'dotenv/config';
import { createApp } from './app';
import { resumeInFlightOrders } from './services/simulator';

const port = Number(process.env.PORT ?? 4000);
const app = createApp();

app.listen(port, () => {
  console.log(`Twiggy Genie server listening on http://localhost:${port}`);
  resumeInFlightOrders().catch((err) => console.error('Failed to resume orders:', err));
});
