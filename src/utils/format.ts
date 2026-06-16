export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

export function cleanUndefinedFields<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanUndefinedFields(item)) as unknown as T;
  }
  if (typeof obj === 'object') {
    // Keep Firestore Timestamp intact
    if ('seconds' in obj && 'nanoseconds' in obj) {
      return obj;
    }
    // Keep Date intact
    if (obj instanceof Date) {
      return obj;
    }
    
    const cleaned: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const value = obj[key];
        if (value !== undefined) {
          cleaned[key] = cleanUndefinedFields(value);
        }
      }
    }
    return cleaned as T;
  }
  return obj;
}

