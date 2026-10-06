/**
 * The fare formula lives in @autoride/types (fare.ts) so the admin panel's
 * price preview uses exactly the same maths as the server.
 */
export { calculateFare, type FareRuleValues, roundUpToRs5 } from '@autoride/types';
