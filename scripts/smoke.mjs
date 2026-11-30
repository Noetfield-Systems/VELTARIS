import assert from 'node:assert/strict';

const base = process.env.VELTARIS_BASE_URL || 'https://veltaris-capital.vercel.app';
const routes = [
  ['/', /VELTARIS Capital/],
  ['/workspace.html', /Credit workspace/],
  ['/portal.html', /Institutional workspace/],
  ['/lab.html', /Capital Lab/],
  ['/developer.html', /Issuance API/],
  ['/v1/openapi.json', /simulateIssuance/],
  ['/api/health', /"service":"veltaris-capital"/],
];
const results = await Promise.all(routes.map(async ([route, expected]) => {
  const response = await fetch(new URL(route, base), {signal: AbortSignal.timeout(20000)});
  assert.equal(response.status, 200, route);
  assert.match(await response.text(), expected, route);
  return route + ' HTTP 200';
}));
for (const result of results) console.log(result);

const pilot = await fetch(new URL('/api/pilot', base), {signal: AbortSignal.timeout(20000)});
assert.equal(pilot.status, 200);
const status = await pilot.json();
assert.equal(status.available, true, 'Dedicated pilot storage is unavailable');
console.log('Pilot storage reachable:', status.available);

const portal = await fetch(new URL('/api/portal', base), {signal: AbortSignal.timeout(20000)});
assert.equal(portal.status, 401, 'Anonymous portal access must be rejected');
console.log('Anonymous portal access rejected');

// Fictional stateless requests: verify deployed API semantics, not only route availability.
const scenario = {principalCents: 10000000,unitPriceCents:10000,holdingUnits:200,requestedUnits:75,senderVerified:true,recipientVerified:true,paused:false};
async function simulate(input, status) {
 const res=await fetch(new URL('/v1/issuance/simulate',base),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(20000)});
 assert.equal(res.status,status,'simulation HTTP status');assert.match(res.headers.get('cache-control')||'',/no-store/i);return res.json();
}
const accepted=await simulate(scenario,200);assert.equal(accepted.mode,'simulation');assert.equal(accepted.issuedUnits,1000);assert.equal(accepted.transfer.settledUnits,75);assert.equal(accepted.transfer.senderAfter+accepted.transfer.recipientAfter,200);assert.equal(accepted.transfer.transferValueCents,750000);
const denied=await simulate({...scenario,paused:true,recipientVerified:false},200);assert.equal(denied.transfer.allowed,false);assert.equal(denied.transfer.settledUnits,0);assert.deepEqual(denied.transfer.reasons,['TRANSFERS_PAUSED','RECIPIENT_INELIGIBLE']);
await simulate({...scenario,requestedUnits:0},400);await simulate({...scenario,unexpected:'fictional extra'},400);console.log('Stateless issuance simulation accepted, denied and malformed cases: PASS (synthetic, no real transactions)');
