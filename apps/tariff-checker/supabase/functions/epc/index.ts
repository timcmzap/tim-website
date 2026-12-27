// The EPC lookup as a Supabase Edge Function. All the work is in server/epc.mjs.
// Deploy steps are in apps/tariff-checker/README.md.
import { handleEpc } from '../../../server/epc.mjs';

Deno.serve((request: Request) => handleEpc(request, { token: Deno.env.get('EPC_API_TOKEN'), needOrigin: true }));
