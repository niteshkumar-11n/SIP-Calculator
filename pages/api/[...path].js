// Next.js routing adapter. Express handles parsing and responses.
export const config = { api: { bodyParser: false, externalResolver: true } };
export { default } from '../../backend/vercel.js';
