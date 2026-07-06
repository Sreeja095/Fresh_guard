// Spoilage Prediction Model
// Multi-factor scoring with product-specific decay curves

const PRODUCT_DATABASE = {
  dairy_milk: { name: 'Milk', category: 'Dairy', baseShelfLife: 7, tempSensitivity: 0.95, humiditySensitivity: 0.3, optimalTemp: 3, optimalHumidity: 75 },
  dairy_yogurt: { name: 'Yogurt', category: 'Dairy', baseShelfLife: 14, tempSensitivity: 0.85, humiditySensitivity: 0.25, optimalTemp: 4, optimalHumidity: 75 },
  dairy_cheese: { name: 'Cheese', category: 'Dairy', baseShelfLife: 30, tempSensitivity: 0.7, humiditySensitivity: 0.5, optimalTemp: 5, optimalHumidity: 80 },
  meat_chicken: { name: 'Chicken', category: 'Meat', baseShelfLife: 3, tempSensitivity: 0.98, humiditySensitivity: 0.6, optimalTemp: 1, optimalHumidity: 80 },
  meat_beef: { name: 'Beef', category: 'Meat', baseShelfLife: 5, tempSensitivity: 0.95, humiditySensitivity: 0.55, optimalTemp: 1, optimalHumidity: 80 },
  meat_fish: { name: 'Fish', category: 'Seafood', baseShelfLife: 2, tempSensitivity: 0.99, humiditySensitivity: 0.7, optimalTemp: 0, optimalHumidity: 85 },
  produce_lettuce: { name: 'Lettuce', category: 'Produce', baseShelfLife: 5, tempSensitivity: 0.8, humiditySensitivity: 0.8, optimalTemp: 2, optimalHumidity: 95 },
  produce_tomato: { name: 'Tomato', category: 'Produce', baseShelfLife: 10, tempSensitivity: 0.6, humiditySensitivity: 0.5, optimalTemp: 12, optimalHumidity: 90 },
  produce_banana: { name: 'Banana', category: 'Produce', baseShelfLife: 7, tempSensitivity: 0.75, humiditySensitivity: 0.4, optimalTemp: 13, optimalHumidity: 85 },
  produce_apple: { name: 'Apple', category: 'Produce', baseShelfLife: 28, tempSensitivity: 0.5, humiditySensitivity: 0.3, optimalTemp: 1, optimalHumidity: 90 },
  bakery_bread: { name: 'Bread', category: 'Bakery', baseShelfLife: 5, tempSensitivity: 0.4, humiditySensitivity: 0.9, optimalTemp: 20, optimalHumidity: 40 },
  bakery_cake: { name: 'Cake', category: 'Bakery', baseShelfLife: 4, tempSensitivity: 0.7, humiditySensitivity: 0.8, optimalTemp: 4, optimalHumidity: 50 },
  frozen_icecream: { name: 'Ice Cream', category: 'Frozen', baseShelfLife: 90, tempSensitivity: 0.99, humiditySensitivity: 0.1, optimalTemp: -20, optimalHumidity: 60 },
  frozen_vegetables: { name: 'Frozen Vegetables', category: 'Frozen', baseShelfLife: 180, tempSensitivity: 0.95, humiditySensitivity: 0.1, optimalTemp: -18, optimalHumidity: 60 },
  beverage_juice: { name: 'Fresh Juice', category: 'Beverage', baseShelfLife: 5, tempSensitivity: 0.85, humiditySensitivity: 0.1, optimalTemp: 3, optimalHumidity: 70 },
};

const PACKAGING_FACTORS = {
  none: { label: 'No Packaging', multiplier: 0.6 },
  open: { label: 'Open Container', multiplier: 0.7 },
  plastic_wrap: { label: 'Plastic Wrap', multiplier: 0.85 },
  sealed_container: { label: 'Sealed Container', multiplier: 1.0 },
  vacuum_sealed: { label: 'Vacuum Sealed', multiplier: 1.4 },
  modified_atmosphere: { label: 'Modified Atmosphere', multiplier: 1.6 },
};

export function getProducts() {
  return Object.entries(PRODUCT_DATABASE).map(([key, val]) => ({ id: key, ...val }));
}

