import { describe, expect, it } from 'vitest';
import { detectCgmVendor } from './cgm';

describe('cgm vendor detection', () => {
  it('recognises a Dexcom Clarity export', () => {
    const csv = [
      'Index,Timestamp (YYYY-MM-DDThh:mm:ss),Event Type,Event Subtype,Patient Info,Device Info,Glucose Value (mg/dL),Insulin Value (u)',
      '1,2026-11-01T08:00:00,EGV,,,,120,',
    ].join('\n');
    const match = detectCgmVendor(csv);
    expect(match).toMatchObject({ vendor: 'dexcom', timeIndex: 1, valueIndex: 6, mmol: false });
  });

  it('recognises a LibreView export in mmol/L', () => {
    const csv = [
      'Device,Serial Number,Device Timestamp,Record Type,Historic Glucose mmol/L,Scan Glucose mmol/L,Notes',
      'FreeStyle Libre,123,01-11-2026 08:00,0,6.1,,',
    ].join('\n');
    const match = detectCgmVendor(csv);
    expect(match).toMatchObject({ vendor: 'libre', timeIndex: 2, valueIndex: 4, mmol: true });
  });

  it('recognises Nightscout JSON', () => {
    const match = detectCgmVendor('[{"_id":"1","sgv":132,"date":1762000000000}]');
    expect(match?.vendor).toBe('nightscout');
  });

  it('stays quiet for an unknown file', () => {
    expect(detectCgmVendor('when,reading\n2026-11-01T08:00:00,118')).toBeNull();
    expect(detectCgmVendor('')).toBeNull();
  });
});
