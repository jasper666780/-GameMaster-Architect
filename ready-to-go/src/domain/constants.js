// Fixed vocabularies. Labels live in the translation files (keys shown beside each list).
export const TRIP_TYPES = ['half_day', 'full_day', 'weekend', 'multi_day', 'international']; // tripType.*
export const DAY_TRIP_TYPES = ['half_day', 'full_day'];
export const TRAVEL_STYLES = ['relaxation', 'adventure', 'nature', 'beaches', 'culture', 'food', 'shopping', 'family', 'luxury', 'budget', 'sightseeing']; // style.*
export const INTEREST_SUGGESTIONS = ['museums', 'architecture', 'hiking', 'wildlife', 'photography', 'nightlife', 'wine', 'markets', 'history', 'snorkelling', 'spa', 'local_food', 'art', 'festivals']; // interest.*
export const REQUIREMENT_SUGGESTIONS = ['avoid_crowds', 'easy_parking', 'quiet_beaches', 'accessible', 'short_walks', 'strict_budget']; // req.*
export const ACTIVITY_CATEGORIES = ['sightseeing', 'restaurant', 'breakfast', 'lunch', 'dinner', 'beach', 'shopping', 'transport', 'rest', 'accommodation', 'other']; // actCat.*
export const EXPENSE_CATEGORIES = ['flights', 'accommodation', 'local_transport', 'food_drinks', 'activities', 'shopping', 'other']; // expCat.*
export const EXPENSE_KINDS = ['estimated', 'actual'];
export const DEST_CATEGORIES = ['beaches', 'nature', 'mountains', 'cities', 'culture', 'adventure', 'food', 'family', 'relaxation']; // destCat.*
export const REGIONS = ['europe', 'asia', 'middle_east', 'africa', 'north_america', 'south_america', 'oceania']; // region.*
export const REPLAN_REASONS = ['overcrowded', 'no_loungers', 'closed', 'weather', 'too_expensive', 'other']; // replan.*
/** Itinerary categories feed budget categories when estimating costs. */
export const ACTIVITY_TO_EXPENSE = {
  sightseeing: 'activities', restaurant: 'food_drinks', breakfast: 'food_drinks', lunch: 'food_drinks', dinner: 'food_drinks',
  beach: 'activities', shopping: 'shopping', transport: 'local_transport', rest: 'other', accommodation: 'accommodation', other: 'other',
};
export const LIMITS = { adultsMax: 50, childrenMax: 50, budgetMaxMajor: 1e10, nameMax: 120, textMax: 2000, activitiesPerTrip: 400, expensesPerTrip: 600 };
