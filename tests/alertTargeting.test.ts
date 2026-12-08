import { describe, expect, it } from 'vitest';
import { isUserEligibleForAlert } from '../functions/src/services/alert.service';
import type { Report, UserProfile } from '../shared/types';

describe('8. Targeted Community Alert Triggers, Geo-Fence, Deduplication & Rate Limits', () => {
  const baseUser: Pick<UserProfile, 'uid' | 'alertPreferences'> = {
    uid: 'neighbor-1',
    alertPreferences: {
      enabled: true,
      categories: ['vehicles', 'pets'],
      centerLat: 12.9716,
      centerLng: 77.5946,
      locationLabel: 'Indiranagar',
      radiusKm: 10,
      pushEnabled: true,
      maxAlertsPerDay: 5,
    },
  };

  const stolenMotorcycle: Pick<Report, 'reporterId' | 'category' | 'location'> = {
    reporterId: 'owner-1',
    category: 'vehicles',
    location: {
      lat: 12.978,
      lng: 77.601,
      approximateLabel: 'Ulsoor',
      radiusKm: 10,
    },
  };

  it('notifies nearby opted-in user subscribed to the report category', () => {
    expect(isUserEligibleForAlert(baseUser, stolenMotorcycle, 10, 0, false)).toBe(true);
  });

  it('blocks duplicate alerts and daily rate-limit overflow', () => {
    expect(isUserEligibleForAlert(baseUser, stolenMotorcycle, 10, 0, true)).toBe(false);
    expect(isUserEligibleForAlert(baseUser, stolenMotorcycle, 10, 5, false)).toBe(false);
  });

  it('excludes the original reporter, unsubscribed categories, and distant users', () => {
    expect(
      isUserEligibleForAlert(
        { ...baseUser, uid: 'owner-1' },
        stolenMotorcycle,
        10,
        0,
        false,
      ),
    ).toBe(false);

    expect(
      isUserEligibleForAlert(
        baseUser,
        { ...stolenMotorcycle, category: 'belongings' },
        10,
        0,
        false,
      ),
    ).toBe(false);

    expect(
      isUserEligibleForAlert(
        baseUser,
        {
          ...stolenMotorcycle,
          location: { lat: 19.076, lng: 72.8777, approximateLabel: 'Mumbai' },
        },
        10,
        0,
        false,
      ),
    ).toBe(false);
  });
});
