/**
 * A small built-in index of makes and well-known model names. It only powers instant,
 * typo-tolerant suggestions; the authoritative model list for any make and year always
 * comes from NHTSA vPIC at runtime.
 */
export const MAKES: { name: string; alias?: string[]; popular?: boolean }[] = [
  { name: 'Acura' }, { name: 'Alfa Romeo', alias: ['alfa'] }, { name: 'Aston Martin', alias: ['aston'] }, { name: 'Audi', popular: true },
  { name: 'Bentley' }, { name: 'BMW', popular: true }, { name: 'Buick' }, { name: 'Cadillac', alias: ['caddy'] },
  { name: 'Chevrolet', alias: ['chevy', 'chev'], popular: true }, { name: 'Chrysler' }, { name: 'Dodge' }, { name: 'Ferrari' },
  { name: 'Fiat' }, { name: 'Ford', popular: true }, { name: 'Genesis' }, { name: 'GMC' },
  { name: 'Honda', popular: true }, { name: 'Hyundai', alias: ['hyundia', 'hundai'], popular: true }, { name: 'Infiniti' }, { name: 'Jaguar' },
  { name: 'Jeep', popular: true }, { name: 'Kia', popular: true }, { name: 'Lamborghini' }, { name: 'Land Rover', alias: ['landrover', 'range rover'] },
  { name: 'Lexus', popular: true }, { name: 'Lincoln' }, { name: 'Lucid' }, { name: 'Maserati' },
  { name: 'Mazda', popular: true }, { name: 'McLaren' }, { name: 'Mercedes-Benz', alias: ['mercedes', 'benz', 'merc', 'mb'], popular: true }, { name: 'MINI', alias: ['mini cooper'] },
  { name: 'Mitsubishi' }, { name: 'Nissan', popular: true }, { name: 'Polestar' }, { name: 'Porsche' },
  { name: 'Ram', alias: ['dodge ram'], popular: true }, { name: 'Rivian' }, { name: 'Rolls-Royce', alias: ['rolls'] }, { name: 'Subaru', popular: true },
  { name: 'Tesla', popular: true }, { name: 'Toyota', popular: true }, { name: 'Volkswagen', alias: ['vw', 'volkswagon'], popular: true }, { name: 'Volvo' },
];

