export const CATEGORIES = ['domestic_violence', 'physical_assault', 'sexual_harassment', 'stalking', 'online_harassment', 'threats', 'unsafe_public_situation', 'emergency_situation', 'other'];
export const categoryKey = (value) => ({
  domestic_violence: 'domestic', physical_assault: 'physical', sexual_harassment: 'sexual',
  online_harassment: 'online', unsafe_public_situation: 'public', emergency_situation: 'emergency',
}[value] || value);
