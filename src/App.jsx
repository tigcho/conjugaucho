import "./App.css";

export function CapybaraMascot({ children }) {
  return (
    <aside className="capy-aside">
      <div className="capy-bubble" aria-live="polite">{children}</div>
      <svg
        className="capy-svg"
        viewBox="0 0 38 32"
        shapeRendering="crispEdges"
        aria-hidden="true"
        focusable="false"
      >
        {/* steam and bombilla */}
        <rect x="32" y="10" width="1" height="2" fill="#B9B1A2" />
        <rect x="34" y="7" width="1" height="2" fill="#B9B1A2" />
        <rect x="31" y="13" width="1" height="7" fill="#D48C0A" />

        {/* upright body and seated haunch */}
        <rect x="9" y="14" width="17" height="13" fill="#A9743F" />
        <rect x="6" y="20" width="8" height="9" fill="#8A5A2E" />
        <rect x="12" y="26" width="15" height="4" fill="#A9743F" />

        {/* simple head, ear, muzzle and face */}
        <rect x="14" y="5" width="16" height="11" fill="#A9743F" />
        <rect x="17" y="3" width="4" height="4" fill="#8A5A2E" />
        <rect x="28" y="8" width="6" height="7" fill="#8A5A2E" />
        <rect x="24" y="8" width="2" height="2" fill="#3D291A" />
        <rect x="33" y="10" width="2" height="2" fill="#3D291A" />
        <rect x="31" y="14" width="2" height="1" fill="#4A2E1B" />

        {/* feet, arm and mate */}
        <rect x="6" y="29" width="10" height="2" fill="#4A2E1B" />
        <rect x="20" y="29" width="9" height="2" fill="#4A2E1B" />
        <rect x="23" y="17" width="8" height="4" fill="#A9743F" />
        <rect x="29" y="19" width="6" height="2" fill="#3F6539" />
        <rect x="30" y="21" width="5" height="6" fill="#5D824B" />
        <rect x="31" y="27" width="3" height="1" fill="#D48C0A" />
      </svg>
      <span className="capy-name">el carpincho</span>
    </aside>
  );
}
