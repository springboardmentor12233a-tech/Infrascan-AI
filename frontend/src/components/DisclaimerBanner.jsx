import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function DisclaimerBanner() {
  return (
    <div className="disclaimer-banner">
      <AlertTriangle size={20} color="#f59e0b" style={{ flexShrink: 0 }} />
      <div>
        <strong>Civil Engineering Precautionary Notice:</strong> InfraScan automated defect screening assists inspection prioritization. Visual damage alone does not determine internal structural capacity or safety. All critical defects require hands-on evaluation by a licensed Civil/Structural Engineer.
      </div>
    </div>
  );
}
