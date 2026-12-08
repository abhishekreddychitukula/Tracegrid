import type {
  ImageReferenceType,
  ReportCategory,
  ReportStatus,
  ReportType,
  UrgencyLevel,
} from './types.js';

export interface AttributeFieldConfig {
  key: string;
  label: string;
  placeholder: string;
  type: 'text' | 'select';
  options?: string[];
  matchWeight: number;
  contradictionPenalty: number;
  requiredForMatching?: boolean;
  required?: boolean;
}

export interface CategoryDefinition {
  id: ReportCategory;
  label: string;
  shortLabel: string;
  description: string;
  validReportTypes: ReportType[];
  defaultUrgencyByType: Partial<Record<ReportType, UrgencyLevel>>;
  supportsCommunityAlertsFor: ReportType[];
  supportsVerificationQuestionsFor: ReportType[];
  compatiblePairs: Array<[ReportType, ReportType]>;
  attributeFields: AttributeFieldConfig[];
  verificationExamples: string[];
  safetyNotice: string;
  defaultAlertRadiusKm: number;
}

export const CATEGORY_DEFINITIONS: Record<ReportCategory, CategoryDefinition> = {
  belongings: {
    id: 'belongings',
    label: 'Personal Belongings',
    shortLabel: 'Belongings',
    description: 'Bags, electronics, keys, wallets, documents, and personal items.',
    validReportTypes: ['lost', 'found'],
    defaultUrgencyByType: {
      lost: 'normal',
      found: 'normal',
    },
    supportsCommunityAlertsFor: [],
    supportsVerificationQuestionsFor: ['lost'],
    compatiblePairs: [['lost', 'found']],
    attributeFields: [
      {
        key: 'objectType',
        label: 'Object Type',
        placeholder: 'e.g., Backpack, Laptop, Wallet, Keys',
        type: 'text',
        matchWeight: 26,
        contradictionPenalty: 28,
        requiredForMatching: true,
        required: true,
      },
      {
        key: 'colour',
        label: 'Primary Colour',
        placeholder: 'e.g., Navy Blue, Matte Black',
        type: 'text',
        matchWeight: 18,
        contradictionPenalty: 16,
        required: true,
      },
      {
        key: 'brand',
        label: 'Brand / Make',
        placeholder: 'e.g., North Face, Apple, Bellroy',
        type: 'text',
        matchWeight: 16,
        contradictionPenalty: 18,
      },
      {
        key: 'shape',
        label: 'Shape / Size',
        placeholder: 'e.g., Rectangular daypack, 14-inch',
        type: 'text',
        matchWeight: 10,
        contradictionPenalty: 8,
      },
      {
        key: 'distinctiveFeatures',
        label: 'Visible Distinctive Features',
        placeholder: 'e.g., Yellow zipper pull, scratched bottom corner',
        type: 'text',
        matchWeight: 16,
        contradictionPenalty: 0,
      },
    ],
    verificationExamples: [
      'What specific item is inside the front zipped pocket?',
      'Describe any sticker, engraving, or hidden mark not visible in photos.',
      'What brand or pattern is the key fob or inner lining?',
    ],
    safetyNotice:
      'Never include sensitive ID numbers, bank details, or exact home addresses in public reports or tags. Arrange handoffs in safe public locations.',
    defaultAlertRadiusKm: 5,
  },
  vehicles: {
    id: 'vehicles',
    label: 'Vehicles',
    shortLabel: 'Vehicles',
    description: 'Motorcycles, cars, bicycles, scooters, and utility vehicles.',
    validReportTypes: ['missing', 'stolen', 'sighted'],
    defaultUrgencyByType: {
      missing: 'high',
      stolen: 'critical',
      sighted: 'high',
    },
    supportsCommunityAlertsFor: ['missing', 'stolen'],
    supportsVerificationQuestionsFor: ['missing', 'stolen'],
    compatiblePairs: [
      ['missing', 'sighted'],
      ['stolen', 'sighted'],
    ],
    attributeFields: [
      {
        key: 'vehicleType',
        label: 'Vehicle Type',
        placeholder: 'Select vehicle type',
        type: 'select',
        options: ['Motorcycle', 'Car / Sedan', 'SUV / Truck', 'Bicycle', 'Scooter / Moped', 'Van', 'Other'],
        matchWeight: 24,
        contradictionPenalty: 35,
        requiredForMatching: true,
        required: true,
      },
      {
        key: 'make',
        label: 'Make',
        placeholder: 'e.g., Yamaha, Honda, Toyota, Trek',
        type: 'text',
        matchWeight: 18,
        contradictionPenalty: 22,
        required: true,
      },
      {
        key: 'model',
        label: 'Model',
        placeholder: 'e.g., MT-07, Civic, Activa',
        type: 'text',
        matchWeight: 18,
        contradictionPenalty: 20,
      },
      {
        key: 'colour',
        label: 'Colour',
        placeholder: 'e.g., Matte Grey with Red Decals',
        type: 'text',
        matchWeight: 16,
        contradictionPenalty: 16,
        required: true,
      },
      {
        key: 'visibleIdentifyingCharacteristics',
        label: 'Visible Identifying Characteristics',
        placeholder: 'e.g., Cracked left mirror, aftermarket exhaust, frame sticker (NO full plate numbers)',
        type: 'text',
        matchWeight: 16,
        contradictionPenalty: 0,
      },
    ],
    verificationExamples: [
      'What are the last 4 characters of the VIN or hidden frame serial?',
      'Describe any non-visible modification or mileage range.',
      'What unique accessory or damage is on the underside or storage compartment?',
    ],
    safetyNotice:
      'A community sighting is an observation, not proof of theft or ownership. Never expose full registration plates publicly and never attempt vigilante recovery or confrontation. Report confirmed sightings to local authorities.',
    defaultAlertRadiusKm: 20,
  },
  pets: {
    id: 'pets',
    label: 'Pets',
    shortLabel: 'Pets',
    description: 'Dogs, cats, birds, and companion animals.',
    validReportTypes: ['missing', 'sighted'],
    defaultUrgencyByType: {
      missing: 'high',
      sighted: 'high',
    },
    supportsCommunityAlertsFor: ['missing'],
    supportsVerificationQuestionsFor: ['missing'],
    compatiblePairs: [['missing', 'sighted']],
    attributeFields: [
      {
        key: 'species',
        label: 'Species',
        placeholder: 'Select species',
        type: 'select',
        options: ['Dog', 'Cat', 'Bird', 'Rabbit', 'Other'],
        matchWeight: 28,
        contradictionPenalty: 40,
        requiredForMatching: true,
        required: true,
      },
      {
        key: 'breedIfIdentifiable',
        label: 'Breed (if identifiable)',
        placeholder: 'e.g., Golden Retriever, Tabby, Beagle Mix',
        type: 'text',
        matchWeight: 16,
        contradictionPenalty: 16,
      },
      {
        key: 'colour',
        label: 'Coat / Feather Colour',
        placeholder: 'e.g., Tan and white, Tricolour',
        type: 'text',
        matchWeight: 18,
        contradictionPenalty: 18,
        required: true,
      },
      {
        key: 'size',
        label: 'Size',
        placeholder: 'Select size',
        type: 'select',
        options: ['Small', 'Medium', 'Large', 'Extra Large'],
        matchWeight: 14,
        contradictionPenalty: 16,
        required: true,
      },
      {
        key: 'distinctiveMarkings',
        label: 'Distinctive Markings & Collar',
        placeholder: 'e.g., White blaze on chest, blue nylon collar, notched left ear',
        type: 'text',
        matchWeight: 18,
        contradictionPenalty: 0,
      },
    ],
    verificationExamples: [
      'What is the microchip registry or last 4 digits of the microchip?',
      'What unique behaviour, command response, or hidden birthmark does the pet have?',
      'What phone number or engraving is on the collar tag (if wearing one)?',
    ],
    safetyNotice:
      'Approach unfamiliar animals cautiously and prioritise safety. Do not publish exact home street addresses publicly.',
    defaultAlertRadiusKm: 10,
  },
};

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  lost: 'Lost',
  found: 'Found',
  missing: 'Missing',
  stolen: 'Stolen',
  sighted: 'Sighted',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  active: 'Active',
  matched: 'Potential Match',
  claim_pending: 'Claim Pending',
  recovered: 'Recovered',
  closed: 'Closed',
};

