import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Claim, Report } from '../shared/types';
import { ClaimModal } from '../src/components/ClaimModal';
import { SightingModal } from '../src/components/SightingModal';
import { ToastProvider } from '../src/context/ToastContext';
import { MyReportsPage } from '../src/pages/MyReportsPage';
import { NotificationsPage } from '../src/pages/NotificationsPage';

const apiMocks = vi.hoisted(() => ({
  fetchVerificationQuestionsApi: vi.fn(async () => ({
    questions: [
      {
        id: 'q1',
        prompt: 'What sticker is inside the laptop pocket?',
        hint: 'Space theme',
      },
    ],
  })),
  submitClaimApi: vi.fn(),
  submitSightingApi: vi.fn(),
  reviewClaimApi: vi.fn(async () => ({
    claim: {
      id: 'claim-1',
      reportId: 'rep-1',
      reportTitle: 'Found Navy Canvas Backpack',
      reportOwnerId: 'owner-1',
      claimantId: 'claimant-1',
      claimantName: 'Riya',
      description: 'This is my backpack lost on Friday morning.',
      evidenceImages: [],
      discoveryLocation: { lat: 12.97, lng: 77.59, approximateLabel: 'Indiranagar' },
      discoveryTime: '2026-12-08T08:00:00.000Z',
      answers: [
        {
          questionId: 'q1',
          prompt: 'What sticker is inside?',
          answer: 'Saturn rocket sticker',
        },
      ],
      status: 'approved',
      createdAt: '2026-12-08T10:00:00.000Z',
      updatedAt: '2026-12-08T10:05:00.000Z',
    },
  })),
  updateReportStatusApi: vi.fn(async (_id: string, status: string) => ({
    report: {
      id: 'rep-1',
      reporterId: 'owner-1',
      reporterName: 'Sam',
      category: 'belongings',
      reportType: 'found',
      urgency: 'normal',
      title: 'Found Navy Canvas Backpack',
      description: 'Found near Indiranagar metro station.',
      tags: ['navy', 'backpack'],
      attributes: { objectType: 'Backpack', primaryColor: 'Navy' },
      images: [],
      location: { lat: 12.9716, lng: 77.5946, approximateLabel: 'Indiranagar' },
      incidentAt: '2026-12-08T09:00:00.000Z',
      status,
      hasVerificationQuestions: true,
      verificationQuestionCount: 1,
      sightingsCount: 0,
      matchesCount: 0,
      createdAt: '2026-12-08T09:10:00.000Z',
      updatedAt: '2026-12-08T10:10:00.000Z',
    },
  })),
}));

const firestoreMocks = vi.hoisted(() => ({
  DEFAULT_ALERT_PREFERENCES: {
    enabled: false,
    categories: ['vehicles', 'pets'],
    centerLat: 12.9716,
    centerLng: 77.5946,
    locationLabel: '',
    radiusKm: 10,
    pushEnabled: false,
    maxAlertsPerDay: 10,
  },
  fetchUserNotifications: vi.fn(async () => []),
  markNotificationAsRead: vi.fn(async () => undefined),
  updateAlertPreferences: vi.fn(async () => undefined),
  fetchMyReports: vi.fn(),
  fetchIncomingClaims: vi.fn(),
  fetchSubmittedClaims: vi.fn(async () => []),
}));

vi.mock('../src/config/firebase', () => ({
  isFirebaseConfigured: true,
  isGoogleMapsConfigured: false,
  googleMapsApiKey: '',
  fcmVapidKey: '',
  app: null,
  auth: null,
  db: null,
  storage: null,
  getMessagingSafe: async () => null,
}));

const stableAuth = vi.hoisted(() => ({
  user: { uid: 'owner-1', email: 'owner@example.com' },
  profile: {
    uid: 'owner-1',
    email: 'owner@example.com',
    displayName: 'Owner',
    role: 'member' as const,
    alertPreferences: {
      enabled: true,
      categories: ['vehicles', 'pets'] as Array<'vehicles' | 'pets' | 'belongings'>,
      centerLat: 12.9716,
      centerLng: 77.5946,
      locationLabel: 'Indiranagar',
      radiusKm: 12,
      pushEnabled: false,
      maxAlertsPerDay: 8,
    },
    createdAt: '2026-12-08T00:00:00.000Z',
    updatedAt: '2026-12-08T00:00:00.000Z',
  },
  loading: false,
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOutUser: vi.fn(),
  refreshProfile: vi.fn(async () => undefined),
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => stableAuth,
}));

