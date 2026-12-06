import { Component, type ReactNode } from 'react';

/**
 * Si une carte plante sur des données inattendues, on passe à la suivante
 * au lieu d'afficher une page blanche : la story continue.
 */
export class CardBoundary extends Component<{ children: ReactNode; onError: () => void; resetKey: number }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Carte ignorée après une erreur :', error);
    this.props.onError();
  }

  componentDidUpdate(prev: { resetKey: number }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
