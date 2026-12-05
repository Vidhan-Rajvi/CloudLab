function ComponentLogo({ componentId, fallbackIcon = "◈" }) {
  switch (componentId) {
    case "aws-cloud":
      return (
        <svg viewBox="0 0 36 36" width="22" height="22" aria-hidden="true">
          <text x="18" y="17" textAnchor="middle" fill="#FF9900" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">AWS</text>
          <path d="M7 22c6.5 4.2 15.5 4.2 22 0" fill="none" stroke="#FF9900" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M26.5 19.8l3.2 1.9-1.7 3.1" fill="none" stroke="#FF9900" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case "azure-cloud":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <path d="M15.5 6L7 27h6.3l4.6-12.4L22 23h-7.2l-1.6 4H29L19.8 6h-4.3z" fill="#0089D6" />
        </svg>
      )
    case "cloud":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <path d="M11 26h14.5a5.5 5.5 0 0 0 .7-10.95A7.5 7.5 0 0 0 11.7 13.5 6 6 0 0 0 11 26z" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round" />
        </svg>
      )
    case "postgresql":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <ellipse cx="18" cy="15" rx="9.5" ry="8" fill="none" stroke="#336791" strokeWidth="2.3" />
          <circle cx="14.5" cy="13.5" r="1.4" fill="#336791" />
          <circle cx="21.5" cy="13.5" r="1.4" fill="#336791" />
          <path d="M18 16.5v10.5c0 2 2.8 2 2.8 0v-3.5" fill="none" stroke="#336791" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M9 13c-2.5 0-3 4.5-.5 5.5M27 13c2.5 0 3 4.5.5 5.5" fill="none" stroke="#336791" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )
    case "mysql":
      return (
        <svg viewBox="0 0 36 36" width="22" height="22" aria-hidden="true">
          <path d="M7 22c3-7 9-11 16-10 3 .4 5.2 2 6 4.5-2.5-.5-4.3.2-5.5 1.8 1.5 1.2 2.2 2.8 2 4.7-3-1.5-6.2-1.5-9.5.2-3 1.5-6 1.2-9-1.2z" fill="none" stroke="#00758F" strokeWidth="2.1" strokeLinejoin="round" />
          <text x="18" y="30" textAnchor="middle" fill="#F29111" fontSize="7.5" fontWeight="800" fontFamily="sans-serif">MySQL</text>
        </svg>
      )
    case "redis":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <polygon points="18,7 30,13 18,19 6,13" fill="#DC382D" opacity="0.9" />
          <polyline points="6,18 18,24 30,18" fill="none" stroke="#DC382D" strokeWidth="2.2" strokeLinejoin="round" />
          <polyline points="6,23 18,29 30,23" fill="none" stroke="#DC382D" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      )
    case "virtual-machine":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <rect x="7" y="8" width="22" height="15" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M13 28h10M18 23v5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <text x="18" y="18" textAnchor="middle" fill="currentColor" fontSize="7.5" fontWeight="800" fontFamily="sans-serif">VM</text>
        </svg>
      )
    case "web-server":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <circle cx="18" cy="18" r="10.5" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <ellipse cx="18" cy="18" rx="4.5" ry="10.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 18h20" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      )
    case "application-server":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <rect x="7" y="7" width="22" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <rect x="7" y="20" width="22" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="11.5" cy="11.5" r="1.3" fill="currentColor" />
          <circle cx="11.5" cy="24.5" r="1.3" fill="currentColor" />
        </svg>
      )
    case "object-storage":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <path d="M9 10h18l-2 17H11L9 10z" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M9 14c5 2.5 13 2.5 18 0" fill="none" stroke="currentColor" strokeWidth="1.9" />
        </svg>
      )
    case "block-storage":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <polygon points="18,6 29,12 29,24 18,30 7,24 7,12" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M7 12l11 6 11-6M18 18v12" fill="none" stroke="currentColor" strokeWidth="1.9" />
        </svg>
      )
    case "file-storage":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <path d="M7 11a2 2 0 0 1 2-2h6l2.5 3H27a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11z" fill="none" stroke="currentColor" strokeWidth="2.1" />
        </svg>
      )
    case "vpc":
    case "subnet":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <rect x="7" y="7" width="22" height="22" rx="4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeDasharray={componentId === "subnet" ? "4 2.5" : undefined} />
          <circle cx="14" cy="18" r="2.3" fill="currentColor" />
          <circle cx="22" cy="18" r="2.3" fill="currentColor" />
          <path d="M16.3 18h3.4" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
    case "router":
    case "internet-gateway":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <circle cx="18" cy="18" r="10.5" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <path d="M12 15h12m-3-3l3 3-3 3M24 21H12m3-3l-3 3 3 3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case "firewall":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <path d="M18 6l10 4v8c0 6.2-4.3 11.4-10 13-5.7-1.6-10-6.8-10-13v-8l10-4z" fill="none" stroke="#EF4444" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M13 18h10M18 13v10" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )
    case "security-group":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <rect x="10" y="16" width="16" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <path d="M13 16v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="18" cy="22" r="1.6" fill="currentColor" />
        </svg>
      )
    case "iam":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <circle cx="14" cy="14" r="4" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <path d="M7.5 27c.8-3.8 3.6-5.8 6.5-5.8s5.7 2 6.5 5.8" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M23 15h6m-3-3v6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      )
    case "load-balancer":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <circle cx="9" cy="18" r="2.8" fill="currentColor" />
          <circle cx="27" cy="10" r="2.5" fill="currentColor" />
          <circle cx="27" cy="18" r="2.5" fill="currentColor" />
          <circle cx="27" cy="26" r="2.5" fill="currentColor" />
          <path d="M11.8 18H24.5M11.8 17l12.7-6.5M11.8 19l12.7 6.5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
    case "cdn":
      return (
        <svg viewBox="0 0 36 36" width="21" height="21" aria-hidden="true">
          <circle cx="18" cy="18" r="3.2" fill="currentColor" />
          <circle cx="18" cy="18" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeDasharray="3 2.5" />
          <circle cx="18" cy="8.5" r="2" fill="currentColor" />
          <circle cx="26.5" cy="22.5" r="2" fill="currentColor" />
          <circle cx="9.5" cy="22.5" r="2" fill="currentColor" />
        </svg>
      )
    default:
      return <span>{fallbackIcon}</span>
  }
}

export default ComponentLogo
