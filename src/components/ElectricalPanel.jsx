import React from 'react';

function Sparkline({ data, color, maxScale }) {
  if (!data || data.length === 0) return <svg className="sparkline" />;
  const w = 220;
  const h = 24;
  const mid = h * 0.5;
  const step = w / Math.max(1, data.length - 1);
  let path = '';
  for (let i = 0; i < data.length; i++) {
    const x = i * step;
    const norm = Math.max(-1, Math.min(1, data[i] / maxScale));
    const y = mid - norm * (mid - 2);
    path += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <line x1="0" y1={mid} x2={w} y2={mid} stroke="rgba(255,255,255,0.12)" strokeWidth="0.7" />
      <path d={path} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

export function ElectricalPanel({ snapshot, waveforms, onOpenSchematic }) {
  if (!snapshot) return null;
  const { teng, suspension, engine, storage } = snapshot;

  return (
    <div className="electrical-panel hud-card">
      <div className="elec-head">
        <h3>Electrical Output</h3>
        <button
          type="button"
          className="hud-btn"
          style={{ padding: '2px 7px', fontSize: 10 }}
          onClick={onOpenSchematic}
        >
          Conditioning ↗
        </button>
      </div>

      {/* System 1: Blue TENG (HV Pulsed, Low Current) */}
      <div className="chan-card">
        <div className="chan-top">
          <span style={{ color: '#78bcff' }}>DIV-TENG (HV Pulsed)</span>
          <span className="mono" style={{ fontSize: 9, color: teng.protectionActive ? '#f5b041' : '#92a4be' }}>
            {teng.protectionActive ? 'CLAMP' : teng.contactState.toUpperCase()}
          </span>
        </div>
        <div className="chan-metrics">
          <div className="metric-cell"><span>V</span>{teng.vRaw.toFixed(0)}V</div>
          <div className="metric-cell"><span>I</span>{teng.currentUa.toFixed(1)}µA</div>
          <div className="metric-cell"><span>P</span>{teng.powerMw.toFixed(2)}mW</div>
          <div className="metric-cell"><span>E</span>{teng.energyMj.toFixed(1)}mJ</div>
        </div>
        <Sparkline data={waveforms?.teng} color="#2e8bff" maxScale={240} />
      </div>

      {/* System 2: Orange Suspension Linear EM */}
      <div className="chan-card orange">
        <div className="chan-top">
          <span style={{ color: '#ffa25b' }}>Suspension EM (Linear)</span>
          <span className="mono" style={{ fontSize: 9, color: '#92a4be' }}>
            {suspension.vRaw >= 0 ? '+POL' : '−POL'}
          </span>
        </div>
        <div className="chan-metrics">
          <div className="metric-cell"><span>V</span>{suspension.vRaw.toFixed(1)}V</div>
          <div className="metric-cell"><span>I</span>{suspension.currentMa.toFixed(0)}mA</div>
          <div className="metric-cell"><span>P</span>{suspension.powerW.toFixed(2)}W</div>
          <div className="metric-cell"><span>E</span>{suspension.energyJ.toFixed(2)}J</div>
        </div>
        <Sparkline data={waveforms?.suspension} color="#ff7b1c" maxScale={32} />
      </div>

      {/* System 3: Cyan Engine Spring-Mass EM */}
      <div className="chan-card cyan">
        <div className="chan-top">
          <span style={{ color: '#5ef0ff' }}>Engine EM (Concept*)</span>
          <span className="mono" style={{ fontSize: 9, color: '#f5b041' }}>
            PROVISIONAL
          </span>
        </div>
        <div className="chan-metrics">
          <div className="metric-cell"><span>V</span>{engine.vRaw.toFixed(2)}V</div>
          <div className="metric-cell"><span>I</span>{engine.currentMa.toFixed(0)}mA</div>
          <div className="metric-cell"><span>P</span>{engine.powerMw.toFixed(0)}mW</div>
          <div className="metric-cell"><span>E</span>{engine.energyMj.toFixed(0)}mJ</div>
        </div>
        <Sparkline data={waveforms?.engine} color="#00d4e6" maxScale={8.0} />
      </div>

      {/* Common Energy Storage Unit */}
      <div className="storage-bar-wrap">
        <div className="storage-row">
          <span style={{ fontWeight: 600 }}>Common Storage Buffer</span>
          <span className="mono" style={{ color: '#38e58d' }}>
            {storage.energyJ.toFixed(2)} / {storage.capacityJ.toFixed(0)} J ({storage.socPct.toFixed(1)}%)
          </span>
        </div>
        <div className="bar-track">
          <div className="bar-fill" style={{ width: `${Math.min(100, storage.socPct)}%` }} />
        </div>
        <div className="elec-disclaimer">
          Illustrative simulated values only — not experimentally measured or validated efficiencies.
        </div>
      </div>
    </div>
  );
}

export function ConditioningSchematicModal({ snapshot, onClose }) {
  if (!snapshot) return null;
  const { teng, suspension, engine, storage } = snapshot;

  const rows = [
    {
      label: 'Chassis DIV-TENG',
      sub: 'HV Pulsed Source',
      color: '#2e8bff',
      data: teng,
      raw: `${teng.vRaw.toFixed(0)} V / ${teng.currentUa.toFixed(1)} µA`,
      rect: `${teng.vRect.toFixed(0)} V DC`,
      cap: `${teng.vCap.toFixed(1)} V (47µF)`,
      pm: `${teng.powerMw.toFixed(2)} mW`,
      prot: teng.protectionActive ? 'Zener Clamping' : 'OK (<240V)',
    },
    {
      label: 'Suspension Linear EM',
      sub: 'Faraday V=-N dΦ/dt',
      color: '#ff7b1c',
      data: suspension,
      raw: `${suspension.vRaw.toFixed(1)} V / ${suspension.currentMa.toFixed(0)} mA`,
      rect: `${suspension.vRect.toFixed(1)} V DC`,
      cap: `${suspension.vCap.toFixed(1)} V (47mF)`,
      pm: `${suspension.powerW.toFixed(2)} W`,
      prot: suspension.protectionActive ? 'OV Clamp' : 'OK (<65V)',
    },
    {
      label: 'Engine EM Harvester',
      sub: 'Provisional Concept*',
      color: '#00d4e6',
      data: engine,
      raw: `${engine.vRaw.toFixed(2)} V / ${engine.currentMa.toFixed(0)} mA`,
      rect: `${engine.vRect.toFixed(2)} V DC`,
      cap: `${engine.vCap.toFixed(2)} V (22mF)`,
      pm: `${engine.powerMw.toFixed(0)} mW`,
      prot: engine.protectionActive ? 'OV Clamp' : 'OK (<35V)',
    },
  ];

  return (
    <div className="schematic-overlay" onClick={onClose}>
      <div className="schematic-modal hud-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>Independent 3-Channel Power Conditioning & Common Storage Architecture</h2>
          <button type="button" className="close-icon" onClick={onClose}>✕</button>
        </div>

        <p style={{ fontSize: 11.5, color: '#9cb0c9', lineHeight: 1.45 }}>
          Each mechanical vibration source operates through its own isolated conditioning chain so that the high-voltage,
          low-current pulsed DIV-TENG never fights the lower-voltage, higher-current electromagnetic generators.
          All figures are simulated illustrative values — not experimentally measured performance ratings.
        </p>

        {rows.map((r) => (
          <div key={r.label} className="chain-row">
            <div style={{ borderLeft: `3px solid ${r.color}`, paddingLeft: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: r.color }}>{r.label}</div>
              <div className="stage-sub">{r.sub}</div>
              <div className="stage-sub" style={{ color: '#dce6f5' }}>{r.raw}</div>
            </div>

            <div className={`stage-box ${r.data.rectifierActive ? 'lit' : ''}`}>
              <strong>Rectifier</strong>
              <div className="stage-sub">{r.rect}</div>
            </div>
            <div className="chain-arrow">→</div>

            <div className={`stage-box ${r.data.vCap > 0.1 ? 'lit' : ''}`}>
              <strong>Storage Cap</strong>
              <div className="stage-sub">{r.cap}</div>
            </div>
            <div className="chain-arrow">→</div>

            <div className={`stage-box ${r.data.pmActive ? 'lit' : ''}`}>
              <strong>Power Mgmt</strong>
              <div className="stage-sub">{r.pm}</div>
            </div>
            <div className="chain-arrow">→</div>

            <div className={`stage-box ${r.data.protectionActive ? 'clamped' : 'lit'}`}>
              <strong>Protection</strong>
              <div className="stage-sub">{r.prot}</div>
            </div>
          </div>
        ))}

        <div className="common-bus-box">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#38e58d' }}>
              Common Energy Storage Unit (DC Bus Supercapacitor / Battery Buffer)
            </div>
            <div style={{ fontSize: 10.5, color: '#b5d6c5', marginTop: 2 }}>
              Independent contribution sum — does NOT assume equal power across sources.
            </div>
          </div>
          <div className="mono" style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#38e58d' }}>
              {storage.energyJ.toFixed(2)} J / {storage.capacityJ.toFixed(0)} J
            </div>
            <div style={{ fontSize: 10.5, color: '#b5d6c5' }}>
              Combined Instant Power: {storage.totalPowerW.toFixed(2)} W
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
