import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card rounded-2xl p-8 text-center space-y-4 border-red-400/40 bg-red-500/10">
          <AlertTriangle className="h-9 w-9 text-red-300 mx-auto" />
          <div>
            <h3 className="text-base font-semibold text-white">
              Module Render Error
            </h3>
            <p className="text-xs text-red-200 mt-1 max-w-md mx-auto">
              {this.state.errorMessage}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="btn-glow inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry Module
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
