import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="max-w-lg w-full royal-glass-warm rounded-2xl p-8">
            <div className="flex items-center gap-3 text-[#E11D48] mb-3">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="font-['Times_New_Roman',Times,serif] text-2xl font-bold tracking-tight text-slate-950">Something went wrong</h1>
            </div>
            <p className="font-['Lora',Georgia,serif] text-[15px] font-normal text-slate-700 leading-relaxed mb-4">
              The application encountered an unexpected error. Please reload the page or try again.
            </p>
            <pre className="text-[13.5px] font-normal bg-[#F8FAFC] border border-[#DBEAFE] rounded-xl p-3.5 text-[#172033] overflow-x-auto max-h-40 mb-6 whitespace-pre-wrap break-words">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={this.handleReset}
              className="royal-btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-[14.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
