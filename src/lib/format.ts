export const BATSU_CAMPUS_NAME = 'Batangas State University – Alangilan Campus';

export const BATSU_ALANGILAN_COORDS = {
  lat: 13.7841,
  lng: 121.0744,
};

export const PH_BUDGET_OPTIONS = [
  { value: '3000', label: 'Up to ₱3,000 / mo' },
  { value: '4500', label: 'Up to ₱4,500 / mo' },
  { value: '6000', label: 'Up to ₱6,000 / mo' },
  { value: '8500', label: 'Up to ₱8,500 / mo' },
  { value: '12000', label: 'Up to ₱12,000 / mo' },
];

export function formatPHP(amount: number): string {
  return `₱${Math.round(amount).toLocaleString('en-PH')}`;
}
