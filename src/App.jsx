import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_PARAMS } from './config/constants.js';
import { SceneManager } from './scene/SceneManager.js';
import { ControlDrawer } from './components/ControlDrawer.jsx';
import { ConditioningSchematicModal, ElectricalPanel } from './components/ElectricalPanel.jsx';

export default function App() {
  const viewportRef = useRef(null);
  const managerRef = useRef(null);

  const [params, setParams] = useState({ ...DEFAULT_PARAMS });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeCam, setActiveCam] = useState('truck');
  const [schematicOpen, setSchematicOpen] = useState(false);
  const [hud, setHud] = useState({ snapshot: null, waveforms: null, callouts: {} });

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const mgr = new SceneManager(el, {
      onSnapshot: (data) => setHud(data),
    });
    managerRef.current = mgr;
    return () => {
      mgr.dispose();
      managerRef.current = null;
    };
  }, []);

  const updateParams = (patch) => {
    setParams((prev) => {
      const next = { ...prev, ...patch };
      managerRef.current?.setParams(next);
      return next;
    });
  };

  const handleCamera = (key) => {
    setActiveCam(key);
    managerRef.current?.focusCamera(key);
    // Track exploded view target context cleanly
    if (key === 'teng' || key === 'internal') {
      updateParams({ explodedTarget: 'teng' });
    } else if (key === 'suspension') {
      updateParams({ explodedTarget: 'suspension' });
    } else if (key === 'engine') {
      updateParams({ explodedTarget: 'engine' });
    } else {
      updateParams({ explodedTarget: 'all' });
    }
  };

  const handleReset = () => {
    managerRef.current?.reset();
    updateParams({ ...DEFAULT_PARAMS, running: true });
    setActiveCam('truck');
    managerRef.current?.focusCamera('truck');
  };

  const { snapshot, waveforms, callouts } = hud;

  return (
    <div className="app-root">
      {/* Full-viewport 3D Engineering Canvas */}
      <div className="viewport" ref={viewportRef} />

      {/* Minimal 3D Callout Pins */}
      {params.showCallouts && callouts && (
        <div className="callout-layer">
          {callouts.teng?.visible && (
            <button
              type="button"
              className="callout-pin blue"
              style={{ left: callouts.teng.x, top: callouts.teng.y }}
              onClick={() => handleCamera('teng')}
            >
              <span className="dot blue" /> S1: Chassis DIV-TENG
            </button>
          )}
          {callouts.suspension?.visible && (
            <button
              type="button"
              className="callout-pin orange"
              style={{ left: callouts.suspension.x, top: callouts.suspension.y }}
              onClick={() => handleCamera('suspension')}
            >
              <span className="dot orange" /> S2: Suspension Linear EM
            </button>
          )}
          {callouts.engine?.visible && (
            <button
              type="button"
              className="callout-pin cyan"
              style={{ left: callouts.engine.x, top: callouts.engine.y }}
              onClick={() => handleCamera('engine')}
            >
              <span className="dot cyan" /> S3: Engine Harvester
              <span className="callout-tag-sub">Provisional</span>
            </button>
          )}
        </div>
      )}

      {/* Top-Left Compact Title & Tagline */}
      <header className="header-pill hud-card">
        <div className="header-title-row">
          <div className="header-dots">
            <span className="dot blue" />
            <span className="dot orange" />
            <span className="dot cyan" />
          </div>
          <h1>Smart Vehicle Energy Harvesting Truck</h1>
        </div>
        <div className="header-tagline">
          Harvesting Wasted Mechanical Vibrations – Converting Vehicle Motion into Electrical Energy.
        </div>
      </header>

      {/* Top-Right Camera & Mechanical Inspection Bar */}
      <div className="camera-bar hud-card">
        <div className="btn-row">
          <button type="button" className={`hud-btn ${activeCam === 'truck' ? 'active' : ''}`} onClick={() => handleCamera('truck')}>
            Truck
          </button>
          <button type="button" className={`hud-btn ${activeCam === 'teng' ? 'active-blue' : ''}`} onClick={() => handleCamera('teng')}>
            Chassis
          </button>
          <button type="button" className={`hud-btn ${activeCam === 'suspension' ? 'active-orange' : ''}`} onClick={() => handleCamera('suspension')}>
            Suspension
          </button>
          <button type="button" className={`hud-btn ${activeCam === 'engine' ? 'active-cyan' : ''}`} onClick={() => handleCamera('engine')}>
            Engine
          </button>
          <button type="button" className={`hud-btn ${activeCam === 'internal' ? 'active' : ''}`} onClick={() => handleCamera('internal')}>
            Internal
          </button>
          <span className="sep" />
          <button
            type="button"
            className={`hud-btn ${params.transparentEnclosures ? 'active' : ''}`}
            onClick={() => updateParams({ transparentEnclosures: !params.transparentEnclosures })}
            title="Toggle transparent housings"
          >
            Cutaway
          </button>
          <button
            type="button"
            className={`hud-btn ${params.explodedView ? 'warn' : ''}`}
            onClick={() => updateParams({ explodedView: !params.explodedView })}
            title="Explode generator internals"
          >
            Explode
          </button>
        </div>

        <div className="btn-row">
          {['front', 'side', 'top', 'iso'].map((v) => (
            <button
              key={v}
              type="button"
              className={`hud-btn ${activeCam === v ? 'active' : ''}`}
              style={{ padding: '3px 7px', fontSize: 10 }}
              onClick={() => handleCamera(v)}
            >
              {v.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Left Collapsible Parameter Drawer */}
      <ControlDrawer
        open={drawerOpen}
        onToggle={() => setDrawerOpen((v) => !v)}
        params={params}
        onChange={updateParams}
        snapshot={snapshot}
      />

      {/* Bottom-Center Simulation Transport Bar */}
      <div className="transport-bar hud-card">
        <button
          type="button"
          className={`hud-btn ${params.running ? '' : 'primary'}`}
          onClick={() => updateParams({ running: !params.running })}
        >
          {params.running ? '⏸ PAUSE' : '▶ START'}
        </button>
        <button type="button" className="hud-btn" onClick={handleReset}>
          ↺ RESET
        </button>

        <span className="sep" />

        {[
          { label: 'SLOW', v: 0.25 },
          { label: 'NORMAL', v: 1.0 },
          { label: 'FAST', v: 2.2 },
        ].map((sp) => (
          <button
            key={sp.label}
            type="button"
            className={`hud-btn ${params.speedMultiplier === sp.v ? 'active' : ''}`}
            onClick={() => updateParams({ speedMultiplier: sp.v })}
          >
            {sp.label}
          </button>
        ))}

        <span className="sep" />

        <button
          type="button"
          className={`hud-btn ${params.chassisEnabled ? 'active-blue' : ''}`}
          onClick={() => updateParams({ chassisEnabled: !params.chassisEnabled })}
          title="Toggle Chassis DIV-TENG excitation"
        >
          S1
        </button>
        <button
          type="button"
          className={`hud-btn ${params.suspensionEnabled ? 'active-orange' : ''}`}
          onClick={() => updateParams({ suspensionEnabled: !params.suspensionEnabled })}
          title="Toggle Road & Suspension"
        >
          S2
        </button>
        <button
          type="button"
          className={`hud-btn ${params.engineEnabled ? 'active-cyan' : ''}`}
          onClick={() => updateParams({ engineEnabled: !params.engineEnabled })}
          title="Toggle Engine Vibration Harvester"
        >
          S3
        </button>

        <span className="sim-clock mono">
          t={(snapshot?.simTime ?? 0).toFixed(1)}s
        </span>
      </div>

      {/* Bottom-Right Compact Electrical Readouts */}
      <ElectricalPanel
        snapshot={snapshot}
        waveforms={waveforms}
        onOpenSchematic={() => setSchematicOpen(true)}
      />

      {/* Full Conditioning Chain Modal */}
      {schematicOpen && (
        <ConditioningSchematicModal
          snapshot={snapshot}
          onClose={() => setSchematicOpen(false)}
        />
      )}
    </div>
  );
}
