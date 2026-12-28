/** Brand marks for the chat apps (drawn here, so they never depend on an image that can fail to load) and a monogram for banks. */

export function WhatsAppIcon({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand-icon" width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="WhatsApp">
      <rect width="32" height="32" rx="8" fill="#25D366" />
      <path
        d="M16 6.500a9.400 9.400 0 0 0-8 14.300L6.500 25.500l4.800-1.400A9.400 9.400 0 1 0 16 6.500zm0 1.700a7.700 7.700 0 1 1-3.900 14.300l-.3-.2-2.800.8.8-2.700-.2-.3A7.700 7.700 0 0 1 16 8.200zm-3 3.300c-.2 0-.5.100-.7.400-.3.300-.9.900-.9 2.100s.9 2.400 1 2.600c.1.200 1.800 2.800 4.400 3.800 2.200.8 2.600.7 3.100.6.500 0 1.500-.6 1.700-1.200.2-.6.2-1.100.2-1.200-.1-.1-.2-.2-.5-.3l-1.600-.8c-.2-.1-.4-.1-.6.100l-.8 1c-.1.200-.3.200-.5.100-.3-.1-1-.4-1.900-1.200-.7-.6-1.200-1.400-1.300-1.600-.1-.2 0-.4.100-.5l.4-.5c.1-.1.100-.3.200-.4 0-.2 0-.3 0-.4l-.7-1.700c-.2-.4-.4-.4-.5-.4h-.5z"
        fill="#fff"
      />
    </svg>
  );
}

export function TelegramIcon({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand-icon" width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="Telegram">
      <rect width="32" height="32" rx="8" fill="#2AABEE" />
      <path d="M24.800 8.600 21.600 23c-.2 1-.9 1.300-1.800.8l-4.800-3.600-2.300 2.300c-.3.300-.5.500-1 .5l.4-4.900 8.900-8c.4-.3-.1-.5-.6-.2l-11 6.900-4.700-1.500c-1-.3-1-1 .2-1.500L23.200 7c.9-.3 1.600.2 1.600 1.600z" fill="#fff" />
    </svg>
  );
}

export function ChannelIcon({ kind, size }: { kind: 'telegram' | 'whatsapp'; size?: number }) {
  return kind === 'telegram' ? <TelegramIcon size={size} /> : <WhatsAppIcon size={size} />;
}

/** A bank's name as a coloured monogram: the same bank always gets the same colour. */
export function BankMark({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .replace(/\b(bank|plc|limited|ltd|ghana|of)\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || name.slice(0, 2).toUpperCase();
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span className="bank-mark" style={{ inlineSize: size, blockSize: size, background: `hsl(${hash} 45% 38%)` }} aria-hidden="true">
      {initials}
    </span>
  );
}