vi.mock('../src/services/api.service', () => apiMocks);
vi.mock('../src/services/firestore.service', () => firestoreMocks);

const sampleReport: Report = {
  id: 'rep-1',
  reporterId: 'owner-1',
  reporterName: 'Sam',
  category: 'belongings',
  reportType: 'found',
  urgency: 'normal',
  title: 'Found Navy Canvas Backpack',
  description: 'Found near Indiranagar metro station.',
  tags: ['navy', 'backpack'],
  attributes: { objectType: 'Backpack', primaryColor: 'Navy' },
  images: [],
  location: { lat: 12.9716, lng: 77.5946, approximateLabel: 'Indiranagar' },
  incidentAt: '2026-12-08T09:00:00.000Z',
  status: 'active',
  hasVerificationQuestions: true,
  verificationQuestionCount: 1,
  sightingsCount: 0,
  matchesCount: 0,
  createdAt: '2026-12-08T09:10:00.000Z',
  updatedAt: '2026-12-08T09:10:00.000Z',
};

describe('Modals Accessibility, Alert Preferences & Claims Review Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestoreMocks.fetchMyReports.mockResolvedValue([sampleReport]);
    firestoreMocks.fetchIncomingClaims.mockResolvedValue([
      {
        id: 'claim-1',
        reportId: 'rep-1',
        reportTitle: 'Found Navy Canvas Backpack',
        reportOwnerId: 'owner-1',
        claimantId: 'claimant-1',
        claimantName: 'Riya',
        description: 'This is my backpack lost on Friday morning.',
        evidenceImages: [],
        discoveryLocation: { lat: 12.97, lng: 77.59, approximateLabel: 'Indiranagar' },
        discoveryTime: '2026-12-08T08:00:00.000Z',
        answers: [
          {
            questionId: 'q1',
            prompt: 'What sticker is inside?',
            answer: 'Saturn rocket sticker',
          },
        ],
        status: 'pending',
        createdAt: '2026-12-08T10:00:00.000Z',
        updatedAt: '2026-12-08T10:00:00.000Z',
      } satisfies Claim,
    ]);
  });

  it('closes SightingModal when pressing Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <ToastProvider>
        <SightingModal
          report={sampleReport}
          open
          onClose={onClose}
          onSubmitted={vi.fn()}
        />
      </ToastProvider>,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(/Observation Location/i)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders ClaimModal prompt-only questions and supports Escape dismissal', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <ToastProvider>
        <ClaimModal
          report={sampleReport}
          open
          onClose={onClose}
          onSubmitted={vi.fn()}
        />
      </ToastProvider>,
    );

    expect(
      await screen.findByLabelText(/1\. What sticker is inside the laptop pocket\?/i),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('exposes accessible labels and saves alert preferences in NotificationsPage', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <NotificationsPage />
        </ToastProvider>
      </MemoryRouter>,
    );

    const radiusInput = await screen.findByLabelText(/Radius \(km\)/i);
    const maxAlertsInput = screen.getByLabelText(/Max Alerts \/ Day/i);

    expect(radiusInput).toHaveValue(12);
    expect(maxAlertsInput).toHaveValue(8);
    expect(screen.getByLabelText(/Alert Watch Area/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save Preferences/i }));

    await waitFor(() => {
      expect(firestoreMocks.updateAlertPreferences).toHaveBeenCalledWith(
        'owner-1',
        expect.objectContaining({ radiusKm: 12, maxAlertsPerDay: 8 }),
      );
    });
  });

  it('allows approving claims and marking reports recovered in MyReportsPage', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ToastProvider>
          <MyReportsPage />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(/This is my backpack lost on Friday morning/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Approve & Mark Recovered/i }),
    );
    await waitFor(() => {
      expect(apiMocks.reviewClaimApi).toHaveBeenCalledWith(
        'claim-1',
        'approved',
        undefined,
      );
    });

    await user.click(screen.getByRole('button', { name: /^Close$/i }));
    await waitFor(() => {
      expect(apiMocks.updateReportStatusApi).toHaveBeenCalledWith('rep-1', 'closed');
    });
  });
});
