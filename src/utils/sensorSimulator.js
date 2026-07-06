// Sensor Simulator — generates realistic IoT sensor data
// with Gaussian noise, diurnal cycles, and random anomalies

const ZONE_CONFIGS = {
  coldStorage: {
    name: 'Cold Storage',
    temp: { base: -20, range: 2, unit: '°C' },
    humidity: { base: 85, range: 5, unit: '%' },
    thresholds: { temp: { warning: -18, critical: -15 }, humidity: { warning: 90, critical: 95 } },
  },
  refrigeration: {
    name: 'Refrigeration',
    temp: { base: 2, range: 2, unit: '°C' },
    humidity: { base: 75, range: 8, unit: '%' },
    thresholds: { temp: { warning: 5, critical: 8 }, humidity: { warning: 85, critical: 90 } },
  },
  dryStorage: {
    name: 'Dry Storage',
    temp: { base: 20, range: 3, unit: '°C' },
    humidity: { base: 45, range: 10, unit: '%' },
    thresholds: { temp: { warning: 28, critical: 32 }, humidity: { warning: 60, critical: 70 } },
  },
  loadingDock: {
    name: 'Loading Dock',
    temp: { base: 25, range: 5, unit: '°C' },
    humidity: { base: 55, range: 15, unit: '%' },
    thresholds: { temp: { warning: 32, critical: 38 }, humidity: { warning: 70, critical: 80 } },
  },
};

function gaussianRandom(mean = 0, stdev = 1) {
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return z * stdev + mean;
}

function getDiurnalOffset(hour) {
  // Temperature slightly higher during "day" (10am-6pm)
  return Math.sin(((hour - 6) / 24) * 2 * Math.PI) * 1.5;
}

export function generateSensorReading(zoneKey, previousReading = null) {
  const config = ZONE_CONFIGS[zoneKey];
  if (!config) return null;

  const now = new Date();
  const hour = now.getHours();
  const diurnal = getDiurnalOffset(hour);

  // Random anomaly (2% chance)
  const isAnomaly = Math.random() < 0.02;
  const anomalyMultiplier = isAnomaly ? (Math.random() > 0.5 ? 3 : -2) : 0;

  // Smooth transition from previous reading
  let temp, humidity;

  if (previousReading) {
    temp = previousReading.temp + gaussianRandom(0, 0.3) + diurnal * 0.05 + anomalyMultiplier;
    humidity = previousReading.humidity + gaussianRandom(0, 0.5) + anomalyMultiplier * 2;

    // Mean reversion
    temp += (config.temp.base - temp) * 0.1;
    humidity += (config.humidity.base - humidity) * 0.08;
  } else {
    temp = gaussianRandom(config.temp.base, config.temp.range * 0.3) + diurnal * 0.2;
    humidity = gaussianRandom(config.humidity.base, config.humidity.range * 0.3);
  }

  // Clamp values
  temp = Math.max(config.temp.base - config.temp.range * 2, Math.min(config.temp.base + config.temp.range * 3, temp));
  humidity = Math.max(0, Math.min(100, humidity));

  // Determine status
  let tempStatus = 'normal';
  if (Math.abs(temp - config.temp.base) > config.temp.range * 2 || temp >= config.thresholds.temp.critical) {
    tempStatus = 'critical';
  } else if (Math.abs(temp - config.temp.base) > config.temp.range * 1.2 || temp >= config.thresholds.temp.warning) {
    tempStatus = 'warning';
  }

  let humidityStatus = 'normal';
  if (humidity >= config.thresholds.humidity.critical) {
    humidityStatus = 'critical';
  } else if (humidity >= config.thresholds.humidity.warning) {
    humidityStatus = 'warning';
  }

  return {
    zone: zoneKey,
    zoneName: config.name,
    temp: Math.round(temp * 10) / 10,
    humidity: Math.round(humidity * 10) / 10,
    tempStatus,
    humidityStatus,
    isAnomaly,
    timestamp: now.toISOString(),
    thresholds: config.thresholds,
  };
}

export function generateHistoricalData(zoneKey, points = 50) {
  const data = [];
  let prev = null;

  for (let i = 0; i < points; i++) {
    const reading = generateSensorReading(zoneKey, prev);
    const time = new Date(Date.now() - (points - i) * 60000);
    data.push({
      ...reading,
      time: time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      timestamp: time.toISOString(),
    });
    prev = reading;
  }

  return data;
}

export function getZoneConfigs() {
  return ZONE_CONFIGS;
}

export function getAlertLevel(reading) {
  if (reading.tempStatus === 'critical' || reading.humidityStatus === 'critical') return 'critical';
  if (reading.tempStatus === 'warning' || reading.humidityStatus === 'warning') return 'warning';
  return 'normal';
}
