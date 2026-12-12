export default function AppLink({ href, onNavigate, isActive = false, className = '', children }) {
  const handleClick = (event) => {
    event.preventDefault();
    onNavigate(href);
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      aria-current={isActive ? 'page' : undefined}
      className={className}
    >
      {children}
    </a>
  );
}
