import { serve } from './server.mjs';

const { url } = await serve(Number(process.env.PORT ?? 4174));
console.log(`Leaf Atlas is running at ${url}`);
