export function ArtistAvatar({ name, photo, className }: { name: string; photo?: string; className: string }) {
  return <span aria-hidden="true" className={`grid aspect-square shrink-0 place-items-center overflow-hidden bg-ozora-turquoise/10 font-display font-bold text-ozora-turquoise ${className}`}>
    {photo ? <img src={photo} alt="" loading="lazy" decoding="async" className="size-full object-cover" /> : [...name][0]}
  </span>;
}
