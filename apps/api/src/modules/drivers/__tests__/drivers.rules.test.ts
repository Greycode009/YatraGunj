import { allRequiredDocumentsApproved, buildChecklist, DRIVER_TRANSITIONS } from '../drivers.rules';

const allDocs = (status: 'PENDING' | 'APPROVED' | 'REJECTED') =>
  (['DRIVING_LICENSE', 'VEHICLE_BLUEBOOK', 'VEHICLE_PHOTO', 'CITIZENSHIP'] as const).map((type) => ({ type, status }));

describe('buildChecklist', () => {
  it('lists everything missing for a brand-new driver', () => {
    const checklist = buildChecklist({ name: null, licenseNumber: null, hasVehicle: false, documents: [] });
    expect(checklist).toEqual({
      hasName: false,
      hasLicenseNumber: false,
      hasVehicle: false,
      missingDocuments: ['DRIVING_LICENSE', 'VEHICLE_BLUEBOOK', 'VEHICLE_PHOTO', 'CITIZENSHIP'],
      rejectedDocuments: [],
      canSubmit: false,
    });
  });

  it('allows submit when everything is present', () => {
    const checklist = buildChecklist({ name: 'Ram', licenseNumber: 'L-1', hasVehicle: true, documents: allDocs('PENDING') });
    expect(checklist.canSubmit).toBe(true);
  });

  it('blocks submit while a document is still rejected', () => {
    const docs = allDocs('APPROVED');
    docs[0] = { type: 'DRIVING_LICENSE', status: 'REJECTED' };
    const checklist = buildChecklist({ name: 'Ram', licenseNumber: 'L-1', hasVehicle: true, documents: docs });
    expect(checklist.rejectedDocuments).toEqual(['DRIVING_LICENSE']);
    expect(checklist.canSubmit).toBe(false);
  });

  it('treats a whitespace-only name as missing', () => {
    expect(buildChecklist({ name: '  ', licenseNumber: 'L', hasVehicle: true, documents: allDocs('PENDING') }).hasName).toBe(false);
  });
});

describe('allRequiredDocumentsApproved', () => {
  it('needs every required document approved', () => {
    expect(allRequiredDocumentsApproved(allDocs('APPROVED'))).toBe(true);
    expect(allRequiredDocumentsApproved(allDocs('PENDING'))).toBe(false);
    expect(allRequiredDocumentsApproved(allDocs('APPROVED').slice(1))).toBe(false);
  });
});

describe('DRIVER_TRANSITIONS', () => {
  it('only allows approval from review', () => {
    expect(DRIVER_TRANSITIONS.approve.from).toEqual(['PENDING_REVIEW']);
  });

  it('lets rejected drivers resubmit', () => {
    expect(DRIVER_TRANSITIONS.submit.from).toContain('REJECTED');
  });
});
