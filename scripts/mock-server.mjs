// Offline test server: serves dist/ with SPA fallback and answers /api/* with small
// hand-written FIXTURES shaped like the real NHTSA/EPA responses. For layout and
// behaviour testing only — the live site always uses real government data.
//   node scripts/mock-server.mjs [port] [--fail=recalls,epa,nhtsa,vpic]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const port = +(process.argv[2] ?? 4173);
const fail = new Set((process.argv.find((a) => a.startsWith('--fail=')) ?? '').replace('--fail=', '').split(',').filter(Boolean));
const dist = new URL('../dist/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

const MODELS = { toyota: ['RAV4', 'Camry', 'Corolla', 'Prius', 'Tacoma'], honda: ['Accord', 'Civic', 'CR-V'], ford: ['F-150', 'Escape'], hyundai: ['Ioniq 5', 'Tucson'] };
const EPA = {
  1001: { model: 'RAV4 AWD', text: 'Auto (S8), 4 cyl, 2.5 L', atvType: '', fuelType: 'Regular', city08: 25, highway08: 33, comb08: 28, displ: 2.5, cylinders: 4, trany: 'Automatic (S8)', drive: 'All-Wheel Drive', VClass: 'Small Sport Utility Vehicle 4WD', fuelCost08: 2200, co2TailpipeGpm: 316, feScore: 6, startStop: 'Y', lv4: 0, pv4: 0 },
  1002: { model: 'RAV4 FWD', text: 'Auto (S8), 4 cyl, 2.5 L', atvType: '', fuelType: 'Regular', city08: 27, highway08: 35, comb08: 30, displ: 2.5, cylinders: 4, trany: 'Automatic (S8)', drive: 'Front-Wheel Drive', VClass: 'Small Sport Utility Vehicle 2WD', fuelCost08: 2050, co2TailpipeGpm: 296, feScore: 6, startStop: 'Y' },
  1003: { model: 'RAV4 Hybrid AWD', text: 'Auto (AV-S6), 4 cyl, 2.5 L', atvType: 'Hybrid', fuelType: 'Regular', city08: 41, highway08: 38, comb08: 39, displ: 2.5, cylinders: 4, trany: 'Automatic (AV-S6)', drive: 'All-Wheel Drive', VClass: 'Small Sport Utility Vehicle 4WD', fuelCost08: 1550, co2TailpipeGpm: 226, feScore: 8, evMotor: '259V Ni-MH', startStop: 'Y' },
  2001: { model: 'Ioniq 5 RWD (Long Range)', text: 'Auto (A1)', atvType: 'EV', fuelType: 'Electricity', comb08: 114, range: 266, combE: 30, trany: 'Automatic (A1)', drive: 'Rear-Wheel Drive', VClass: 'Small Sport Utility Vehicle 2WD', fuelCost08: 800, charge240: 7.3, evMotor: '168 kW PMSM', co2TailpipeGpm: 0, feScore: 10 },
};
const EPA_MODELS = { toyota: ['RAV4 AWD', 'RAV4 FWD', 'RAV4 Hybrid AWD', 'Camry'], hyundai: ['Ioniq 5 RWD (Long Range)'] };

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

const api = (u) => {
  const p = decodeURIComponent(u.pathname);
  const src = p.split('/')[2];
  if (fail.has(src) || (fail.has('recalls') && p.includes('recalls'))) return [502, { error: 'down' }];
  let m;
  if ((m = p.match(/GetModelsForMakeYear\/make\/([^/]+)\/modelyear\/(\d+)/i))) {
    const mk = m[1].toLowerCase();
    return [200, { Results: (MODELS[mk] ?? ['Example']).map((x, i) => ({ Make_ID: 1, Make_Name: mk.toUpperCase(), Model_ID: i, Model_Name: x })) }];
  }
  if ((m = p.match(/DecodeVinValuesExtended\/(.+)$/)))
    return [200, { Results: [{ ModelYear: '2003', Make: 'HONDA', Model: 'Accord', Trim: 'EX-V6', BodyClass: 'Coupe', DisplacementL: '3.0', EngineCylinders: '6', EngineHP: '240', FuelTypePrimary: 'Gasoline', DriveType: 'FWD/Front-Wheel Drive', TransmissionStyle: 'Automatic', TransmissionSpeeds: '5', Doors: '2', PlantCity: 'MARYSVILLE', PlantState: 'OHIO', PlantCountry: 'UNITED STATES (USA)', Manufacturer: 'AMERICAN HONDA MOTOR CO., INC.', VehicleType: 'PASSENGER CAR', ErrorCode: '0', ErrorText: '0 - VIN decoded clean.' }] }];
  if ((m = p.match(/SafetyRatings\/VehicleId\/(\d+)/))) {
    const id = +m[1];
    const awd = id % 2 === 1;
    return [200, { Results: [{ VehicleId: id, VehicleDescription: id >= 300 ? '2026 Hyundai Ioniq 5 SUV RWD' : `2026 Toyota RAV4 SUV ${awd ? 'AWD' : 'FWD'}`, OverallRating: id >= 300 ? 'Not Rated' : '5', OverallFrontCrashRating: '4', FrontCrashDriversideRating: '4', FrontCrashPassengersideRating: '4', OverallSideCrashRating: '5', SideCrashDriversideRating: '5', SideCrashPassengersideRating: '5', SidePoleCrashRating: '5', RolloverRating: awd ? '4' : '4', RolloverPossibility: awd ? 0.141 : 0.153, NHTSAElectronicStabilityControl: 'Standard', NHTSAForwardCollisionWarning: 'Standard', NHTSALaneDepartureWarning: 'Optional', ComplaintsCount: 37, RecallsCount: 2, InvestigationCount: 0 }] }];
  }
  if ((m = p.match(/SafetyRatings\/modelyear\/(\d+)\/make\/([^/]+)\/model\/([^/]+)/))) {
    const model = m[3].toLowerCase();
    if (model === 'rav4') return [200, { Results: [{ VehicleDescription: '2026 Toyota RAV4 SUV AWD', VehicleId: 101 }, { VehicleDescription: '2026 Toyota RAV4 SUV FWD', VehicleId: 100 }] }];
    if (model.startsWith('ioniq')) return [200, { Results: [{ VehicleDescription: '2026 Hyundai Ioniq 5 SUV RWD', VehicleId: 301 }] }];
    return [200, { Results: [] }];
  }
  if ((m = p.match(/SafetyRatings\/modelyear\/(\d+)\/make\/([^/]+)$/)))
    return [200, { Results: (MODELS[m[2].toLowerCase()] ?? []).map((x) => ({ ModelYear: +m[1], Make: m[2].toUpperCase(), Model: x.toUpperCase() })) }];
  if (p.includes('recallsByVehicle')) {
    const model = (u.searchParams.get('model') ?? '').toLowerCase();
    if (model !== 'rav4') return [200, { Count: 0, results: [] }];
    return [200, { Count: 2, results: [
      { Manufacturer: 'Toyota Motor Engineering & Manufacturing', NHTSACampaignNumber: '26V101000', parkIt: false, parkOutSide: false, overTheAirUpdate: false, ReportReceivedDate: '14/03/2026', Component: 'SEAT BELTS:REAR', Summary: 'FIXTURE — rear seat belt buckle may not latch after the seat is folded.', Consequence: 'An unlatched belt increases the risk of injury in a crash.', Remedy: 'Dealers will replace the buckle, free of charge.', ModelYear: '2026', Make: 'TOYOTA', Model: 'RAV4' },
      { Manufacturer: 'Toyota', NHTSACampaignNumber: '26V222000', parkIt: false, parkOutSide: false, overTheAirUpdate: true, ReportReceivedDate: '02/08/2026', Component: 'BACK OVER PREVENTION', Summary: 'FIXTURE — the rearview camera image may not display.', Consequence: 'Reduced rear visibility increases the risk of a crash.', Remedy: 'Software update, free of charge.', ModelYear: '2026', Make: 'TOYOTA', Model: 'RAV4' },
    ] }];
  }
  if (p.includes('/menu/model')) {
    const items = EPA_MODELS[(u.searchParams.get('make') ?? '').toLowerCase()] ?? [];
    return [200, items.length === 1 ? { menuItem: { text: items[0], value: items[0] } } : { menuItem: items.map((x) => ({ text: x, value: x })) }];
  }
  if (p.includes('/menu/options')) {
    const model = u.searchParams.get('model');
    const items = Object.entries(EPA).filter(([, v]) => v.model === model).map(([id, v]) => ({ text: v.text, value: id }));
    return [200, items.length === 1 ? { menuItem: items[0] } : { menuItem: items }];
  }
  if ((m = p.match(/\/vehicle\/(\d+)$/))) {
    const v = EPA[m[1]];
    return v ? [200, { id: m[1], year: 2026, make: 'X', ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x)])) }] : [200, {}];
  }
  return [404, { error: 'no fixture' }];
};

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const [code, body] = api(u);
    return setTimeout(() => send(res, code, body), 40);
  }
  const file = join(dist, u.pathname === '/' ? 'index.html' : u.pathname);
  try {
    send(res, 200, await readFile(file), TYPES[extname(file)] ?? 'application/octet-stream');
  } catch {
    send(res, 200, await readFile(join(dist, 'index.html')), 'text/html');
  }
}).listen(port, () => console.log(`mock server on http://localhost:${port}${fail.size ? ` (failing: ${[...fail]})` : ''}`));
