interface TamgaIconProps {
  tamga: string;
  color?: string;
  size?: number;
}

export function TamgaIcon({ tamga, color = '#e3bf76', size = 22 }: TamgaIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      {tamga === 'falcon' && (
        <path
          d="M16 3 L19 11 L27 9 L21 15 L25 22 L16 18 L7 22 L11 15 L5 9 L13 11 Z M12 25 Q16 21 20 25 Q16 29 12 25 Z"
          fill={color}
        />
      )}
      {tamga === 'antler' && (
        <path
          d="M16 27 V14 M16 14 L8 6 M10 10 L6 12 M16 14 L24 6 M22 10 L26 12 M16 20 H11 M16 20 H21"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}
      {tamga === 'cross_nestorian' && (
        <path d="M13 5 H19 L17.5 13.5 L26 12 V18 L17.5 16.5 L19 25 H13 L14.5 16.5 L6 18 V12 L14.5 13.5 Z" fill={color} />
      )}
      {tamga === 'wolf' && (
        <path d="M8 22 L11 8 L16 13 L21 8 L24 22 L16 26 Z" stroke={color} strokeWidth="2.2" fill="none" />
      )}
      {tamga === 'dragon_seal' && (
        <path d="M7 7 H25 V25 H7 Z M12 12 H20 V20 H12 Z" stroke={color} strokeWidth="2.2" fill="none" />
      )}
      {tamga === 'tulip_shield' && (
        <path d="M16 27 C8 22 7 12 12 7 C14 9 15 11 16 6 C17 11 18 9 20 7 C25 12 24 22 16 27 Z" fill={color} />
      )}
      {tamga === 'trident' && (
        <path d="M16 4 V27 M9 7 V15 Q9 19 16 19 Q23 19 23 15 V7" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      )}
      {!['falcon', 'antler', 'cross_nestorian', 'wolf', 'dragon_seal', 'tulip_shield', 'trident'].includes(tamga) && (
        <path d="M16 4 L26 16 L16 28 L6 16 Z M16 11 A5 5 0 1 0 16 21 A5 5 0 1 0 16 11 Z" fill={color} fillRule="evenodd" />
      )}
    </svg>
  );
}
