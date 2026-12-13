import React from 'react';
import { MessageCircle } from 'lucide-react';
import { VSR_CONSTANTS } from '../data/catalog';
import { openWhatsAppSupport } from '../utils/externalLinks';

export const WhatsAppFab: React.FC = () => {
  return (
    <button
      type="button"
      onClick={() =>
        openWhatsAppSupport(
          `Hello ${VSR_CONSTANTS.OWNER_NAME}, I have a query about ${VSR_CONSTANTS.BRAND_NAME} (${VSR_CONSTANTS.LANDMARK}).`,
        )
      }
      className="vsr-btn vsr-btn-whatsapp no-print"
      style={{
        position: 'fixed',
        right: 20,
        bottom: 84,
        zIndex: 42,
        borderRadius: 999,
        padding: '12px 18px',
        border: '1.5px solid rgba(234, 230, 216, 0.45)',
      }}
      aria-label={`WhatsApp ${VSR_CONSTANTS.OWNER_NAME}`}
    >
      <MessageCircle size={19} />
      <span>WhatsApp</span>
    </button>
  );
};
