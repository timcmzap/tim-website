/* Where the page finds the EPC lookup.
 *
 * Leave LIVE empty and the site still works: it skips the address list and asks
 * the questions instead. Once the Supabase function is deployed, put its address
 * here, e.g. 'https://<project>.supabase.co/functions/v1/epc'.
 * Steps are in apps/tariff-checker/README.md. */
const LIVE = '';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const EPC_ENDPOINT = LIVE || (local ? '/api/epc' : '');
