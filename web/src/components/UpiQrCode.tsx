import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';
import { VSR_CONSTANTS } from '../data/catalog';
import { buildUpiUri } from '../utils/externalLinks';

interface UpiQrCodeProps {
  amountInr: number;
  orderNumber: string;
  size?: number;
}

export const UpiQrCode: React.FC<UpiQrCodeProps> = ({ amountInr, orderNumber, size = 180 }) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const uri = buildUpiUri(amountInr, orderNumber);
    setFailed(false);
    QRCode.toDataURL(uri, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0B202B',
        light: '#F8F7F0',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [amountInr, orderNumber, size]);

  return (
    <div
      style={{
        display: 'grid',
        justifyItems: 'center',
        gap: 6,
        padding: 12,
        borderRadius: 16,
        background: '#f8f7f0',
        color: '#0b202b',
        border: '1px solid rgba(23, 72, 91, 0.22)',
        width: 'fit-content',
        boxShadow: '0 8px 24px rgba(11, 32, 43, 0.24)',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          fontSize: '0.72rem',
          fontWeight: 800,
          letterSpacing: '0.03em',
          textTransform: 'uppercase',
          color: '#17485b',
        }}
      >
        <QrCode size={13} /> Scan &amp; Pay ₹{amountInr}
      </div>
      {dataUrl && !failed ? (
        <img
          src={dataUrl}
          alt={`UPI QR code to pay ₹${amountInr} to ${VSR_CONSTANTS.UPI_ID} for order ${orderNumber}`}
          width={size}
          height={size}
          style={{
            display: 'block',
            width: size,
            height: size,
            borderRadius: 8,
            imageRendering: 'pixelated',
          }}
        />
      ) : (
        <div
          style={{
            width: size,
            height: size,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#e9f3f5',
            borderRadius: 8,
            fontSize: '0.76rem',
            color: '#17485b',
            textAlign: 'center',
            padding: 10,
          }}
        >
          {failed ? `Pay directly to ${VSR_CONSTANTS.UPI_ID}` : 'Generating QR...'}
        </div>
      )}
      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0b202b', textAlign: 'center' }}>
        {VSR_CONSTANTS.UPI_ID}
      </div>
      <div style={{ fontSize: '0.67rem', color: '#17485b', textAlign: 'center' }}>
        GPay • PhonePe • Paytm • BHIM
      </div>
    </div>
  );
};
