import { useState, useEffect } from 'react';
import {
  getProducts,
  getPackagingOptions,
  predictSpoilage,
  predictInventory
} from '../utils/spoilageModel';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import {
  Clock,
  Package,
  Thermometer,
  Droplets,
  AlertTriangle,
  Leaf,
  Plus,
  Trash2,
  TrendingDown,
  Info,
  CheckCircle,
  HelpCircle
} from 'lucide-react';
import StatCard from '../components/StatCard';
import './SpoilagePrediction.css';

export default function SpoilagePrediction() {
  const products = getProducts();
  const packagingOptions = getPackagingOptions();

  // Tabs: 'single' | 'inventory'
  const [activeTab, setActiveTab] = useState('single');

  // Single Prediction Form State
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [temp, setTemp] = useState(4); // default refrigerated
  const [humidity, setHumidity] = useState(75);
  const [packaging, setPackaging] = useState('sealed_container');
  const [daysElapsed, setDaysElapsed] = useState(2);
  const [predictionResult, setPredictionResult] = useState(null);

  // Inventory State
  const [inventory, setInventory] = useState([
    { id: 1, productId: 'dairy_milk', storageTempC: 3, humidityPct: 75, packagingType: 'sealed_container', daysSinceProduction: 1, addedDate: '2026-06-18' },
    { id: 2, productId: 'meat_chicken', storageTempC: 8, humidityPct: 82, packagingType: 'plastic_wrap', daysSinceProduction: 2, addedDate: '2026-06-17' }, // temperature warning
    { id: 3, productId: 'produce_lettuce', storageTempC: 2, humidityPct: 92, packagingType: 'open', daysSinceProduction: 3, addedDate: '2026-06-16' },
    { id: 4, productId: 'bakery_bread', storageTempC: 22, humidityPct: 65, packagingType: 'plastic_wrap', daysSinceProduction: 4, addedDate: '2026-06-15' }, // humidity warning (bread goes stale faster in high humidity)
    { id: 5, productId: 'produce_banana', storageTempC: 14, humidityPct: 80, packagingType: 'none', daysSinceProduction: 5, addedDate: '2026-06-14' }
  ]);

  // Inventory Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProductId, setNewProductId] = useState(products[0]?.id || '');
  const [newTemp, setNewTemp] = useState(4);
  const [newHumidity, setNewHumidity] = useState(75);
  const [newPackaging, setNewPackaging] = useState('sealed_container');
  const [newDaysElapsed, setNewDaysElapsed] = useState(0);

  // Trigger prediction on form change or mount
  useEffect(() => {
    handlePredict();
  }, [selectedProductId, temp, humidity, packaging, daysElapsed]);

  const handlePredict = () => {
    const res = predictSpoilage({
      productId: selectedProductId,
      storageTempC: temp,
      humidityPct: humidity,
      packagingType: packaging,
      daysSinceProduction: daysElapsed
    });
    setPredictionResult(res);
  };

  const handleAddInventory = (e) => {
    e.preventDefault();
    const newItem = {
      id: Date.now(),
      productId: newProductId,
      storageTempC: newTemp,
      humidityPct: newHumidity,
      packagingType: newPackaging,
      daysSinceProduction: newDaysElapsed,
      addedDate: new Date().toISOString().split('T')[0]
    };
    setInventory(prev => [newItem, ...prev]);
    setShowAddForm(false);
    // Reset form
    setNewProductId(products[0]?.id || '');
    setNewTemp(4);
    setNewHumidity(75);
    setNewPackaging('sealed_container');
    setNewDaysElapsed(0);
  };

  const handleDeleteInventory = (id) => {
    setInventory(prev => prev.filter(item => item.id !== id));
  };

  // Run batch predictions for inventory view
  const evaluatedInventory = predictInventory(inventory);

  // Spoilage calculations for stats
  const totalItems = evaluatedInventory.length;
  const criticalItems = evaluatedInventory.filter(item => item.prediction?.status === 'critical' || item.prediction?.status === 'spoiled').length;
  const avgFreshness = totalItems > 0 
    ? Math.round(evaluatedInventory.reduce((acc, item) => acc + (100 - (item.prediction?.riskScore || 0)), 0) / totalItems) 
    : 0;

  // Custom tooltips
  const SpoilageTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="custom-tooltip ocr-tooltip">
          <p className="label">{`Day ${payload[0].payload.day}`}</p>
          <p className="value">{`Freshness: ${payload[0].value}%`}</p>
        </div>
      );
    }
    return null;
  };

  // SVG Gauge variables
  const radius = 90;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = predictionResult 
    ? circumference - (predictionResult.riskScore / 100) * circumference 
    : circumference;

  let gaugeColor = '#06d6a0'; // fresh
  if (predictionResult) {
    if (predictionResult.riskScore >= 90) gaugeColor = '#ef4444'; // spoiled
    else if (predictionResult.riskScore >= 75) gaugeColor = '#ef4444'; // critical
    else if (predictionResult.riskScore >= 50) gaugeColor = '#fbbf24'; // warning
    else if (predictionResult.riskScore >= 25) gaugeColor = '#3b82f6'; // moderate
  }

  return (
    <div className="page-container animate-fade-in-up">
      <div className="page-header">
        <h1 className="page-title">AI Spoilage Prediction</h1>
        <p className="page-subtitle">
          Advanced shelf-life forecasting and decay modeling based on food type, storage environments, and packaging styles.
        </p>
      </div>

      {/* Tabs */}
      <div className="sp-tabs">
        <button 
          className={`sp-tab ${activeTab === 'single' ? 'active' : ''}`}
          onClick={() => setActiveTab('single')}
        >
          <Clock size={16} /> Spoilage Simulator
        </button>
        <button 
          className={`sp-tab ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          <Package size={16} /> Live Shelf-Life Inventory
        </button>
      </div>

      {activeTab === 'single' ? (
        /* SINGLE SIMULATOR PANEL */
        <div className="sp-simulator stagger-children">
          
          {/* Simulator Controls Form */}
          <div className="glass-card sp-form-card mb-lg">
            <h3 className="mb-md flex items-center gap-sm">
              <Clock className="text-cyan animate-pulse" /> Environmental Controls
            </h3>
            
            <div className="sp-form-grid">
              {/* Product selector */}
              <div className="input-group">
                <label className="input-label">Select Food Product</label>
                <select 
                  className="input-field"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Packaging type */}
              <div className="input-group">
                <label className="input-label">Packaging Style</label>
                <select 
                  className="input-field"
                  value={packaging}
                  onChange={(e) => setPackaging(e.target.value)}
                >
                  {packagingOptions.map(opt => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Days Elapsed */}
              <div className="input-group">
                <label className="input-label">Days Since Production</label>
                <input 
                  type="number"
                  min="0"
                  max="365"
                  className="input-field"
                  value={daysElapsed}
                  onChange={(e) => setDaysElapsed(Math.max(0, parseInt(e.target.value) || 0))}
                />
              </div>
            </div>

            <div className="sp-form-grid mt-md">
              {/* Temperature Slider */}
              <div className="input-group">
                <label className="input-label flex justify-between">
                  <span>Storage Temperature</span>
                  <span className="text-cyan font-semibold">{temp}°C</span>
                </label>
                <div className="sp-slider-row">
                  <input 
                    type="range"
                    min="-25"
                    max="40"
                    step="1"
                    className="sp-slider"
                    value={temp}
                    onChange={(e) => setTemp(parseInt(e.target.value))}
                  />
                  <div className="sp-slider-value">{temp}°C</div>
                </div>
              </div>

              {/* Humidity Slider */}
              <div className="input-group">
                <label className="input-label flex justify-between">
                  <span>Storage Humidity</span>
                  <span className="text-cyan font-semibold">{humidity}%</span>
                </label>
                <div className="sp-slider-row">
                  <input 
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    className="sp-slider"
                    value={humidity}
                    onChange={(e) => setHumidity(parseInt(e.target.value))}
                  />
                  <div className="sp-slider-value">{humidity}%</div>
                </div>
              </div>
            </div>
          </div>

          {/* SIMULATION RESULTS */}
          {predictionResult && (
            <div className="sp-results animate-fade-in">
              <div className="sp-results-grid">
                
                {/* SVG Gauge Card */}
                <div className="glass-card sp-gauge-card">
                  <div className="sp-gauge-wrap">
                    <svg className="sp-gauge-svg">
                      <circle 
                        className="sp-gauge-bg"
                        cx="110"
                        cy="110"
                        r={radius}
                      />
                      <circle 
                        className="sp-gauge-fill"
                        cx="110"
                        cy="110"
                        r={radius}
                        stroke={gaugeColor}
                        style={{
                          strokeDasharray: circumference,
                          strokeDashoffset: strokeDashoffset,
                          color: gaugeColor
                        }}
                      />
                    </svg>
                    <div className="sp-gauge-glow" style={{ background: gaugeColor }}></div>
                    <div className="sp-gauge-center">
                      <span className="sp-gauge-score" style={{ color: gaugeColor }}>
                        {predictionResult.riskScore}
                      </span>
                      <span className="sp-gauge-label">Spoilage Risk</span>
                    </div>
                  </div>

                  <span className={`sp-status-badge ${predictionResult.status}`}>
                    {predictionResult.status}
                  </span>

                  <div className="sp-remaining">
                    <span className="sp-remaining-num">{predictionResult.remainingDays}</span>
                    <span className="sp-remaining-label">Days Left</span>
                  </div>
                </div>

                {/* Decay curve visualization */}
                <div className="glass-card sp-decay-card">
                  <h4 className="sp-card-title">
                    <TrendingDown /> Freshness Decay Curve (Predictive Model)
                  </h4>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <AreaChart data={predictionResult.decayCurve}>
                        <defs>
                          <linearGradient id="decayGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={gaugeColor} stopOpacity={0.4}/>
                            <stop offset="95%" stopColor={gaugeColor} stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="day" label={{ value: 'Days', position: 'insideBottomRight', offset: -5 }} />
                        <YAxis label={{ value: 'Freshness %', angle: -90, position: 'insideLeft' }} />
                        <Tooltip content={<SpoilageTooltip />} />
                        <Area type="monotone" dataKey="freshness" stroke={gaugeColor} fillOpacity={1} fill="url(#decayGrad)" strokeWidth={2} />
                        <ReferenceLine x={daysElapsed} stroke="var(--text-primary)" strokeDasharray="3 3" label={{ value: 'Current Day', fill: 'var(--text-primary)', position: 'top' }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

              </div>

              {/* Factors & recommendation grids */}
              <div className="sp-factors-grid">
                
                {/* Score drivers breakdown */}
                <div className="glass-card sp-factor-card">
                  <h4 className="sp-card-title">
                    <Info /> Decay Drivers & Environmental Impacts
                  </h4>
                  <div className="sp-factors-list">
                    {predictionResult.factors.map((f, idx) => (
                      <div key={idx} className="sp-factor-item">
                        <div className="sp-factor-header">
                          <span className="sp-factor-name">{f.name}</span>
                          <span className="sp-factor-value">
                            {f.optimal ? `Opt: ${f.optimal} | Cur: ${f.current}` : f.type || f.days || ''}
                          </span>
                        </div>
                        <div className="sp-factor-bar-track">
                          <div 
                            className="sp-factor-bar-fill"
                            style={{ 
                              width: `${Math.abs(f.impact)}%`,
                              background: f.impact > 60 ? 'var(--accent-red)' : f.impact > 30 ? 'var(--accent-amber)' : 'var(--accent-cyan)' 
                            }}
                          ></div>
                        </div>
                        <div className="sp-factor-meta">
                          <span>Impact: {f.impact}% acceleration rate</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recommendations */}
                <div className="glass-card flex flex-col justify-between p-lg">
                  <div className={`sp-recommendation ${predictionResult.status}`}>
                    <h4 className="sp-recommendation-title">
                      <AlertTriangle size={16} /> Automated AI Recommendation
                    </h4>
                    <p className="sp-recommendation-text">{predictionResult.recommendation}</p>
                  </div>

                  {/* Carbon / Waste impact card */}
                  {predictionResult.wasteImpact && (
                    <div className="sp-waste-section">
                      <span className="text-xs text-muted block mb-sm">Estimated Spoilage Impact (If Unused)</span>
                      <div className="sp-waste-grid">
                        <div className="sp-waste-item rounded-md">
                          <Leaf size={18} />
                          <div className="sp-waste-item-value">{predictionResult.wasteImpact.potentialWaste}</div>
                          <div className="sp-waste-item-label">Food Waste</div>
                        </div>
                        <div className="sp-waste-item rounded-md">
                          <TrendingDown size={18} />
                          <div className="sp-waste-item-value">{predictionResult.wasteImpact.costImpact}</div>
                          <div className="sp-waste-item-label">Cost Value</div>
                        </div>
                        <div className="sp-waste-item rounded-md">
                          <HelpCircle size={18} />
                          <div className="sp-waste-item-value">{predictionResult.wasteImpact.co2Impact}</div>
                          <div className="sp-waste-item-label">CO2 Footprint</div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

        </div>
      ) : (
        /* LIVE SHELF-LIFE INVENTORY MANAGER */
        <div className="sp-inventory stagger-children">
          
          {/* Inventory summary KPI counters */}
          <div className="grid-3 mb-lg">
            <StatCard icon={Package} label="Total Tracked Items" value={totalItems} color="blue" />
            <StatCard icon={AlertTriangle} label="High-Risk Items" value={criticalItems} color="red" />
            <StatCard icon={Leaf} label="Average Freshness Score" value={`${avgFreshness}%`} color="cyan" />
          </div>

          <div className="glass-card no-hover">
            <div className="sp-inventory-header">
              <h3>Tracked Stock Queue</h3>
              <button className="btn btn-primary btn-sm flex items-center gap-xs" onClick={() => setShowAddForm(!showAddForm)}>
                <Plus size={14} /> Add Stock Item
              </button>
            </div>

            {/* Inline Add form */}
            {showAddForm && (
              <form onSubmit={handleAddInventory} className="sp-add-form p-md rounded-md bg-secondary border border-subtle mt-md mb-md animate-scale-in">
                <div className="sp-form-grid">
                  <div className="input-group">
                    <label className="input-label">Product</label>
                    <select 
                      className="input-field"
                      value={newProductId}
                      onChange={(e) => setNewProductId(e.target.value)}
                    >
                      {products.map(p => (
                        <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
                      ))}
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Packaging Type</label>
                    <select 
                      className="input-field"
                      value={newPackaging}
                      onChange={(e) => setNewPackaging(e.target.value)}
                    >
                      {packagingOptions.map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Days since pack</label>
                    <input 
                      type="number"
                      className="input-field"
                      value={newDaysElapsed}
                      onChange={(e) => setNewDaysElapsed(Math.max(0, parseInt(e.target.value) || 0))}
                    />
                  </div>
                </div>

                <div className="sp-form-grid mt-md">
                  <div className="input-group">
                    <label className="input-label">Zone Temperature (°C)</label>
                    <input 
                      type="number"
                      className="input-field"
                      value={newTemp}
                      onChange={(e) => setNewTemp(parseInt(e.target.value) || 0)}
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Zone Humidity (%)</label>
                    <input 
                      type="number"
                      className="input-field"
                      value={newHumidity}
                      onChange={(e) => setNewHumidity(parseInt(e.target.value) || 0)}
                    />
                  </div>
                  <div className="flex items-end gap-sm">
                    <button type="submit" className="btn btn-primary w-full btn-sm">Add Item</button>
                    <button type="button" className="btn btn-secondary w-full btn-sm" onClick={() => setShowAddForm(false)}>Cancel</button>
                  </div>
                </div>
              </form>
            )}

            {evaluatedInventory.length === 0 ? (
              <div className="empty-state">
                <Info size={40} className="text-muted" />
                <h3>Inventory is Empty</h3>
                <p className="text-xs text-muted mt-xs">Add new food stock items to monitor predictive decay rates.</p>
              </div>
            ) : (
              <div className="batch-table-container">
                <table className="w-full text-left" style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                      <th className="p-sm text-xs text-muted">Item Name</th>
                      <th className="p-sm text-xs text-muted">Storage Temp</th>
                      <th className="p-sm text-xs text-muted">Humidity</th>
                      <th className="p-sm text-xs text-muted">Age (Days)</th>
                      <th className="p-sm text-xs text-muted">Life Remaining</th>
                      <th className="p-sm text-xs text-muted">Risk Status</th>
                      <th className="p-sm text-xs text-muted">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluatedInventory.map(item => {
                      const p = products.find(prod => prod.id === item.productId);
                      const pred = item.prediction;
                      
                      let riskBadge = 'badge-success';
                      if (pred?.status === 'critical' || pred?.status === 'spoiled') riskBadge = 'badge-danger';
                      else if (pred?.status === 'warning') riskBadge = 'badge-warning';
                      else if (pred?.status === 'moderate') riskBadge = 'badge-info';

                      return (
                        <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                          <td className="p-sm">
                            <span className="font-semibold text-sm">{p?.name}</span>
                            <span className="text-xs text-muted block">{p?.category} • {pred?.packaging}</span>
                          </td>
                          <td className="p-sm text-sm text-mono">{item.storageTempC}°C</td>
                          <td className="p-sm text-sm text-mono">{item.humidityPct}%</td>
                          <td className="p-sm text-sm text-mono">{item.daysSinceProduction}d</td>
                          <td className="p-sm text-sm font-semibold">
                            {pred?.remainingDays > 0 ? (
                              <span className="text-mono">{pred?.remainingDays} days left</span>
                            ) : (
                              <span className="text-red font-bold flex items-center gap-xs"><AlertTriangle size={12} /> Spoiled</span>
                            )}
                          </td>
                          <td className="p-sm">
                            <span className={`badge ${riskBadge}`}>{pred?.status}</span>
                          </td>
                          <td className="p-sm">
                            <button className="btn btn-ghost btn-icon" onClick={() => handleDeleteInventory(item.id)}>
                              <Trash2 size={14} className="text-red" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
