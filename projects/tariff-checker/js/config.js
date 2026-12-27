/* Where the page finds the EPC lookup.
 *
 * LIVE is the Supabase function. On your own computer the page uses the local
 * server instead. Empty LIVE to switch the address list off: the page then goes
 * straight to the questions. Details are in apps/tariff-checker/README.md. */
const LIVE = 'https://jvgvccumeirkrlquibeq.supabase.co/functions/v1/epc';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const EPC_ENDPOINT = local ? '/api/epc' : LIVE;
