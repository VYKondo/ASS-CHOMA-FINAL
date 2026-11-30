import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import routes from '../src/routes';

dotenv.config();

const app = express();

const frontendUrl = process.env.FRONTEND_URL || '*';

app.use(cors({ origin: frontendUrl }));
app.use(express.json());

app.use('/api', routes);

export default app;