export const IMAGE_REFERENCE_TYPE_LABELS: Record<ImageReferenceType, string> = {
  actual_photo: 'Actual Photograph',
  ai_generated: 'AI-Generated Reference Image',
  rough_sketch: 'Rough Sketch / Drawing',
};

export const ALLOWED_STATUS_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  active: ['matched', 'claim_pending', 'recovered', 'closed'],
  matched: ['active', 'claim_pending', 'recovered', 'closed'],
  claim_pending: ['active', 'matched', 'recovered', 'closed'],
  recovered: ['closed'],
  closed: ['active'],
};

export function isValidReportTypeForCategory(
  category: ReportCategory,
  reportType: ReportType,
): boolean {
  return CATEGORY_DEFINITIONS[category].validReportTypes.includes(reportType);
}

export function areReportTypesCompatible(
  category: ReportCategory,
  typeA: ReportType,
  typeB: ReportType,
): boolean {
  const pairs = CATEGORY_DEFINITIONS[category].compatiblePairs;
  return pairs.some(
    ([a, b]) => (typeA === a && typeB === b) || (typeA === b && typeB === a),
  );
}

export function isCommunityAlertReport(
  category: ReportCategory,
  reportType: ReportType,
): boolean {
  return CATEGORY_DEFINITIONS[category].supportsCommunityAlertsFor.includes(reportType);
}

export function canTransitionStatus(
  from: ReportStatus,
  to: ReportStatus,
): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}
