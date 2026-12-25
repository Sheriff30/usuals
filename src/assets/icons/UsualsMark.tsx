import type { SVGProps } from 'react';

export default function UsualsMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" {...props}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        transform="matrix(-1 0 0 1 32 0)"
        d="M7.5 3.5h17A2.5 2.5 0 0 1 27 6v9.5c0 6-4.4 10.2-11.6 11.6l-5.5 3.8c-.6.4-1.3-.1-1.1-.8l.9-3.8C6.7 24.6 5 20.7 5 15.5V6a2.5 2.5 0 0 1 2.5-2.5zM9.5 8v7a6.5 6.5 0 0 0 13 0V8H19v7a3 3 0 0 1-6 0V8z"
      />
    </svg>
  );
}
