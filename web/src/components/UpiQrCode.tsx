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
        dark: '#153B50',
        light: '#FFFFFF',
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
        background: '#ffffff',
        color: '#153b50',
        border: '1px solid rgba(21, 59, 80, 0.18)',
        width: 'fit-content',
        boxShadow: '0 8px 24px rgba(21, 59, 80, 0.14)',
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
          color: '#153b50',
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
            background: '#eaf3f4',
            borderRadius: 8,
            fontSize: '0.76rem',
            color: '#456677',
            textAlign: 'center',
            padding: 10,
          }}
        >
          {failed ? `Pay directly to ${VSR_CONSTANTS.UPI_ID}` : 'Generating QR...'}
        </div>
      )}
      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#153b50', textAlign: 'center' }}>
        {VSR_CONSTANTS.UPI_ID}
      </div>
      <div style={{ fontSize: '0.67rem', color: '#456677', textAlign: 'center' }}>
        GPay • PhonePe • Paytm • BHIM
      </div>
    </div>
  );
};
