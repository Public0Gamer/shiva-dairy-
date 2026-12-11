import React from 'react';
import logoImg from '../assets/logo.jpg';

export default function DairyLogo({ size = 46 }) {
  return (
    <img
      src={logoImg}
      alt="Shiva Dairy Asalatganj"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        objectFit: 'cover',
        border: '2px solid #fbbf24',
        background: '#ffffff',
        flexShrink: 0,
      }}
    />
  );
}
