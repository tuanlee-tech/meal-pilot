import React from 'react';
import { AlertCircleIcon } from './ModernIcons';

interface FeatureErrorBoundaryProps {
  featureName: string;
  onReset?: () => void;
  children: React.ReactNode;
}

interface FeatureErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Ranh giới cách ly lỗi cho từng tab/tính năng độc lập theo phong cách iOS Alert Card.
 */
export class FeatureErrorBoundary extends React.Component<
  FeatureErrorBoundaryProps,
  FeatureErrorBoundaryState
> {
  constructor(props: FeatureErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): FeatureErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Lỗi không xác định',
    };
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            margin: '24px 16px',
            padding: '22px 18px',
            borderRadius: '20px',
            background: 'rgba(255, 59, 48, 0.12)',
            border: '1px solid rgba(255, 59, 48, 0.28)',
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'inline-flex', color: '#ff453a', marginBottom: '8px' }}>
            <AlertCircleIcon size={28} />
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700, color: '#ff453a' }}>
            Tính năng {this.props.featureName} tạm thời gián đoạn
          </h3>
          <p style={{ margin: '0 0 14px', fontSize: '13px', opacity: 0.8 }}>
            Các tab khác vẫn hoạt động bình thường ({this.state.errorMessage}).
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            style={{
              border: 'none',
              borderRadius: '12px',
              padding: '10px 18px',
              background: '#ff3b30',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Thử lại / Khôi phục tab
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
