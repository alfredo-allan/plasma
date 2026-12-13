export function SVGFilters() {
  return (
    // Filtros globais (sempre no DOM, nunca display:none - o Safari não
    // aplica filtro de um <svg> escondido e aí não desenha o elemento).
    <svg className="pointer-events-none absolute h-0 w-0" aria-hidden focusable="false">
      <defs>
        {/* rabisco atrás das fotos (cards de produto e carrossel da home) */}
        <filter id="scribble">
          <feTurbulence baseFrequency="0.05" numOctaves="2" result="noise" seed="0" />
          <feDisplacementMap in2="noise" in="SourceGraphic" scale="5" />
        </filter>
        {Array.from({ length: 5 }).map((_, index) => (
          <filter id={`squiggle-${index}`} key={index}>
            <feTurbulence
              baseFrequency="0.05"
              numOctaves="2"
              result="noise"
              seed={index}
            ></feTurbulence>
            <feDisplacementMap
              in2="noise"
              in="SourceGraphic"
              scale="4"
            ></feDisplacementMap>
          </filter>
        ))}
      </defs>
    </svg>
  );
}
