export type QariId =
  | 'husary-muallim'
  | 'hani-rifai'
  | 'alafasy'
  | 'minshawi'
  | 'abdulbaset';

export interface QariInfo {
  id: QariId;
  name: string;
  shortName: string;
  style: string;
  description: string;
}

export const DEFAULT_QARI_ID: QariId = 'husary-muallim';

export const QARI_CATALOG: readonly QariInfo[] = [
  {
    id: 'husary-muallim',
    name: 'Mahmoud Khalil Al-Husary',
    shortName: 'Al-Husary',
    style: 'Muallim',
    description: 'Slow teaching pace · clearest makhraj',
  },
  {
    id: 'hani-rifai',
    name: 'Hani ar-Rifai',
    shortName: 'Hani ar-Rifai',
    style: 'Murattal',
    description: 'Measured & heartfelt recitation',
  },
  {
    id: 'alafasy',
    name: 'Mishari Rashid Alafasy',
    shortName: 'Mishari Alafasy',
    style: 'Murattal',
    description: 'Clear & widely familiar tone',
  },
  {
    id: 'minshawi',
    name: 'Mohamed Siddiq al-Minshawi',
    shortName: 'Al-Minshawi',
    style: 'Murattal',
    description: 'Deep articulation & crisp harakat',
  },
  {
    id: 'abdulbaset',
    name: 'AbdulBaset AbdulSamad',
    shortName: 'AbdulBaset',
    style: 'Murattal',
    description: 'Classic & steady pronunciation',
  },
] as const;

const QARI_BY_ID = new Map<QariId, QariInfo>(QARI_CATALOG.map((q) => [q.id, q]));

export function isValidQariId(value: unknown): value is QariId {
  return typeof value === 'string' && QARI_BY_ID.has(value as QariId);
}

export function getQariById(id: QariId): QariInfo {
  return QARI_BY_ID.get(id) ?? QARI_CATALOG[0];
}
