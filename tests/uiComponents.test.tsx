import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ReportCard } from '../src/components/ReportCard';
import { MatchExplanationCard } from '../src/components/MatchExplanationCard';
import { HeroRecoverySimulator } from '../src/components/HeroRecoverySimulator';
import { ReportWizardPage } from '../src/pages/ReportWizardPage';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import type { MatchResult, Report } from '../shared/types';

vi.mock('../src/config/firebase', () => ({
  isFirebaseConfigured: false,
  isGoogleMapsConfigured: false,
  googleMapsApiKey: '',
  fcmVapidKey: '',
  app: null,
  auth: null,
  db: null,
  storage: null,
  getMessagingSafe: async () => null,
}));

describe('6 & UI Verification: Unified Report Card, Explainable Match, Dynamic Wizard, and Security Rules', () => {
  it('renders unified ReportCard across categories with reference type disclosure', () => {
    const report: Report = {
      id: 'rep-101',
      reporterId: 'u1',
      reporterName: 'Sam',
      category: 'vehicles',
      reportType: 'stolen',
      urgency: 'critical',
      title: 'Matte Grey Yamaha MT-07',
      description: 'Parked near Indiranagar Metro.',
      tags: ['yamaha', 'motorcycle'],
      attributes: { vehicleType: 'Motorcycle', make: 'Yamaha', colour: 'Matte Grey' },
      images: [{ url: 'https://example.com/moto.jpg', referenceType: 'rough_sketch' }],
      location: { lat: 12.97, lng: 77.59, approximateLabel: 'Indiranagar' },
      incidentAt: '2026-12-08T09:00:00.000Z',
      status: 'active',
      hasVerificationQuestions: true,
      verificationQuestionCount: 1,
      sightingsCount: 2,
      matchesCount: 1,
      createdAt: '2026-12-08T09:10:00.000Z',
      updatedAt: '2026-12-08T09:10:00.000Z',
    };

    render(
      <MemoryRouter>
        <ReportCard report={report} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Matte Grey Yamaha MT-07')).toBeInTheDocument();
    expect(screen.getByText('Urgent Alert')).toBeInTheDocument();
    expect(screen.getByText('Rough Sketch / Drawing')).toBeInTheDocument();
    expect(screen.getByText('2 sightings')).toBeInTheDocument();
  });

  it('renders MatchExplanationCard with positive signals and limitations', () => {
    const match: MatchResult = {
      targetReportId: 'rep-202',
      score: 78,
      confidenceBand: 'high',
      explanation: 'Species matches ("Dog" vs "Dog").',
      evidenceSignals: [
        { field: 'species', kind: 'matched', weight: 28, detail: 'Species matches ("Dog" vs "Dog").' },
      ],
      limitationNote: 'Similarity is not verified ownership.',
      createdAt: '2026-12-08T10:00:00.000Z',
    };

    render(
      <MemoryRouter>
        <MatchExplanationCard match={match} />
      </MemoryRouter>,
    );

    expect(screen.getByText(/high match \(78\/100\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Similarity is not verified ownership/i)).toBeInTheDocument();
  });

  it('dynamically updates report types and form attributes when switching categories in ReportWizardPage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <ReportWizardPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByLabelText(/Object Type/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Vehicles/i }));
    expect(screen.getByLabelText(/Vehicle Type/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stolen' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Pets/i }));
    expect(screen.getByLabelText(/Species/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stolen' })).not.toBeInTheDocument();
  });

  it('verifies Firestore security rules restrict privateVerification, auditLogs, PII fields, and claim ownership', () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
    expect(rules).toContain('match /privateVerification/{docId}');
    expect(rules).toContain('match /auditLogs/{logId}');
    expect(rules).toContain('allow write: if false;');
    expect(rules).toContain('match /imageAnalysisCache/{hash}');
    expect(rules).toContain('hasNoRawPiiFields(request.resource.data)');
    expect(rules).toContain('exists(/databases/$(database)/documents/reports/$(request.resource.data.reportId))');
    expect(
      rules,
    ).toContain(
      'request.resource.data.reportOwnerId == get(/databases/$(database)/documents/reports/$(request.resource.data.reportId)).data.reporterId',
    );
    expect(rules).toContain('request.resource.data.claimantId != request.resource.data.reportOwnerId');
    expect(rules).toContain("request.resource.data.diff(resource.data).affectedKeys().hasOnly([");
    expect(storageRules).toContain('allow read: if isSignedIn() && request.auth.uid == userId;');
  });

  it('cycles and switches scenarios in HeroRecoverySimulator', async () => {
    const user = userEvent.setup();
    render(<HeroRecoverySimulator />);

    expect(screen.getByText(/Navy Canvas Backpack/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Vehicles' }));
    expect(screen.getByText(/Matte Grey Yamaha MT-07/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pets' }));
    expect(screen.getByText(/Golden Retriever/i)).toBeInTheDocument();
  });
});
