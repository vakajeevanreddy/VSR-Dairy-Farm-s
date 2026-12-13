import React, { useEffect } from 'react';
import { Download, MessageCircle, Printer, X } from 'lucide-react';
import { VSR_ASSETS, VSR_CONSTANTS } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { downloadBrandedInvoicePdf, openWhatsAppForOrder } from '../utils/externalLinks';

export const InvoiceModal: React.FC = () => {
  const { invoiceOrder, closeInvoiceModal, showToast } = useStore();

  useEffect(() => {
    if (!invoiceOrder) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeInvoiceModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [invoiceOrder, closeInvoiceModal]);

  if (!invoiceOrder) return null;

  const dateStr = new Date(invoiceOrder.createdAtMillis).toLocaleString('en-IN');

  const handleDownloadPdf = async () => {
    try {
      await downloadBrandedInvoicePdf(invoiceOrder);
      showToast(`Branded PDF invoice downloaded for ${invoiceOrder.orderNumber}.`);
    } catch {
      showToast('Could not export PDF. Use Print Invoice instead.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Branded Invoice"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'var(--backdrop-scrim)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={closeInvoiceModal}
    >
      <div
        className="vsr-glass-card vsr-glass-card-strong"
        style={{ width: '100%', maxWidth: 600, maxHeight: '92vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src={VSR_ASSETS.logo}
              alt={VSR_CONSTANTS.LOGO_TITLE}
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: 'var(--vsr-parchment)',
                border: '2px solid var(--vsr-saffron)',
                objectFit: 'contain',
              }}
            />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                {VSR_CONSTANTS.BRAND_NAME}
              </h2>
              <div className="vsr-serif-italic" style={{ color: 'var(--accent-primary)', fontSize: '0.84rem' }}>
                {VSR_CONSTANTS.TAGLINE} • {VSR_CONSTANTS.HERITAGE}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeInvoiceModal}
            className="vsr-btn vsr-btn-secondary no-print"
            style={{ minHeight: 38, padding: '6px 10px' }}
            aria-label="Close invoice"
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: 'var(--chip-bg)',
            border: '1px solid var(--glass-border)',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ color: 'var(--accent-primary)', fontSize: '1.05rem' }}>
              INVOICE #{invoiceOrder.orderNumber}
            </strong>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>{dateStr}</span>
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            <div>
              Owner: <strong>{VSR_CONSTANTS.OWNER_NAME}</strong> ({VSR_CONSTANTS.PHONE_DISPLAY})
            </div>
            <div>{VSR_CONSTANTS.ADDRESS}</div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '4px 0' }} />

          <div style={{ fontSize: '0.9rem' }}>
            <div style={{ fontWeight: 800 }}>
              Billed To: {invoiceOrder.customerName} (+91 {invoiceOrder.customerPhone})
            </div>
            <div style={{ color: 'var(--text-muted)' }}>
              {invoiceOrder.houseNo}, {invoiceOrder.streetLocality}, Kavali - {invoiceOrder.pinCode}
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 2 }}>
              Payment: {invoiceOrder.paymentMethod} • {invoiceOrder.paymentStatus}
            </div>
            {(invoiceOrder.receiptNumber || invoiceOrder.utrNumber) && (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 2 }}>
                {invoiceOrder.receiptNumber ? `Receipt: ${invoiceOrder.receiptNumber}` : ''}
                {invoiceOrder.receiptNumber && invoiceOrder.utrNumber ? ' • ' : ''}
                {invoiceOrder.utrNumber ? `UTR: ${invoiceOrder.utrNumber}` : ''}
              </div>
            )}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '4px 0' }} />

          <div style={{ display: 'grid', gap: 6 }}>
            {invoiceOrder.items.map((item, i) => (
              <div
                key={`${item.productId}-${i}`}
                style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}
              >
                <span>
                  <strong>{item.productName}</strong> ({item.variantLabel}) x{item.quantity}
                </span>
                <strong>₹{item.lineTotalInr}</strong>
              </div>
            ))}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '4px 0' }} />

          <div style={{ display: 'grid', gap: 4, fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
              <strong>₹{invoiceOrder.subtotalInr}</strong>
            </div>
            {invoiceOrder.discountInr > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--status-success)' }}>
                <span>Discount ({invoiceOrder.couponCode})</span>
                <strong>-₹{invoiceOrder.discountInr}</strong>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Kavali Delivery</span>
              <strong>{invoiceOrder.deliveryFeeInr === 0 ? 'FREE' : `₹${invoiceOrder.deliveryFeeInr}`}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1.15rem',
                fontWeight: 800,
                paddingTop: 6,
              }}
            >
              <span>TOTAL PAYABLE</span>
              <span style={{ color: 'var(--accent-primary)' }}>₹{invoiceOrder.totalInr}</span>
            </div>
          </div>
        </div>

        <div
          className="no-print"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 14 }}
        >
          <button type="button" onClick={handleDownloadPdf} className="vsr-btn vsr-btn-primary">
            <Download size={16} /> Download PDF
          </button>
          <button type="button" onClick={() => window.print()} className="vsr-btn vsr-btn-secondary">
            <Printer size={16} /> Print Bill
          </button>
          <button
            type="button"
            onClick={() => openWhatsAppForOrder(invoiceOrder)}
            className="vsr-btn vsr-btn-whatsapp"
          >
            <MessageCircle size={16} /> WhatsApp Bill
          </button>
        </div>
      </div>
    </div>
  );
};