export function getPackagingOptions() {
  return Object.entries(PACKAGING_FACTORS).map(([key, val]) => ({ id: key, ...val }));
}

export function predictSpoilage({ productId, storageTempC, humidityPct, packagingType, daysSinceProduction }) {
  const product = PRODUCT_DATABASE[productId];
  if (!product) return null;

  const packaging = PACKAGING_FACTORS[packagingType] || PACKAGING_FACTORS.sealed_container;

  // Temperature deviation factor
  const tempDev = Math.abs(storageTempC - product.optimalTemp);
  const tempFactor = Math.max(0.1, 1 - (tempDev * product.tempSensitivity * 0.08));

  // Humidity deviation factor
  const humDev = Math.abs(humidityPct - product.optimalHumidity);
  const humFactor = Math.max(0.2, 1 - (humDev * product.humiditySensitivity * 0.005));

  // Effective shelf life
  const effectiveShelfLife = product.baseShelfLife * tempFactor * humFactor * packaging.multiplier;

  // Remaining life
  const remainingDays = Math.max(0, effectiveShelfLife - daysSinceProduction);
  const usedPercentage = Math.min(100, (daysSinceProduction / effectiveShelfLife) * 100);

  // Risk score (0-100)
  const riskScore = Math.min(100, Math.max(0, usedPercentage));

  // Determine status
  let status, recommendation;
  if (riskScore >= 90) {
    status = 'spoiled';
    recommendation = 'Product has likely spoiled. Discard immediately for safety.';
  } else if (riskScore >= 75) {
    status = 'critical';
    recommendation = 'High spoilage risk. Use immediately or discard. Do not sell.';
  } else if (riskScore >= 50) {
    status = 'warning';
    recommendation = 'Approaching spoilage window. Prioritize for immediate use or apply discount.';
  } else if (riskScore >= 25) {
    status = 'moderate';
    recommendation = 'Moderate shelf life remaining. Monitor storage conditions closely.';
  } else {
    status = 'fresh';
    recommendation = 'Product is fresh. Maintain current storage conditions.';
  }

  // Generate decay curve data for visualization
  const decayCurve = [];
  const totalDays = Math.ceil(effectiveShelfLife * 1.2);
  for (let d = 0; d <= totalDays; d++) {
    const freshness = Math.max(0, 100 - (d / effectiveShelfLife) * 100);
    decayCurve.push({
      day: d,
      freshness: Math.round(freshness * 10) / 10,
      isCurrent: d === daysSinceProduction,
    });
  }

  // Environmental impact breakdown
  const factors = [
    { name: 'Temperature', impact: Math.round((1 - tempFactor) * 100), optimal: `${product.optimalTemp}°C`, current: `${storageTempC}°C` },
    { name: 'Humidity', impact: Math.round((1 - humFactor) * 100), optimal: `${product.optimalHumidity}%`, current: `${humidityPct}%` },
    { name: 'Packaging', impact: Math.round((1 - packaging.multiplier) * -100), type: packaging.label },
    { name: 'Time Elapsed', impact: Math.round(usedPercentage), days: `${daysSinceProduction}/${Math.round(effectiveShelfLife)}` },
  ];

  return {
    product: product.name,
    category: product.category,
    baseShelfLife: product.baseShelfLife,
    effectiveShelfLife: Math.round(effectiveShelfLife * 10) / 10,
    remainingDays: Math.round(remainingDays * 10) / 10,
    riskScore: Math.round(riskScore),
    status,
    recommendation,
    decayCurve,
    factors,
    packaging: packaging.label,
    wasteImpact: riskScore >= 75 ? {
      potentialWaste: `~${(Math.random() * 2 + 0.5).toFixed(1)} kg`,
      costImpact: `₹${Math.round(Math.random() * 300 + 100)}`,
      co2Impact: `${(Math.random() * 1.5 + 0.3).toFixed(1)} kg CO₂`,
    } : null,
  };
}

// Batch prediction for inventory
export function predictInventory(items) {
  return items.map(item => ({
    ...item,
    prediction: predictSpoilage(item),
  })).sort((a, b) => (b.prediction?.riskScore || 0) - (a.prediction?.riskScore || 0));
}
