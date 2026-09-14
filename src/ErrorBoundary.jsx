import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="learning-empty" role="alert"><h1>No pudimos abrir este ejercicio.</h1><p>Tu progreso guardado sigue en este dispositivo. Recargá para volver al inicio.</p><button className="reveal-btn" onClick={() => { window.history.replaceState(null, ''); window.location.reload(); }}>Recargar</button></main>;
    return this.props.children;
  }
}
