// Per-screen error boundary: a render crash shows a friendly message with "Reload
// screen" — never a stack trace. Details go to the console for diagnostics only.
import { Component } from 'preact';
import { ErrorState } from './ui.jsx';
import { t } from '../i18n/engine.js';

export class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null, key: 0 }; }
  componentDidCatch(error) { console.error('[screen error]', error); this.setState({ error }); }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  render() {
    if (this.state.error) {
      return <ErrorState title={t('states.screenErrorTitle')} body={t('states.screenErrorBody')} onRetry={() => this.setState(s => ({ error: null, key: s.key + 1 }))} />;
    }
    return <div key={this.state.key} class="boundary">{this.props.children}</div>;
  }
}
