import { describe, expect, it } from 'vitest';
import { pmt, fuelCost, mpgToL100 } from '../src/lib/calc';
import { validateVin, vinCheckDigit, looksLikeVin } from '../src/lib/vin';
import { modelMatches, pickModels } from '../src/lib/match';
import { parseQuery, rankModels } from '../src/lib/search';
import { parseEpaVehicle, parseNhtsaDate, parseRating, parseRecall } from '../src/lib/api';
import { bodyFrom, transShort, driveShort, engineText } from '../src/lib/vehicle';
import { parseCompareParam, compareParam } from '../src/lib/state';
import { titleCase, slug } from '../src/lib/util';
import { SAMPLE_VIN } from '../src/pages/home';

describe('pmt', () => {
  it('matches the spec example', () => expect(pmt(20000, 6, 60)).toBeCloseTo(386.66, 2));
  it('handles 0% APR without dividing by zero', () => expect(pmt(12000, 0, 60)).toBe(200));
  it('returns 0 for no loan', () => expect(pmt(0, 7, 60)).toBe(0));
});

describe('fuelCost', () => {
  const a = { milesPerYear: 12000, years: 5, fuelPrice: 3.2, elecPrice: 0.17 };
  it('gas: +8,000 mi/yr at 32 mpg, $3.20 raises the 5-year cost by exactly $4,000', () => {
    const base = fuelCost({ kind: 'gas', mpg: 32 }, a)!;
    const more = fuelCost({ kind: 'gas', mpg: 32 }, { ...a, milesPerYear: 20000 })!;
    expect(more - base).toBeCloseTo(4000, 6);
  });
  it('ev uses kWh/100 mi', () => expect(fuelCost({ kind: 'ev', kwhPer100: 30 }, a)).toBeCloseTo(60000 * 0.3 * 0.17, 6));
  it('returns null without an efficiency figure', () => expect(fuelCost({ kind: 'gas', mpg: null }, a)).toBeNull());
  it('converts mpg to L/100 km', () => expect(mpgToL100(30)).toBeCloseTo(7.84, 2));
});

describe('VIN', () => {
  it('accepts the spec’s X check digit VIN', () => expect(validateVin('1M8GDM9AXKP042788').ok).toBe(true));
  it('accepts the home page sample VIN', () => expect(validateVin(SAMPLE_VIN).ok).toBe(true));
  it('explains bad VINs specifically', () => {
    const o = validateVin('1M8GDM9AXKPO42788');
    expect(o.ok).toBe(false);
    expect(!o.ok && o.msg).toMatch(/I, O or Q/);
    const short = validateVin('ABC');
    expect(!short.ok && short.msg).toMatch(/has 3/);
    const wrong = validateVin('1M8GDM9A1KP042788');
    expect(!wrong.ok && wrong.checkDigitOnly).toBe(true);
    expect(!wrong.ok && wrong.msg).toMatch(/“X”/);
  });
  it('computes check digits', () => expect(vinCheckDigit('11111111111111111')).toBe('1'));
  it('detects VIN-like input', () => {
    expect(looksLikeVin('1HGCM82633A004352')).toBe(true);
    expect(looksLikeVin('toyota rav4')).toBe(false);
  });
});

describe('model matching across agencies', () => {
  it('matches EPA and NHTSA spellings', () => {
    expect(modelMatches('F150 Pickup 4WD', 'F-150')).toBe(true);
    expect(modelMatches('RAV4 Hybrid AWD', 'RAV4')).toBe(true);
    expect(modelMatches('CR-V AWD', 'CR-V')).toBe(true);
    expect(modelMatches('Model 3 Long Range AWD', 'Model 3')).toBe(true);
  });
  it('respects word boundaries', () => {
    expect(modelMatches('Model 30', 'Model 3')).toBe(false);
    expect(modelMatches('Camry Solara', 'Camry')).toBe(true);
    expect(modelMatches('Corolla Cross', 'Cross')).toBe(false);
    expect(modelMatches('Accord', 'Accord Hybrid')).toBe(false);
  });
  it('puts exact matches first', () => expect(pickModels(['RAV4 AWD', 'RAV4', 'Camry'], (x) => x, 'RAV4')).toEqual(['RAV4', 'RAV4 AWD']));
});

describe('parseQuery', () => {
  it('reads year, make and model', () => {
    const p = parseQuery('2024 Toyota RAV4');
    expect([p.year, p.make, p.guessedModel]).toEqual([2024, 'Toyota', 'RAV4']);
  });
  it('corrects make typos', () => {
    const p = parseQuery('toyta camry 2022');
    expect(p.make).toBe('Toyota');
    expect(p.year).toBe(2022);
    expect(p.corrections[0]).toEqual({ typed: 'toyta', meant: 'Toyota' });
    expect(p.guessedModel).toBe('Camry');
  });
  it('finds the make from a model alone', () => {
    expect(parseQuery('civic').make).toBe('Honda');
    expect(parseQuery('rav 4').guessedModel).toBe('RAV4');
    expect(parseQuery('f-150').make).toBe('Ford');
  });
  it('handles aliases and two-word makes', () => {
    expect(parseQuery('chevy silverado').make).toBe('Chevrolet');
    expect(parseQuery('land rover defender').make).toBe('Land Rover');
  });
  it('routes VINs', () => expect(parseQuery('1hgcm82633a004352').vin).toBe('1HGCM82633A004352'));
  it('ranks vPIC models', () => expect(rankModels(['Corolla', 'Corolla Cross', 'Camry', 'Crown'], 'corola')[0]).toBe('Corolla'));
});

