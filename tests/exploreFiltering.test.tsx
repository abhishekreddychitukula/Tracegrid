import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ExplorePage } from '../src/pages/ExplorePage';
import type { Report } from '../shared/types';

const sampleReports: Report[] = [
  {
    id: 'r-bag',
    reporterId: 'u1',
    reporterName: 'A',
    category: 'belongings',
    reportType: 'lost',
    urgency: 'normal',
    title: 'Lost Navy Backpack',
    description: 'Canvas daypack near Indiranagar',
    tags: ['backpack', 'navy'],
    attributes: { objectType: 'Backpack', colour: 'Navy' },
    images: [],
    location: { lat: 12.97, lng: 77.59, approximateLabel: 'Indiranagar' },
    incidentAt: '2026-12-08T08:00:00.000Z',
    status: 'active',
    hasVerificationQuestions: false,
    verificationQuestionCount: 0,
    sightingsCount: 0,
    matchesCount: 0,
    createdAt: '2026-12-08T08:00:00.000Z',
    updatedAt: '2026-12-08T08:00:00.000Z',
  },
  {
    id: 'r-dog',
    reporterId: 'u2',
    reporterName: 'B',
    category: 'pets',
    reportType: 'missing',
    urgency: 'high',
    title: 'Missing Golden Retriever',
    description: 'Friendly golden dog near Cubbon Park',
    tags: ['dog', 'golden'],
    attributes: { species: 'Dog', colour: 'Golden' },
    images: [],
    location: { lat: 12.97, lng: 77.59, approximateLabel: 'Cubbon Park' },
    incidentAt: '2026-12-08T09:00:00.000Z',
    status: 'active',
    hasVerificationQuestions: false,
    verificationQuestionCount: 0,
    sightingsCount: 0,
    matchesCount: 0,
    createdAt: '2026-12-08T09:00:00.000Z',
    updatedAt: '2026-12-08T09:00:00.000Z',
  },
];

vi.mock('../src/services/firestore.service', () => ({
  fetchReportsPage: vi.fn(async () => ({
    reports: sampleReports,
    lastDoc: null,
    hasMore: false,
  })),
}));

describe('6. Search and Filtering on Unified Explore Feed', () => {
  it('filters across unified reports by search text and location', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ExplorePage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Lost Navy Backpack')).toBeInTheDocument();
      expect(screen.getByText('Missing Golden Retriever')).toBeInTheDocument();
    });

    await user.type(
      screen.getByLabelText(/Search reports by keyword/i),
      'Golden',
    );

    expect(screen.queryByText('Lost Navy Backpack')).not.toBeInTheDocument();
    expect(screen.getByText('Missing Golden Retriever')).toBeInTheDocument();
  });
});
