import React from 'react';

export function ControlDrawer({ open, onToggle, params, onChange, snapshot }) {
  if (!open) {
    return (
      <button
        type="button"
        className="hud-btn hud-card drawer-toggle-left"
        onClick={onToggle}
        style={{ padding: '7px 12px', fontSize: 11.5 }}
      >
        ⚙ Simulation Controls
      </button>
    );
  }

  return (
    <div className="control-drawer hud-card">
      <div className="drawer-header">
        <h2>Parameters & Systems</h2>
        <button type="button" className="close-icon" onClick={onToggle} title="Collapse panel">
          ✕
        </button>
      </div>

      {/* System 1: Chassis DIV-TENG */}
      <div className="param-group">
        <div className="param-group-head">
          <span className="label-dot">
            <span className="dot blue" />
            1. Chassis DIV-TENG
          </span>
          <button
            type="button"
            className={`hud-btn ${params.chassisEnabled ? 'active-blue' : ''}`}
            onClick={() => onChange({ chassisEnabled: !params.chassisEnabled })}
            style={{ padding: '2px 7px', fontSize: 10 }}
          >
            {params.chassisEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="phase-chip">
          {snapshot?.teng.phaseLabel || 'NEUTRAL POSITION'}
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>Chassis Vibration Amplitude</span>
            <strong>{params.chassisAmpMm.toFixed(1)} mm</strong>
          </div>
          <input
            type="range"
            min="0"
            max="30"
            step="0.5"
            value={params.chassisAmpMm}
            onChange={(e) => onChange({ chassisAmpMm: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>Chassis Vibration Frequency</span>
            <strong>{params.chassisFreqHz.toFixed(1)} Hz</strong>
          </div>
          <input
            type="range"
            min="0.5"
            max="8.0"
            step="0.1"
            value={params.chassisFreqHz}
            onChange={(e) => onChange({ chassisFreqHz: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-label mono" style={{ fontSize: 9.5 }}>
          <span>Up impacts: {snapshot?.teng.upperImpacts ?? 0}</span>
          <span>Down impacts: {snapshot?.teng.lowerImpacts ?? 0}</span>
        </div>
      </div>

      {/* System 2: Suspension Linear EM Generator */}
      <div className="param-group">
        <div className="param-group-head">
          <span className="label-dot">
            <span className="dot orange" />
            2. Suspension EM Gen
          </span>
          <button
            type="button"
            className={`hud-btn ${params.suspensionEnabled ? 'active-orange' : ''}`}
            onClick={() => onChange({ suspensionEnabled: !params.suspensionEnabled })}
            style={{ padding: '2px 7px', fontSize: 10 }}
          >
            {params.suspensionEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>Road Bump Intensity</span>
            <strong>{params.roadBumpIntensity.toFixed(2)}×</strong>
          </div>
          <input
            className="orange"
            type="range"
            min="0"
            max="1.6"
            step="0.05"
            value={params.roadBumpIntensity}
            onChange={(e) => onChange({ roadBumpIntensity: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>Suspension Displacement</span>
            <strong>{params.suspensionDispScale.toFixed(2)}×</strong>
          </div>
          <input
            className="orange"
            type="range"
            min="0"
            max="1.6"
            step="0.05"
            value={params.suspensionDispScale}
            onChange={(e) => onChange({ suspensionDispScale: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-label mono" style={{ fontSize: 9.5 }}>
          <span>Stroke: {(snapshot?.suspension.strokeMm ?? 0).toFixed(1)} mm</span>
          <span>{(snapshot?.suspension.direction ?? 'neutral').toUpperCase()}</span>
        </div>
      </div>

      {/* System 3: Engine Spring-Mass EM Harvester */}
      <div className="param-group">
        <div className="param-group-head">
          <span className="label-dot">
            <span className="dot cyan" />
            3. Engine EM Harvester
          </span>
          <button
            type="button"
            className={`hud-btn ${params.engineEnabled ? 'active-cyan' : ''}`}
            onClick={() => onChange({ engineEnabled: !params.engineEnabled })}
            style={{ padding: '2px 7px', fontSize: 10 }}
          >
            {params.engineEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="provisional-note">
          Provisional engineering concept — requires experimental validation.
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>Engine Vibration Amplitude</span>
            <strong>{params.engineAmpMm.toFixed(1)} mm</strong>
          </div>
          <input
            className="cyan"
            type="range"
            min="0"
            max="4.5"
            step="0.1"
            value={params.engineAmpMm}
            onChange={(e) => onChange({ engineAmpMm: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>Engine Vibration Frequency</span>
            <strong>{params.engineFreqHz.toFixed(1)} Hz</strong>
          </div>
          <input
            className="cyan"
            type="range"
            min="6"
            max="30"
            step="0.5"
            value={params.engineFreqHz}
            onChange={(e) => onChange({ engineFreqHz: parseFloat(e.target.value) })}
          />
        </div>

        <div className="slider-label mono" style={{ fontSize: 9.5 }}>
          <span>Eq. Speed: {snapshot?.engine.rpm ?? 0} RPM</span>
          <span>Mass: {(snapshot?.engine.dispMm ?? 0).toFixed(1)} mm</span>
        </div>
      </div>

      {/* Display Toggles */}
      <div className="param-group">
        <div className="param-group-head">
          <span>Inspection Options</span>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className={`hud-btn ${params.showCallouts ? 'active' : ''}`}
            onClick={() => onChange({ showCallouts: !params.showCallouts })}
          >
            3D Labels
          </button>
          <button
            type="button"
            className={`hud-btn ${params.showFieldLines ? 'active' : ''}`}
            onClick={() => onChange({ showFieldLines: !params.showFieldLines })}
          >
            Field Lines
          </button>
        </div>
      </div>
    </div>
  );
}