describe('parsers (defensive against agency quirks)', () => {
  it('parses EPA strings into numbers and kinds', () => {
    const gas = parseEpaVehicle({ id: '47000', model: 'RAV4 AWD', atvType: '', fuelType: 'Regular', city08: '27', highway08: '34', comb08: '30', displ: '2.5', cylinders: '4', trany: 'Automatic (S8)', drive: 'All-Wheel Drive', VClass: 'Small Sport Utility Vehicle 4WD', fuelCost08: '2050', tCharger: '', sCharger: '' });
    expect(gas.kind).toBe('gas');
    expect(gas.mpg.comb).toBe(30);
    expect(engineText(gas)).toBe('2.5L 4-cylinder');
    const ev = parseEpaVehicle({ id: '1', model: 'Ioniq 5', atvType: 'EV', fuelType: 'Electricity', comb08: '114', range: '266', combE: '30', displ: '', charge240: '7.3' });
    expect([ev.kind, ev.rangeMi, ev.mpge, ev.mpg.comb, ev.kwhPer100]).toEqual(['ev', 266, 114, null, 30]);
    const hyb = parseEpaVehicle({ id: '2', atvType: 'Hybrid', fuelType: 'Regular', comb08: '39' });
    expect(hyb.kind).toBe('hybrid');
  });
  it('parses NHTSA ratings including "Not Rated"', () => {
    const r = parseRating({ VehicleId: 19000, VehicleDescription: '2024 Toyota RAV4 SUV AWD', OverallRating: '5', OverallFrontCrashRating: '4', OverallSideCrashRating: '5', RolloverRating: 'Not Rated', RolloverPossibility: 0.115, NHTSAForwardCollisionWarning: 'Standard', ComplaintsCount: 42 });
    expect([r.overall, r.frontal, r.rollover, r.rolloverRisk, r.features.fcw, r.complaints]).toEqual([5, 4, null, 0.115, 'Standard', 42]);
  });
  it('parses NHTSA day-first dates', () => {
    expect(parseNhtsaDate('14/03/2024')!.getMonth()).toBe(2);
    expect(parseNhtsaDate('02/08/2024')!.getMonth()).toBe(7);
    expect(parseNhtsaDate('/Date(1700000000000-0500)/')!.getFullYear()).toBe(2023);
    expect(parseNhtsaDate('')).toBeNull();
  });
  it('parses recalls', () => {
    const r = parseRecall({ NHTSACampaignNumber: '24V123000', ReportReceivedDate: '14/03/2024', Component: 'BACK OVER PREVENTION:DISPLAY', Summary: 's', Consequence: 'c', Remedy: 'r', parkIt: false, overTheAirUpdate: true });
    expect(r.campaign).toBe('24V123000');
    expect(r.component).toBe('Back Over Prevention › Display');
    expect(r.overTheAir).toBe(true);
  });
});

describe('presentation helpers', () => {
  it('shortens transmissions and drivetrains', () => {
    expect(transShort('Automatic (AV-S8)')).toBe('CVT');
    expect(transShort('Automatic (S10)')).toBe('10-speed automatic');
    expect(transShort('Automatic (A1)')).toBe('1-speed direct drive');
    expect(transShort('Manual 6-spd')).toBe('6-speed manual');
    expect(driveShort('All-Wheel Drive')).toBe('AWD');
    expect(driveShort('Part-time 4-Wheel Drive')).toBe('4WD');
  });
  it('guesses body type for silhouettes', () => {
    expect(bodyFrom([], [], '2024 Ford F-150 PU/SuperCrew 4WD')).toBe('truck');
    expect(bodyFrom([], [], '2024 Toyota RAV4 SUV AWD')).toBe('suv');
    expect(bodyFrom([], [], 'Accord')).toBe('sedan');
  });
  it('title-cases agency names', () => {
    expect(titleCase('TOYOTA')).toBe('Toyota');
    expect(titleCase('BMW')).toBe('BMW');
    expect(titleCase('MERCEDES-BENZ')).toBe('Mercedes-Benz');
    expect(slug('Mercedes-Benz')).toBe('mercedes-benz');
  });
  it('round-trips compare links', () => {
    const refs = [{ year: 2024, make: 'Toyota', model: 'RAV4' }, { year: 2024, make: 'Land Rover', model: 'Range Rover Sport' }];
    expect(parseCompareParam(compareParam(refs))).toEqual(refs);
  });
});
