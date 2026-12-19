export function HeartSticker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#C2586A" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 21s-7.5-4.7-10-9.3C0.3 7.9 2.2 4 6 4c2 0 3.6 1.1 6 3.6C14.4 5.1 16 4 18 4c3.8 0 5.7 3.9 4 7.7C19.5 16.3 12 21 12 21z" />
    </svg>
  );
}

export function StarSticker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#F6D3B8" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 6.9L12 17.3 5.7 20.8l1.7-6.9L2 9.2l7.1-.6z" />
    </svg>
  );
}

export function PopcornSticker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} xmlns="http://www.w3.org/2000/svg">
      <path d="M11 16h18l-3 20a2 2 0 0 1-2 1.7H16a2 2 0 0 1-2-1.7z" fill="#F6D3B8" />
      <circle cx="14" cy="13" r="5" fill="#FBF3EA" stroke="#D99AA6" strokeWidth="1.5" />
      <circle cx="20" cy="10" r="6" fill="#FBF3EA" stroke="#D99AA6" strokeWidth="1.5" />
      <circle cx="26" cy="13" r="5" fill="#FBF3EA" stroke="#D99AA6" strokeWidth="1.5" />
    </svg>
  );
}

export function TicketSticker({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 28" className={className} xmlns="http://www.w3.org/2000/svg">
      <path
        d="M2 8a3 3 0 0 1 0-6h44a3 3 0 0 1 0 6 3 3 0 0 0 0 6 3 3 0 0 1 0 6H2a3 3 0 0 1 0-6 3 3 0 0 0 0-6z"
        fill="#EFAEB0"
        transform="translate(0 4)"
      />
      <line x1="24" y1="2" x2="24" y2="26" stroke="#FBF3EA" strokeWidth="2" strokeDasharray="3 3" />
    </svg>
  );
}
