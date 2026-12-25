import type { SVGProps } from 'react';

/** A canal loop that starts and ends at the bridge. */
export default function RunCrest(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M10.3 18C6 15.4 4 12.7 4 9.7C4 6 7.4 3.5 12 3.5C16.6 3.5 20 6 20 9.7C20 12.7 18 15.4 13.7 18" />
      <circle cx="12" cy="19" r="1.75" />
    </svg>
  );
}
