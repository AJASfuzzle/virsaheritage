import { describe, it, expect } from 'vitest';
import { reliefStates, REGIONS, projectPoint, containsPoint, focusFrame } from './relief-data';
describe('unified relief map', () => {
  it('retains all 36 distinct state and territory boundaries', () => { expect(reliefStates).toHaveLength(36); expect(new Set(reliefStates.map(s => s.name)).size).toBe(36); });
  it('places every state in a selectable region', () => { reliefStates.forEach(s => expect(REGIONS).toContain(s.region)); });
  it('projects north upward and east rightward', () => { expect(projectPoint(82,23)).toEqual([0,0]); expect(projectPoint(83,24)[0]).toBeGreaterThan(0); expect(projectPoint(83,24)[1]).toBeLessThan(0); });
  it('keeps Jaipur inside Rajasthan and Hampi inside Karnataka', () => { expect(containsPoint('Rajasthan',75.787,26.912)).toBe(true); expect(containsPoint('Karnataka',76.46,15.335)).toBe(true); expect(containsPoint('Karnataka',75.787,26.912)).toBe(false); });
  it('zooms toward a selected state, and fits the whole country on a narrow screen', () => { expect(focusFrame(['Karnataka']).distance).toBeLessThan(focusFrame([]).distance); expect(focusFrame([],0.6).distance).toBeGreaterThan(focusFrame([],1.5).distance); });
});
