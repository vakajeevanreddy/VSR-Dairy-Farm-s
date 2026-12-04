import React, { useEffect } from 'react';
import { CheckCircle2, MessageCircle, MessageSquare } from 'lucide-react';
import { VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import {
  sendDeliveryAlertToOwnerWhatsApp,
  sendDeliveryThankYouToCustomerSms,
  sendDeliveryThankYouToCustomerWhatsApp,
} from '../utils/externalLinks';

export const DeliveredAlertModal: React.FC = () => {
  const { deliveredAlertOrder, dismissDeliveredAlert } = useStore();

  useEffect(() => {
    if (!deliveredAlertOrder) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissDeliveredAlert();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deliveredAlertOrder, dismissDeliveredAlert]);

  if (!deliveredAlertOrder) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Order Delivered Notification"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(4, 10, 18, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={dismissDeliveredAlert}
    >
      <div
        className="vsr-glass-card vsr-glass-card-strong"
        style={{ width: '100%', maxWidth: 500 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <CheckCircle2 size={30} color="var(--status-success)" />
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
              Order {deliveredAlertOrder.orderNumber} Delivered!
            </h2>
            <div className="vsr-serif-italic" style={{ color: 'var(--accent-primary)' }}>
              {VSR_CONSTANTS.THANK_YOU_MESSAGE}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10, margin: '12px 0' }}>
          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: 'var(--chip-bg)',
              border: '1px solid var(--status-success)',
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--status-success)' }}>
              Customer Message (+91 {deliveredAlertOrder.customerPhone})
            </div>
            <div style={{ fontSize: '0.88rem', marginTop: 4 }}>
              Hi {deliveredAlertOrder.customerName}, your order {deliveredAlertOrder.orderNumber} (₹
              {deliveredAlertOrder.totalInr}) is delivered.{' '}
              <strong>{VSR_CONSTANTS.THANK_YOU_MESSAGE}</strong>
            </div>
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: 'var(--chip-bg)',
              border: '1px solid var(--vsr-saffron)',
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--accent-primary)' }}>
              Owner Alert ({VSR_CONSTANTS.OWNER_NAME} • {VSR_CONSTANTS.PHONE_DISPLAY})
            </div>
            <div style={{ fontSize: '0.88rem', marginTop: 4 }}>
              Order {deliveredAlertOrder.orderNumber} delivered by {deliveredAlertOrder.riderName} (₹
              {deliveredAlertOrder.totalInr} • {deliveredAlertOrder.paymentStatus}).{' '}
              <strong>{VSR_CONSTANTS.THANK_YOU_MESSAGE}</strong>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
          <button
            type="button"
            onClick={() => sendDeliveryThankYouToCustomerSms(deliveredAlertOrder)}
            className="vsr-btn vsr-btn-secondary"
          >
            <MessageSquare size={15} /> SMS Customer
          </button>
          <button
            type="button"
            onClick={() => sendDeliveryThankYouToCustomerWhatsApp(deliveredAlertOrder)}
            className="vsr-btn vsr-btn-whatsapp"
          >
            <MessageCircle size={15} /> WA Customer
          </button>
          <button
            type="button"
            onClick={() => {
              sendDeliveryAlertToOwnerWhatsApp(deliveredAlertOrder);
              dismissDeliveredAlert();
            }}
            className="vsr-btn vsr-btn-primary"
          >
            WhatsApp Owner
          </button>
        </div>

        <button
          type="button"
          onClick={dismissDeliveredAlert}
          className="vsr-btn vsr-btn-secondary"
          style={{ width: '100%', marginTop: 10 }}
        >
          Done
        </button>
      </div>
    </div>
  );
};
