/**
 * The teal block with the name of the system. It is the top of a phone screen.
 * With `beside`, it becomes the left side of a wide screen.
 */
export function BrandPanel({ beside }) {
  const wide = beside ? 'lg:h-auto lg:overflow-hidden lg:p-10' : '';
  const wideName = beside ? 'lg:-ml-1.5 lg:text-poster lg:tracking-[-5px]' : '';

  return (
    <div className={`relative flex h-80 flex-col justify-between bg-brand px-6 pt-7 pb-5.5 text-white ${wide}`}>
      <div className="flex items-center justify-between text-small font-medium">
        <span>Sajilo Hospital</span>
        <span lang="ne">सजिलो पालो</span>
      </div>
      <p className={`text-number leading-[0.94] font-extrabold tracking-[-2px] ${wideName}`}>
        Sajilo
        <br />
        Palo
      </p>
      <div
        className={`absolute inset-x-6 -bottom-0.5 border-t-4 border-dotted border-white ${beside ? 'lg:hidden' : ''}`}
      />
    </div>
  );
}