/** Well-known nameplates → make. Lets "civic" or "rav 4" work without typing the make. */
export const POPULAR_MODELS: [string, string][] = [
  ['Toyota', 'Camry'], ['Toyota', 'Corolla'], ['Toyota', 'RAV4'], ['Toyota', 'Highlander'], ['Toyota', 'Tacoma'], ['Toyota', 'Tundra'], ['Toyota', '4Runner'], ['Toyota', 'Prius'], ['Toyota', 'Sienna'], ['Toyota', 'Grand Highlander'], ['Toyota', 'Corolla Cross'], ['Toyota', 'Crown'], ['Toyota', 'bZ4X'], ['Toyota', 'Sequoia'], ['Toyota', 'GR86'], ['Toyota', 'Supra'],
  ['Honda', 'Civic'], ['Honda', 'Accord'], ['Honda', 'CR-V'], ['Honda', 'HR-V'], ['Honda', 'Pilot'], ['Honda', 'Odyssey'], ['Honda', 'Passport'], ['Honda', 'Ridgeline'], ['Honda', 'Prologue'],
  ['Ford', 'F-150'], ['Ford', 'Escape'], ['Ford', 'Explorer'], ['Ford', 'Bronco'], ['Ford', 'Bronco Sport'], ['Ford', 'Mustang'], ['Ford', 'Mustang Mach-E'], ['Ford', 'Maverick'], ['Ford', 'Ranger'], ['Ford', 'Expedition'], ['Ford', 'Edge'], ['Ford', 'F-150 Lightning'], ['Ford', 'Super Duty'],
  ['Chevrolet', 'Silverado'], ['Chevrolet', 'Equinox'], ['Chevrolet', 'Malibu'], ['Chevrolet', 'Tahoe'], ['Chevrolet', 'Suburban'], ['Chevrolet', 'Traverse'], ['Chevrolet', 'Trax'], ['Chevrolet', 'Trailblazer'], ['Chevrolet', 'Colorado'], ['Chevrolet', 'Camaro'], ['Chevrolet', 'Corvette'], ['Chevrolet', 'Blazer'], ['Chevrolet', 'Bolt'], ['Chevrolet', 'Equinox EV'], ['Chevrolet', 'Blazer EV'],
  ['Nissan', 'Altima'], ['Nissan', 'Sentra'], ['Nissan', 'Rogue'], ['Nissan', 'Pathfinder'], ['Nissan', 'Frontier'], ['Nissan', 'Kicks'], ['Nissan', 'Murano'], ['Nissan', 'Leaf'], ['Nissan', 'Ariya'], ['Nissan', 'Titan'], ['Nissan', 'Versa'], ['Nissan', 'Armada'],
  ['Hyundai', 'Elantra'], ['Hyundai', 'Sonata'], ['Hyundai', 'Tucson'], ['Hyundai', 'Santa Fe'], ['Hyundai', 'Palisade'], ['Hyundai', 'Kona'], ['Hyundai', 'Ioniq 5'], ['Hyundai', 'Ioniq 6'], ['Hyundai', 'Venue'], ['Hyundai', 'Santa Cruz'],
  ['Kia', 'Telluride'], ['Kia', 'Sportage'], ['Kia', 'Sorento'], ['Kia', 'Forte'], ['Kia', 'K5'], ['Kia', 'Seltos'], ['Kia', 'Soul'], ['Kia', 'Carnival'], ['Kia', 'EV6'], ['Kia', 'EV9'], ['Kia', 'Niro'],
  ['Subaru', 'Outback'], ['Subaru', 'Forester'], ['Subaru', 'Crosstrek'], ['Subaru', 'Ascent'], ['Subaru', 'Impreza'], ['Subaru', 'WRX'], ['Subaru', 'Legacy'], ['Subaru', 'Solterra'],
  ['Mazda', 'CX-5'], ['Mazda', 'CX-30'], ['Mazda', 'CX-50'], ['Mazda', 'CX-90'], ['Mazda', 'CX-70'], ['Mazda', 'Mazda3'], ['Mazda', 'MX-5 Miata'],
  ['Jeep', 'Wrangler'], ['Jeep', 'Grand Cherokee'], ['Jeep', 'Cherokee'], ['Jeep', 'Compass'], ['Jeep', 'Gladiator'], ['Jeep', 'Wagoneer'],
  ['Ram', '1500'], ['Ram', '2500'], ['Ram', 'ProMaster'],
  ['Tesla', 'Model 3'], ['Tesla', 'Model Y'], ['Tesla', 'Model S'], ['Tesla', 'Model X'], ['Tesla', 'Cybertruck'],
  ['Volkswagen', 'Jetta'], ['Volkswagen', 'Tiguan'], ['Volkswagen', 'Atlas'], ['Volkswagen', 'Taos'], ['Volkswagen', 'Golf GTI'], ['Volkswagen', 'ID.4'],
  ['BMW', '3 Series'], ['BMW', '5 Series'], ['BMW', 'X3'], ['BMW', 'X5'], ['BMW', 'X1'], ['BMW', 'i4'], ['BMW', 'iX'],
  ['Mercedes-Benz', 'C-Class'], ['Mercedes-Benz', 'E-Class'], ['Mercedes-Benz', 'GLC'], ['Mercedes-Benz', 'GLE'],
  ['Audi', 'A4'], ['Audi', 'Q5'], ['Audi', 'Q7'], ['Audi', 'Q3'], ['Audi', 'A6'],
  ['Lexus', 'RX'], ['Lexus', 'NX'], ['Lexus', 'ES'], ['Lexus', 'GX'], ['Lexus', 'TX'],
  ['GMC', 'Sierra'], ['GMC', 'Yukon'], ['GMC', 'Acadia'], ['GMC', 'Terrain'], ['GMC', 'Canyon'],
  ['Dodge', 'Durango'], ['Dodge', 'Charger'], ['Dodge', 'Hornet'], ['Chrysler', 'Pacifica'],
  ['Acura', 'MDX'], ['Acura', 'RDX'], ['Acura', 'Integra'], ['Acura', 'TLX'],
  ['Buick', 'Enclave'], ['Buick', 'Encore GX'], ['Buick', 'Envista'], ['Cadillac', 'Escalade'], ['Cadillac', 'Lyriq'], ['Cadillac', 'XT5'],
  ['Volvo', 'XC90'], ['Volvo', 'XC60'], ['Volvo', 'XC40'], ['Mitsubishi', 'Outlander'], ['Lincoln', 'Aviator'], ['Lincoln', 'Nautilus'],
  ['Genesis', 'GV70'], ['Genesis', 'GV80'], ['Genesis', 'G70'], ['Porsche', 'Macan'], ['Porsche', 'Cayenne'], ['Porsche', '911'], ['Rivian', 'R1S'], ['Rivian', 'R1T'],
];

/** Default model year: the current calendar year (the newest year with broad government data). */
export const defaultYear = (now = new Date()) => now.getFullYear();
export const yearOptions = (now = new Date()) => {
  const top = now.getFullYear() + 1;
  return Array.from({ length: top - 2000 + 1 }, (_, i) => top - i);
};
