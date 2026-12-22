import mongoose from 'mongoose';

const weatherReportSchema = new mongoose.Schema(
  {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    locationLabel: { type: String, default: '' },
    source: { type: String, default: 'open-meteo' },
    observationTime: { type: Date, required: true },
    temperatureC: { type: Number, default: null },
    apparentTempC: { type: Number, default: null },
    humidityPercent: { type: Number, default: null },
    precipitationMm: { type: Number, default: null },
    rainMm: { type: Number, default: null },
    windSpeedKmh: { type: Number, default: null },
    weatherCode: { type: Number, default: null },
    condition: { type: String, default: '' },
    riskEstimate: {
      level: { type: String, enum: ['Low', 'Moderate', 'Elevated', 'High'], default: 'Low' },
      note: { type: String, default: '' },
    },
    fetchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

weatherReportSchema.index({ createdAt: -1 });

export const WeatherReport = mongoose.model('WeatherReport', weatherReportSchema);
